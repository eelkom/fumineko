-- 단골 구매 기록에 스토어 구분을 더한다(ADR 0024). App Store와 Google Play의 구매가 한 표에 있고, 로그인한 앱은 이 기록으로도 단골을 연다.
-- 기록 규칙은 record_dangol_purchase 한 곳에 있고, App Store 함수가 부르던 record_dangol_transaction은 그대로 이것을 부른다.
-- Play 구매는 구매 토큰이 원거래 번호와 거래 번호 자리에 함께 들어가고, signed_at은 Google에 상태를 물은 시각이다

alter table public.dangol_purchases add column if not exists store text not null default 'app_store';
do $$ begin
  if not exists (select from pg_constraint where conname = 'dangol_purchases_store_check') then
    alter table public.dangol_purchases add constraint dangol_purchases_store_check check (store in ('app_store', 'play'));
  end if;
end $$;

-- 검증한 구매 하나를 기록에 반영하고 결과를 돌려준다.
--   applied: 새로 남기거나 바꿨다
--   stale: 이미 더 새 판이 있어 그대로 뒀다(같은 판을 다시 보낸 때도)
--   unknown: 계정 없이(스토어 알림) 왔는데 기록이 없다
--   other_account: 다른 계정에 붙은 구매다
-- p_user가 있으면 그 계정에 남기고(앱이 보낸 구매), 없으면 이미 있는 기록만 고친다(스토어 알림).
-- 거래끼리는 구매 시각으로 가린다. 같으면 만료가 뒤인 쪽이 새것이고, 새 거래는 환불 여부까지 통째로 바꾼다.
-- 같은 거래의 판끼리는 서명 시각으로 가린다. 그래서 늦게 온 환불 전 판은 환불을 걷지 못하고, App Store의 환불 취소는 환불을 걷는다.
-- Play의 환불에는 취소가 없어, 한 번 환불된 구매 토큰은 다시 살아나지 않는다. 환불이 더 새 판보다 늦게 와도 환불 시각만은 남긴다.
-- 그래서 Play 환불 알림은 구매의 다른 값을 몰라도(모두 null) 환불만 남길 수 있다.
-- 지금 기록보다 앞선 거래(업그레이드 전 거래와 그 환불)는 기록을 흔들지 않는다
create or replace function public.record_dangol_purchase(
  p_store text,
  p_user uuid,
  p_original text,
  p_transaction text,
  p_product text,
  p_environment text,
  p_purchased timestamptz,
  p_expires timestamptz,
  p_revoked timestamptz,
  p_trial boolean,
  p_signed timestamptz
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  stored public.dangol_purchases;
begin
  -- 같은 구매를 앱과 웹훅이 함께 보내도 하나씩 반영한다
  perform pg_advisory_xact_lock(hashtext('dangol_purchases:' || p_original));
  select * into stored from public.dangol_purchases where original_transaction_id = p_original;

  if not found then
    if p_user is null then
      return 'unknown';
    end if;
    insert into public.dangol_purchases (store, original_transaction_id, user_id, product_id, environment, transaction_id, purchased_at, expires_at, revoked_at, trial_used, signed_at)
    values (p_store, p_original, p_user, p_product, p_environment, p_transaction, p_purchased, p_expires, p_revoked, p_trial, p_signed);
    return 'applied';
  end if;

  if stored.store <> p_store then
    raise exception 'dangol purchase store mismatch';
  end if;
  if p_user is not null and stored.user_id <> p_user then
    return 'other_account';
  end if;

  if p_purchased > stored.purchased_at
    or (p_purchased = stored.purchased_at and p_transaction <> stored.transaction_id and p_expires is not null
        and (stored.expires_at is null or p_expires > stored.expires_at))
    or (p_transaction = stored.transaction_id and p_signed > stored.signed_at) then
    update public.dangol_purchases
    set product_id = p_product, environment = p_environment, transaction_id = p_transaction, purchased_at = p_purchased,
        expires_at = p_expires, revoked_at = case when p_store = 'play' then coalesce(stored.revoked_at, p_revoked) else p_revoked end,
        trial_used = stored.trial_used or p_trial, signed_at = p_signed, updated_at = now()
    where original_transaction_id = p_original;
    return 'applied';
  end if;

  if p_store = 'play' and p_revoked is not null and stored.revoked_at is null then
    update public.dangol_purchases set revoked_at = p_revoked, updated_at = now() where original_transaction_id = p_original;
    return 'applied';
  end if;
  if p_trial and not stored.trial_used then
    update public.dangol_purchases set trial_used = true, updated_at = now() where original_transaction_id = p_original;
  end if;
  return 'stale';
end;
$$;

create or replace function public.record_dangol_transaction(
  p_user uuid,
  p_original text,
  p_transaction text,
  p_product text,
  p_environment text,
  p_purchased timestamptz,
  p_expires timestamptz,
  p_revoked timestamptz,
  p_trial boolean,
  p_signed timestamptz
)
returns text
language sql
security definer
set search_path = ''
as $$
  select public.record_dangol_purchase('app_store', p_user, p_original, p_transaction, p_product, p_environment, p_purchased, p_expires, p_revoked, p_trial, p_signed)
$$;

revoke all on function public.record_dangol_purchase(text, uuid, text, text, text, text, timestamptz, timestamptz, timestamptz, boolean, timestamptz) from anon, authenticated, public;
do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant execute on function public.record_dangol_purchase(text, uuid, text, text, text, text, timestamptz, timestamptz, timestamptz, boolean, timestamptz) to service_role;
  end if;
end $$;
