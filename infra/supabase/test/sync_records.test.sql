-- 마이그레이션을 적용한 DB에서 돈다. 실패하면 assert가 예외를 낸다
\set ON_ERROR_STOP on
insert into auth.users values ('00000000-0000-4000-8000-00000000000a'), ('00000000-0000-4000-8000-00000000000b');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-4000-8000-00000000000a';

-- AC-9 올리면 반영한 수를 돌려주고 커서가 매겨지며 자기 행만 보인다
do $$ begin
  assert public.push_records('[{"kind":"entry","id":"10000000-0000-4000-8000-000000000001","updatedAt":"2026-11-27T10:00:00.000Z","enc":"none","body":{"id":"10000000-0000-4000-8000-000000000001","v":1}}]') = 2, '하나를 반영한다';
  assert (select count(*) from public.sync_records) = 1, 'A는 자기 행 하나를 본다';
end $$;
select seq as c1 from public.sync_records \gset

-- AC-5 늦게 고친 쪽이 이기고, 이기면 커서가 커진다
select public.push_records('[{"kind":"entry","id":"10000000-0000-4000-8000-000000000001","updatedAt":"2026-11-27T11:00:00.000Z","enc":"none","body":{"id":"10000000-0000-4000-8000-000000000001","v":2}}]');
do $$ begin assert (select body->>'v' from public.sync_records) = '2', '늦게 고친 본문이 남는다'; end $$;
select (seq > :c1) as grew from public.sync_records \gset
\if :grew
\else
  \echo '커서가 커지지 않았다'
  select 1/0;
\endif

-- AC-5 일찍 고친 쪽은 무시하고 반영 수는 0이다
do $$ begin
  assert public.push_records('[{"kind":"entry","id":"10000000-0000-4000-8000-000000000001","updatedAt":"2026-11-27T09:00:00.000Z","enc":"none","body":{"id":"10000000-0000-4000-8000-000000000001","v":0}}]') = 0, '반영하지 않는다';
  assert (select body->>'v' from public.sync_records) = '2', '일찍 고친 본문은 무시한다';
end $$;

-- AC-5 고친 시각이 같으면 지운 쪽이 이기고, 지운 것은 같은 시각의 살아 있는 쪽에 되살아나지 않는다
select public.push_records('[{"kind":"entry","id":"10000000-0000-4000-8000-000000000001","updatedAt":"2026-11-27T11:00:00.000Z","deletedAt":"2026-11-27T11:00:00.000Z","enc":"none","body":{"id":"10000000-0000-4000-8000-000000000001","v":3}}]');
do $$ begin assert (select deleted_at is not null from public.sync_records), '같은 시각이면 지운 쪽이 남는다'; end $$;
select public.push_records('[{"kind":"entry","id":"10000000-0000-4000-8000-000000000001","updatedAt":"2026-11-27T11:00:00.000Z","enc":"none","body":{"id":"10000000-0000-4000-8000-000000000001","v":4}}]');
do $$ begin assert (select body->>'v' from public.sync_records) = '3', '지운 레코드가 되살아나지 않는다'; end $$;

-- AC-5 시각도 지운 상태도 같으면 이미 있는 쪽을 둔다
select public.push_records('[{"kind":"entry","id":"10000000-0000-4000-8000-000000000001","updatedAt":"2026-11-27T11:00:00.000Z","deletedAt":"2026-11-27T11:00:00.000Z","enc":"none","body":{"id":"10000000-0000-4000-8000-000000000001","v":5}}]');
do $$ begin assert (select body->>'v' from public.sync_records) = '3', '완전 동률이면 서버 것을 둔다'; end $$;

-- AC-6 한 묶음에 같은 레코드가 여럿이어도 실패하지 않고 이기는 하나만 남는다
do $$ begin
  assert public.push_records('[
    {"kind":"entry","id":"10000000-0000-4000-8000-000000000003","updatedAt":"2026-11-27T10:00:00.000Z","enc":"none","body":{"id":"10000000-0000-4000-8000-000000000003","v":"old"}},
    {"kind":"entry","id":"10000000-0000-4000-8000-000000000003","updatedAt":"2026-11-27T12:00:00.000Z","enc":"none","body":{"id":"10000000-0000-4000-8000-000000000003","v":"new"}},
    {"kind":"entry","id":"10000000-0000-4000-8000-000000000003","updatedAt":"2026-11-27T12:00:00.000Z","deletedAt":"2026-11-27T12:00:00.000Z","enc":"none","body":{"id":"10000000-0000-4000-8000-000000000003","v":"gone"}}
  ]') = 1, '하나만 반영한다';
  assert (select body->>'v' from public.sync_records where id = '10000000-0000-4000-8000-000000000003') = 'gone', '묶음 안에서도 늦은 쪽, 같으면 지운 쪽';
end $$;

-- AC-11 정해지지 않은 암호화 방식, 머리 칸과 다른 본문 id, 객체가 아닌 본문은 받지 않고,
-- 오류에는 몇 번째 레코드인지만 싣고 본문은 싣지 않는다(서버 로그에 기록이 남지 않게)
do $$
declare
  bad jsonb;
  msg text;
  detail text;
