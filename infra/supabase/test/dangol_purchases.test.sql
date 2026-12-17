-- 마이그레이션을 적용한 DB에서 돈다. 실패하면 assert가 예외를 낸다
\set ON_ERROR_STOP on

insert into auth.users values ('00000000-0000-4000-8000-0000000000d1'), ('00000000-0000-4000-8000-0000000000d2');

-- record(사용자, 원거래, 거래, 구매일, 만료일, 환불일, 체험, 서명일)를 줄여 부른다. 상품과 환경은 고정이다.
-- 서명일을 주지 않으면 환불이 있으면 환불일, 없으면 구매일에 서명된 판이다
create function pg_temp.rec(u uuid, orig text, tx text, bought text, ends text, revoked text default null, trial boolean default false, signed text default null) returns text
language sql as $$
  select public.record_dangol_transaction(u, orig, tx, 'com.fumineko.app.dangol.yearly', 'Sandbox', bought::timestamptz, ends::timestamptz, revoked::timestamptz, trial,
    coalesce(signed, revoked, bought)::timestamptz)
$$;

-- Play 구매(토큰 하나가 원거래이자 거래). 체험은 아니고, 마지막이 Google에 물은 시각이다
create function pg_temp.play(u uuid, token text, bought text, ends text, revoked text, asked text) returns text
language sql as $$
  select public.record_dangol_purchase('play', u, token, token, 'com.fumineko.app.dangol.yearly', 'Production', bought::timestamptz, ends::timestamptz, revoked::timestamptz, false, asked::timestamptz)
$$;

set role service_role;
do $$
declare
  a uuid := '00000000-0000-4000-8000-0000000000d1';
  b uuid := '00000000-0000-4000-8000-0000000000d2';
  r public.dangol_purchases;
