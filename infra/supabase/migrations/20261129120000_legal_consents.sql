-- 처음 로그인할 때 받은 약관과 처리방침 동의. 동의한 판은 packages/legal의 LEGAL_VERSIONS에서 브라우저가 보낸다.
-- 한 계정에 동의는 한 번이라, 행이 이미 있으면 더 쓰지 않는다. 판이 바뀌어도 다시 받지 않고, 법이 재동의를 요구할 때 판을 비교하려고 남긴다.
-- 계정을 지우면 함께 지워진다.

create table if not exists public.legal_consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  terms_version text not null check (terms_version ~ '^\d+\.\d+$'),
  privacy_version text not null check (privacy_version ~ '^\d+\.\d+$'),
  -- 만 14세 이상이라는 확인. 생년은 묻지 않는다
  age_confirmed boolean not null check (age_confirmed),
  -- 시각은 서버가 정한다
  agreed_at timestamptz not null default now()
);

create index if not exists legal_consents_user on public.legal_consents (user_id);

alter table public.legal_consents enable row level security;

-- 브라우저는 자기 행을 읽기만 한다. 쓰기는 record_legal_consent로만 한다
drop policy if exists legal_consents_select_own on public.legal_consents;
create policy legal_consents_select_own on public.legal_consents for select to authenticated using (user_id = auth.uid());

revoke all on public.legal_consents from anon, authenticated, public;
grant select on public.legal_consents to authenticated;

-- 부른 사람(auth.uid())의 동의를 남긴다. 이미 동의한 계정이면 아무것도 하지 않는다.
-- 판은 형식만 보고, 만 14세 이상 확인이 없으면 남기지 않는다
create or replace function public.record_legal_consent(terms_version text, privacy_version text, age_confirmed boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  if coalesce(terms_version !~ '^\d+\.\d+$' or privacy_version !~ '^\d+\.\d+$', true) then
    raise exception 'versions must look like 1.0' using errcode = 'invalid_parameter_value';
  end if;
  if age_confirmed is not true then
    raise exception 'age must be confirmed' using errcode = 'invalid_parameter_value';
  end if;
  -- 같은 사람이 두 탭에서 동시에 눌러도 한 행만 남게 줄을 세운다
  perform pg_advisory_xact_lock(hashtextextended('legal_consents:' || me::text, 0));
  if exists (select from public.legal_consents where user_id = me) then
    return;
  end if;
  insert into public.legal_consents (user_id, terms_version, privacy_version, age_confirmed)
  values (me, record_legal_consent.terms_version, record_legal_consent.privacy_version, true);
end;
$$;

revoke all on function public.record_legal_consent(text, text, boolean) from anon, authenticated, public;
grant execute on function public.record_legal_consent(text, text, boolean) to authenticated;