begin
  foreach bad in array array[
    '{"kind":"entry","id":"10000000-0000-4000-8000-000000000002","updatedAt":"2026-11-27T10:00:00.000Z","enc":"aes","body":{"id":"10000000-0000-4000-8000-000000000002","note":"비밀"}}',
    '{"kind":"entry","id":"10000000-0000-4000-8000-000000000002","updatedAt":"2026-11-27T10:00:00.000Z","enc":"none","body":{"id":"other","note":"비밀"}}',
    '{"kind":"entry","id":"10000000-0000-4000-8000-000000000002","updatedAt":"2026-11-27T10:00:00.000Z","enc":"none","body":{"note":"비밀"}}',
    '{"kind":"entry","id":"10000000-0000-4000-8000-000000000002","updatedAt":"2026-11-27T10:00:00.000Z","enc":"none"}',
    '{"kind":"entry","id":"10000000-0000-4000-8000-000000000002","updatedAt":"2026-11-27T10:00:00.000Z","enc":"none","body":null}',
    '{"kind":"entry","id":"10000000-0000-4000-8000-000000000002","updatedAt":"2026-11-27T10:00:00.000Z","enc":"none","body":["비밀"]}',
    '{"kind":"note","id":"10000000-0000-4000-8000-000000000002","updatedAt":"2026-11-27T10:00:00.000Z","enc":"none","body":{"id":"10000000-0000-4000-8000-000000000002","note":"비밀"}}',
    '{"kind":"entry","id":"10000000-0000-4000-8000-000000000002","updatedAt":"2026-11-27T10:00:00","enc":"none","body":{"id":"10000000-0000-4000-8000-000000000002","note":"비밀"}}'
  ]::jsonb[] loop
    begin
      perform public.push_records(jsonb_build_array(bad));
      assert false, format('잘못된 레코드를 받았다: %s', bad);
    exception when invalid_parameter_value then
      get stacked diagnostics msg = message_text, detail = pg_exception_detail;
      assert msg = 'invalid record at 1', format('오류가 위치를 알린다: %s', msg);
      assert position('비밀' in coalesce(msg, '') || coalesce(detail, '')) = 0, '오류에 본문이 실리지 않는다';
    end;
  end loop;
  assert (select count(*) from public.sync_records where id = '10000000-0000-4000-8000-000000000002') = 0, '아무것도 남지 않는다';
end $$;

-- AC-9 표에 직접 쓰거나 커서를 정할 수 없다(충돌 규칙과 커서는 push_records만 지킨다)
do $$ begin
  begin
    insert into public.sync_records (user_id, kind, id, body, updated_at, seq) values (auth.uid(), 'entry', '10000000-0000-4000-8000-000000000009', '{"id":"10000000-0000-4000-8000-000000000009"}', now(), 999999);
    assert false, '표에 직접 넣었다';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.sync_records set seq = -5, updated_at = '2000-01-01';
    assert false, '표를 직접 고쳤다';
  exception when insufficient_privilege then null;
  end;
  begin
    perform setval('public.sync_records_seq', 999999);
    assert false, '커서 시퀀스를 바꿨다';
  exception when insufficient_privilege then null;
  end;
  begin
    truncate public.sync_records;
    assert false, '표를 비웠다';
  exception when insufficient_privilege then null;
  end;
end $$;

-- AC-9 다른 사용자는 A의 행을 보지 못하고, 같은 id를 올려도 A의 행은 그대로다
set request.jwt.claim.sub = '00000000-0000-4000-8000-00000000000b';
do $$ begin assert (select count(*) from public.sync_records) = 0, 'B는 A의 행을 보지 못한다'; end $$;
select public.push_records('[{"kind":"entry","id":"10000000-0000-4000-8000-000000000001","updatedAt":"2026-11-28T10:00:00.000Z","enc":"none","body":{"id":"10000000-0000-4000-8000-000000000001","v":"b"}}]');
do $$ begin assert (select count(*) from public.sync_records) = 1, 'B는 자기 행 하나만 본다'; end $$;
reset role;
do $$ begin
  assert (select body->>'v' from public.sync_records where user_id = '00000000-0000-4000-8000-00000000000a' and id = '10000000-0000-4000-8000-000000000001') = '3', 'B가 올려도 A의 본문은 그대로다';
end $$;

-- AC-7 계정을 지우면 자기 행과 로그인 사용자만 사라진다
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-4000-8000-00000000000a';
select public.delete_my_account();
reset role;
do $$ begin
  assert (select count(*) from public.sync_records where user_id = '00000000-0000-4000-8000-00000000000a') = 0, 'A의 행이 지워진다';
  assert not exists (select from auth.users where id = '00000000-0000-4000-8000-00000000000a'), 'A의 로그인 사용자가 지워진다';
  assert (select count(*) from public.sync_records where user_id = '00000000-0000-4000-8000-00000000000b') = 1, 'B의 행은 남는다';
  assert exists (select from auth.users where id = '00000000-0000-4000-8000-00000000000b'), 'B의 로그인 사용자는 남는다';
end $$;

-- 로그인하지 않은 사람은 올리기도 계정 삭제도 부를 수 없다
set role anon;
do $$ begin
  begin
    perform public.delete_my_account();
    assert false, '손님이 계정 삭제를 불렀다';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.push_records('[]');
    assert false, '손님이 올리기를 불렀다';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
\echo 'sync_records: 모든 검사 통과'
