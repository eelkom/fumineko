-- 계정의 단골 구매 기록. 단골 판정의 정본은 기기의 StoreKit 2 현재 권한이고, 이 표는 다른 기기와 나중의 Android, 자체 서버가 이어 받는 근거다.
-- 원거래 번호(구독이 갱신돼도 그대로인 번호) 하나가 한 줄이고, 한 원거래는 한 계정에만 붙는다.
-- 쓰기는 Apple 서명을 검증한 Edge Function(dangol-transactions, app-store-notifications)이 service_role로 record_dangol_transaction을 불러서만 한다.
-- 로그인한 사람은 자기 줄을 읽기만 한다. 계정을 지우면 함께 지워진다.

create table if not exists public.dangol_purchases (
  original_transaction_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null,
  -- Production 또는 Sandbox. 같은 프로젝트를 TestFlight와 함께 쓰므로 둘 다 받고 이 열로 가른다
  environment text not null check (environment in ('Production', 'Sandbox')),
  -- 지금 반영한 거래. 갱신마다 바뀐다
  transaction_id text not null,
  purchased_at timestamptz not null,
  -- 구독의 이번 기간 끝. 평생 이용권은 비어 있다
  expires_at timestamptz,
  -- 환불되거나 가족 공유에서 빠진 시각. 비어 있지 않으면 단골이 아니다
  revoked_at timestamptz,
  -- 이 원거래가 소개 혜택 무료 체험으로 시작했는가. 한 번 켜지면 끄지 않는다
  trial_used boolean not null default false,
  -- 지금 반영한 판에 Apple이 서명한 시각. 같은 거래의 판(환불 전, 환불, 환불 취소)은 늦게 서명된 쪽이 이긴다
  signed_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create index if not exists dangol_purchases_user_id on public.dangol_purchases (user_id);

alter table public.dangol_purchases enable row level security;
revoke all on public.dangol_purchases from anon, authenticated, public;
grant select on public.dangol_purchases to authenticated;

drop policy if exists dangol_purchases_read_own on public.dangol_purchases;
create policy dangol_purchases_read_own on public.dangol_purchases for select to authenticated using (user_id = auth.uid());

-- 검증한 거래 하나를 기록에 반영하고 결과를 돌려준다.
--   applied: 새로 남기거나 바꿨다
--   stale: 이미 더 새 판이 있어 그대로 뒀다(같은 판을 다시 보낸 때도)
--   unknown: 계정 없이(웹훅) 왔는데 기록이 없다
--   other_account: 다른 계정에 붙은 원거래다
-- p_user가 있으면 그 계정에 남기고(앱이 보낸 거래), 없으면 이미 있는 기록만 고친다(App Store 알림).
-- 거래끼리는 구매 시각으로 가린다. 같으면 만료가 뒤인 쪽이 새것이고, 새 거래는 환불 여부까지 통째로 바꾼다.
-- 같은 거래의 판끼리는 서명 시각으로 가린다. 그래서 늦게 온 환불 전 판은 환불을 걷지 못하고, 환불 취소는 환불을 걷는다.
-- 지금 기록보다 앞선 거래(업그레이드 전 거래와 그 환불)는 기록을 흔들지 않는다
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
language plpgsql
security definer
set search_path = ''
as $$
declare
  stored public.dangol_purchases;
begin
  -- 같은 원거래를 앱과 웹훅이 함께 보내도 하나씩 반영한다
  perform pg_advisory_xact_lock(hashtext('dangol_purchases:' || p_original));
  select * into stored from public.dangol_purchases where original_transaction_id = p_original;

  if not found then
    if p_user is null then
      return 'unknown';
    end if;
    insert into public.dangol_purchases (original_transaction_id, user_id, product_id, environment, transaction_id, purchased_at, expires_at, revoked_at, trial_used, signed_at)
    values (p_original, p_user, p_product, p_environment, p_transaction, p_purchased, p_expires, p_revoked, p_trial, p_signed);
    return 'applied';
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
        expires_at = p_expires, revoked_at = p_revoked, trial_used = stored.trial_used or p_trial, signed_at = p_signed, updated_at = now()
    where original_transaction_id = p_original;
    return 'applied';
  end if;

  if p_trial and not stored.trial_used then
    update public.dangol_purchases set trial_used = true, updated_at = now() where original_transaction_id = p_original;
  end if;
  return 'stale';
end;
$$;

revoke all on function public.record_dangol_transaction(uuid, text, text, text, text, timestamptz, timestamptz, timestamptz, boolean, timestamptz) from anon, authenticated, public;
do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant execute on function public.record_dangol_transaction(uuid, text, text, text, text, timestamptz, timestamptz, timestamptz, boolean, timestamptz) to service_role;
    grant select on public.dangol_purchases to service_role;
  end if;
end $$;
