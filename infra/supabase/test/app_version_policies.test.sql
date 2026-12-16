-- 마이그레이션을 적용한 DB에서 돈다. 실패하면 assert가 예외를 낸다
\set ON_ERROR_STOP on

-- AC-3 iOS 줄은 최소 버전 1.0, 스토어 주소 빈 값으로 들어간다
do $$ begin
  assert (select min_version from public.app_version_policies where platform = 'ios') = '1.0', 'iOS 최소 버전은 1.0';
  assert (select store_url is null from public.app_version_policies where platform = 'ios'), 'iOS 스토어 주소는 비어 있다';
end $$;

-- AC-2 로그인하지 않은 사람(anon)도 함수로 읽는다. 없는 플랫폼은 빈 값이다. Android 줄은 최소 버전 1.0과 Play 주소로 들어간다
set role anon;
do $$ begin
  assert (public.app_version_policy('ios')::jsonb) = '{"minVersion": "1.0", "storeUrl": null}'::jsonb, 'anon이 iOS 정책을 읽는다';
  assert (public.app_version_policy('android')::jsonb) = '{"minVersion": "1.0", "storeUrl": "https://play.google.com/store/apps/details?id=com.fumineko.app"}'::jsonb, 'anon이 Android 정책을 읽는다';
  assert (public.app_version_policy('web')::jsonb) = '{"minVersion": null, "storeUrl": null}'::jsonb, '없는 플랫폼은 빈 값';
  assert (public.app_version_policy(null)::jsonb) = '{"minVersion": null, "storeUrl": null}'::jsonb, '빈 플랫폼도 빈 값';
end $$;

-- AC-2 브라우저는 표를 직접 읽거나 쓰지 못한다
do $$ begin
  begin
    perform 1 from public.app_version_policies;
    assert false, 'anon이 표를 읽었다';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set role authenticated;
do $$ begin
  assert (public.app_version_policy('ios')::jsonb ->> 'minVersion') = '1.0', '로그인한 사람도 읽는다';
  begin
    update public.app_version_policies set min_version = '0.1';
    assert false, 'authenticated가 표를 고쳤다';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- AC-3 운영자가 값을 바꾼 뒤 마이그레이션을 다시 돌려도 덮지 않는다
update public.app_version_policies set min_version = '1.2', store_url = 'https://apps.apple.com/app/id1' where platform = 'ios';
\ir ../migrations/20261207120000_app_version_policies.sql
do $$ begin
  assert (public.app_version_policy('ios')::jsonb) = '{"minVersion": "1.2", "storeUrl": "https://apps.apple.com/app/id1"}'::jsonb, '바꾼 값이 남는다';
end $$;

-- 형식이 틀린 값은 넣지 못한다
do $$ begin
  begin
    update public.app_version_policies set min_version = 'latest' where platform = 'ios';
    assert false, '틀린 버전을 넣었다';
  exception when check_violation then null;
  end;
  begin
    update public.app_version_policies set store_url = 'http://example.com' where platform = 'ios';
    assert false, 'https가 아닌 주소를 넣었다';
  exception when check_violation then null;
  end;
end $$;
update public.app_version_policies set min_version = '1.0', store_url = null where platform = 'ios';
\echo 'app_version_policies: 모든 검사 통과'