begin
  -- AC-8 앱이 보낸 첫 거래는 그 계정에 남는다. 체험으로 시작했으면 체험을 쓴 것으로 남는다
  assert pg_temp.rec(a, 'o1', 't1', '2026-12-14', '2026-12-21', null, true) = 'applied', '첫 거래를 남긴다';
  select * into r from public.dangol_purchases where original_transaction_id = 'o1';
  assert r.user_id = a and r.trial_used and r.expires_at = '2026-12-21'::timestamptz, '계정, 체험, 만료가 남는다';

  -- AC-8 같은 거래를 다시 보내면 그대로 둔다
  assert pg_temp.rec(a, 'o1', 't1', '2026-12-14', '2026-12-21') = 'stale', '같은 거래는 그대로';

  -- AC-8 갱신(구매일이 뒤)은 반영하고, 늦게 도착한 옛 거래는 되돌리지 않는다. 체험 기록은 지우지 않는다
  assert pg_temp.rec(null, 'o1', 't2', '2026-12-21', '2027-12-21') = 'applied', '갱신을 반영한다';
  assert pg_temp.rec(null, 'o1', 't1', '2026-12-14', '2026-12-21') = 'stale', '옛 거래는 되돌리지 않는다';
  select * into r from public.dangol_purchases where original_transaction_id = 'o1';
  assert r.transaction_id = 't2' and r.expires_at = '2027-12-21'::timestamptz and r.trial_used, '갱신 뒤 기록';

  -- AC-8 다른 계정은 남의 원거래를 가져가지 못한다
  assert pg_temp.rec(b, 'o1', 't2', '2026-12-21', '2027-12-21') = 'other_account', '다른 계정에 붙은 원거래';
  assert (select user_id from public.dangol_purchases where original_transaction_id = 'o1') = a, '주인은 그대로';

  -- AC-8 웹훅은 모르는 원거래를 새로 만들지 않는다
  assert pg_temp.rec(null, 'o9', 't9', '2026-12-14', '2026-12-21') = 'unknown', '모르는 원거래';
  assert not exists (select from public.dangol_purchases where original_transaction_id = 'o9'), '만들지 않는다';

  -- AC-8 지금 거래의 환불은 단골을 닫고, 업그레이드 전 옛 거래의 환불은 지금 기록을 흔들지 않는다
  assert pg_temp.rec(null, 'o1', 't1', '2026-12-14', '2026-12-21', '2026-12-25') = 'stale', '옛 거래 환불은 무시';
  assert (select revoked_at is null from public.dangol_purchases where original_transaction_id = 'o1'), '아직 단골';
  assert pg_temp.rec(null, 'o1', 't2', '2026-12-21', '2027-12-21', '2026-12-25') = 'applied', '지금 거래 환불';
  assert (select revoked_at = '2026-12-25'::timestamptz from public.dangol_purchases where original_transaction_id = 'o1'), '환불이 남는다';
  assert pg_temp.rec(null, 'o1', 't2', '2026-12-21', '2027-12-21', '2026-12-25') = 'stale', '같은 환불은 그대로';

  -- AC-8 늦게 온 같은 거래의 환불 전 판은 환불을 걷지 못한다
  assert pg_temp.rec(a, 'o1', 't2', '2026-12-21', '2027-12-21') = 'stale', '환불 전 판은 그대로';
  assert (select revoked_at is not null from public.dangol_purchases where original_transaction_id = 'o1'), '환불이 남는다';

  -- AC-8 환불 취소(더 늦게 서명된 환불 없는 판)는 환불을 걷는다
  assert pg_temp.rec(null, 'o1', 't2', '2026-12-21', '2027-12-21', null, false, '2026-12-28') = 'applied', '환불 취소';
  assert (select revoked_at is null from public.dangol_purchases where original_transaction_id = 'o1'), '환불을 걷는다';
  assert pg_temp.rec(null, 'o1', 't2', '2026-12-21', '2027-12-21', '2026-12-25') = 'stale', '늦게 온 환불은 취소를 되돌리지 않는다';
  assert pg_temp.rec(null, 'o1', 't2', '2026-12-21', '2027-12-21', '2026-12-30') = 'applied', '취소 뒤 다시 환불';

  -- AC-8 기록보다 새 거래의 환불은 그 거래의 구매와 만료까지 옮겨, 늦게 온 그 거래의 환불 전 판이 환불을 걷지 못한다
  assert pg_temp.rec(null, 'o1', 't3', '2027-12-21', '2028-12-21', '2028-01-10') = 'applied', '새 거래 환불';
  select * into r from public.dangol_purchases where original_transaction_id = 'o1';
  assert r.transaction_id = 't3' and r.purchased_at = '2027-12-21'::timestamptz and r.expires_at = '2028-12-21'::timestamptz and r.revoked_at is not null, '새 거래 값과 환불';
  assert pg_temp.rec(null, 'o1', 't3', '2027-12-21', '2028-12-21') = 'stale', '새 거래의 환불 전 판은 그대로';
  assert (select revoked_at is not null from public.dangol_purchases where original_transaction_id = 'o1'), '환불이 남는다';

  -- AC-8 환불 뒤 다시 산 갱신은 환불 표시를 걷는다
  assert pg_temp.rec(a, 'o1', 't4', '2029-01-05', '2030-01-05') = 'applied', '다시 산 갱신';
  assert (select revoked_at is null from public.dangol_purchases where original_transaction_id = 'o1'), '환불 표시를 걷는다';

  -- AC-8 평생 이용권은 만료 없이 남는다
  assert public.record_dangol_transaction(b, 'o2', 'l1', 'com.fumineko.app.dangol.lifetime', 'Production', '2026-12-14', null, null, false, '2026-12-14') = 'applied', '평생';
  assert (select expires_at is null from public.dangol_purchases where original_transaction_id = 'o2'), '평생은 만료가 없다';

  -- AC-11 App Store 함수가 남긴 행은 app_store다
  assert (select store = 'app_store' from public.dangol_purchases where original_transaction_id = 'o1'), 'App Store 행';

  -- AC-5 Play 구매는 토큰 하나가 한 행이고 play로 남는다. 다른 계정은 가져가지 못한다
  assert pg_temp.play(b, 'tok1', '2026-12-17', '2026-12-24', null, '2026-12-17 01:00') = 'applied', 'Play 첫 구매';
  assert (select store = 'play' and user_id = b from public.dangol_purchases where original_transaction_id = 'tok1'), 'play 행';
  assert pg_temp.play(a, 'tok1', '2026-12-17', '2026-12-24', null, '2026-12-17 02:00') = 'other_account', '다른 계정';

  -- AC-6 같은 토큰은 늦게 물은 답이 이긴다(갱신은 만료만 뒤로 간다). 먼저 물은 답은 되돌리지 않는다
  assert pg_temp.play(null, 'tok1', '2026-12-17', '2027-12-24', null, '2026-12-24 01:00') = 'applied', 'Play 갱신';
  assert pg_temp.play(null, 'tok1', '2026-12-17', '2026-12-24', null, '2026-12-23') = 'stale', '먼저 물은 답';
  assert (select expires_at = '2027-12-24'::timestamptz from public.dangol_purchases where original_transaction_id = 'tok1'), '갱신된 만료';

  -- AC-6 환불된 토큰은 뒤에 물은 답이 환불을 말하지 않아도 환불로 남는다
  assert pg_temp.play(null, 'tok1', '2026-12-17', '2027-01-05', '2027-01-05', '2027-01-05') = 'applied', 'Play 환불';
  assert pg_temp.play(b, 'tok1', '2026-12-17', '2027-01-05', null, '2027-01-06') = 'applied', '환불 뒤 다시 물음';
  assert (select revoked_at = '2027-01-05'::timestamptz from public.dangol_purchases where original_transaction_id = 'tok1'), '환불이 남는다';
  assert pg_temp.play(null, 'tok9', '2026-12-17', '2026-12-24', null, '2026-12-17') = 'unknown', '모르는 토큰은 만들지 않는다';

  -- AC-6 환불을 물은 사이 더 늦게 물은 답이 먼저 남아도 환불은 남고, 나머지 값은 늦은 답 그대로다
  assert pg_temp.play(b, 'tok2', '2026-12-17', '2027-12-24', null, '2026-12-20 02:00') = 'applied', '늦게 물은 답이 먼저';
  assert pg_temp.play(null, 'tok2', '2026-12-17', '2026-12-20', '2026-12-20 01:00', '2026-12-20 01:00') = 'applied', '먼저 물은 환불';
  assert (select revoked_at = '2026-12-20 01:00'::timestamptz and expires_at = '2027-12-24'::timestamptz from public.dangol_purchases where original_transaction_id = 'tok2'), '환불만 남는다';

  -- AC-6 Google이 더는 모르는 구매의 환불 알림은 환불 시각만으로 남는다
  assert pg_temp.play(b, 'tok3', '2026-12-17', null, null, '2026-12-20') = 'applied', 'Play 평생';
  assert public.record_dangol_purchase('play', null, 'tok3', null, null, null, null, null, '2026-12-21', false, null) = 'applied', '환불만 아는 알림';
  assert (select revoked_at is not null and product_id is not null from public.dangol_purchases where original_transaction_id = 'tok3'), '환불과 나머지 값';
  assert public.record_dangol_purchase('play', null, 'tok9', null, null, null, null, null, '2026-12-21', false, null) = 'unknown', '모르는 토큰의 환불';

  -- 스토어가 다른 같은 번호는 섞지 않고 실패한다
  begin
    perform pg_temp.rec(b, 'tok1', 't1', '2028-01-01', '2029-01-01');
    assert false, '스토어가 다른데 반영했다';
  exception when raise_exception then null;
  end;
