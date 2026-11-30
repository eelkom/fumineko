-- 마이그레이션을 적용한 DB에서 돈다. 실패하면 assert가 예외를 낸다
\set ON_ERROR_STOP on
insert into auth.users values ('00000000-0000-4000-8000-0000000000c1'), ('00000000-0000-4000-8000-0000000000c2');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-4000-8000-0000000000c1';

-- AC-6 동의하면 판과 만 14세 확인, 서버 시각이 한 행 남고, 다시 불러도 행이 늘지 않는다
select public.record_legal_consent('1.0', '1.0', true);
select public.record_legal_consent('2.0', '2.0', true);
do $$ begin
  assert (select count(*) from public.legal_consents) = 1, '한 계정에 한 행';
  assert (select terms_version || '/' || privacy_version from public.legal_consents) = '1.0/1.0', '처음 동의한 판이 남는다';
  assert (select age_confirmed from public.legal_consents), '만 14세 이상 확인이 남는다';
  assert (select agreed_at > now() - interval '1 minute' from public.legal_consents), '시각은 서버가 정한다';
end $$;

-- AC-8 브라우저는 표에 직접 쓰지 못한다
do $$ begin
  begin
    insert into public.legal_consents (user_id, terms_version, privacy_version, age_confirmed) values ('00000000-0000-4000-8000-0000000000c1', '1.0', '1.0', true);
    assert false, '직접 넣었다';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.legal_consents;
    assert false, '직접 지웠다';
  exception when insufficient_privilege then null;
  end;
end $$;

-- AC-8 만 14세 확인이 없거나 판 형식이 틀리면 남기지 않는다
set request.jwt.claim.sub = '00000000-0000-4000-8000-0000000000c2';
do $$ begin
  begin
    perform public.record_legal_consent('1.0', '1.0', false);
    assert false, '만 14세 확인 없이 남겼다';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.record_legal_consent('latest', '1.0', true);
    assert false, '틀린 판을 남겼다';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.record_legal_consent(null, '1.0', true);
    assert false, '빈 판을 남겼다';
  exception when invalid_parameter_value then null;
  end;
  -- AC-8 다른 사람의 행은 보이지 않는다
  assert (select count(*) from public.legal_consents) = 0, 'B에게 A의 행이 보이지 않는다';
end $$;
select public.record_legal_consent('1.0', '1.0', true);

-- AC-8 계정을 지우면 동의도 함께 지워지고 다른 사람의 동의는 남는다
set request.jwt.claim.sub = '00000000-0000-4000-8000-0000000000c1';
select public.delete_my_account();
reset role;
do $$ begin
  assert not exists (select from public.legal_consents where user_id = '00000000-0000-4000-8000-0000000000c1'), 'A의 동의가 지워진다';
  assert exists (select from public.legal_consents where user_id = '00000000-0000-4000-8000-0000000000c2'), 'B의 동의는 남는다';
end $$;

-- 로그인하지 않은 사람은 동의를 남길 수 없다
set role anon;
do $$ begin
  begin
    perform public.record_legal_consent('1.0', '1.0', true);
    assert false, '손님이 동의를 남겼다';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
\echo 'legal_consents: 모든 검사 통과'