end $$;
reset role;

-- AC-8 로그인한 사람은 자기 기록만 읽고, 직접 쓰거나 기록 함수를 부르지 못한다
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-4000-8000-0000000000d1';
do $$ begin
  assert (select count(*) from public.dangol_purchases) = 1, '자기 줄만 보인다';
  assert (select original_transaction_id from public.dangol_purchases) = 'o1', 'a의 줄';
  begin
    insert into public.dangol_purchases (original_transaction_id, user_id, product_id, environment, transaction_id, purchased_at)
    values ('x', '00000000-0000-4000-8000-0000000000d1', 'p', 'Sandbox', 'x', now());
    assert false, 'authenticated가 표에 썼다';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.record_dangol_transaction('00000000-0000-4000-8000-0000000000d1', 'x', 'x', 'p', 'Sandbox', now(), null, null, false, now());
    assert false, 'authenticated가 기록 함수를 불렀다';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.record_dangol_purchase('play', '00000000-0000-4000-8000-0000000000d1', 'x', 'x', 'p', 'Production', now(), null, null, false, now());
    assert false, 'authenticated가 새 기록 함수를 불렀다';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set role anon;
do $$ begin
  begin
    perform 1 from public.dangol_purchases;
    assert false, 'anon이 표를 읽었다';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
reset request.jwt.claim.sub;

-- AC-8 계정을 지우면 구매 기록도 지워진다
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-4000-8000-0000000000d1';
do $$ begin perform public.delete_my_account(); end $$;
reset role;
reset request.jwt.claim.sub;
do $$ begin
  assert not exists (select from public.dangol_purchases where user_id = '00000000-0000-4000-8000-0000000000d1'), '지운 계정의 기록이 없다';
  assert exists (select from public.dangol_purchases where user_id = '00000000-0000-4000-8000-0000000000d2'), '다른 계정 기록은 남는다';
end $$;
\echo 'dangol_purchases: 모든 검사 통과'
