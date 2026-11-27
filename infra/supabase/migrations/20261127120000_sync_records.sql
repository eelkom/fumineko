-- 기기와 계정 사이에 주고받는 레코드(packages/contracts의 SyncRecord). 표준 Postgres만 쓴다(ADR 0005).
-- 본문(body)은 도메인 레코드 그대로이고, 서버는 본문을 열지 않고 위로 꺼낸 칸으로 고르고 가른다.

create sequence if not exists public.sync_records_seq;

create table if not exists public.sync_records (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('entry', 'segment', 'timer', 'profile')),
  id uuid not null,
  body jsonb not null check (jsonb_typeof(body) = 'object' and coalesce(body ->> 'id' = id::text, false) and octet_length(body::text) <= 65536),
  updated_at timestamptz not null,
  deleted_at timestamptz,
  -- 본문 암호화 방식. 지금은 암호화하지 않는다
  enc text not null default 'none' check (enc in ('none')),
  -- 받기 커서. push_records가 넣거나 바꿀 때마다 새 값을 매긴다
  seq bigint not null default nextval('public.sync_records_seq'),
  primary key (user_id, kind, id)
);

create index if not exists sync_records_user_seq on public.sync_records (user_id, seq);

alter table public.sync_records enable row level security;

-- 브라우저는 자기 행을 읽기만 한다. 쓰기는 push_records로만 해서 충돌 규칙과 커서를 서버가 지킨다.
-- Supabase는 public 스키마의 새 표·시퀀스·함수에 기본 권한을 주므로 모두 거두고 필요한 것만 준다
drop policy if exists sync_records_insert_own on public.sync_records;
drop policy if exists sync_records_update_own on public.sync_records;
drop policy if exists sync_records_select_own on public.sync_records;
create policy sync_records_select_own on public.sync_records for select to authenticated using (user_id = auth.uid());

revoke all on public.sync_records from anon, authenticated, public;
grant select on public.sync_records to authenticated;
revoke all on sequence public.sync_records_seq from anon, authenticated, public;

drop function if exists public.push_records(jsonb);

-- 레코드를 올리고 반영한 수를 돌려준다(커서가 아니다. 커서는 받기로만 얻는다).
-- 같은 레코드가 이미 있으면 고친 시각이 늦은 쪽, 같으면 지운 쪽을 남긴다. 그것도 같으면 이미 있는 쪽을 둔다.
-- 정의자 권한으로 돌지만 부른 사람(auth.uid())의 행만 쓴다.
-- 같은 사용자의 올리기는 잠금으로 줄을 세워, 커서 순서와 커밋 순서가 같다(받기가 늦게 커밋된 행을 놓치지 않는다)
create function public.push_records(records jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  applied integer;
  bad bigint;
  -- 계약처럼 UTC 밀리초 시각만 받는다
  stamp constant text := '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$';
begin
  if me is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  if records is null or jsonb_typeof(records) <> 'array' or jsonb_array_length(records) > 200 then
    raise exception 'records must be an array of at most 200' using errcode = 'invalid_parameter_value';
  end if;
  -- 표의 check보다 먼저 본다. check 위반 오류는 행 전체(본문)를 실어 서버 로그에 남기 때문에, 여기서는 위치만 알린다
  select min(i) into bad
  from jsonb_array_elements(records) with ordinality as r (v, i)
  where not coalesce(
    jsonb_typeof(v) = 'object'
    and v ->> 'kind' in ('entry', 'segment', 'timer', 'profile')
    and coalesce(v ->> 'enc', 'none') in ('none')
    and v ->> 'id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and v ->> 'updatedAt' ~ stamp
    and (v -> 'deletedAt' is null or v ->> 'deletedAt' ~ stamp)
    and jsonb_typeof(v -> 'body') = 'object'
    and v -> 'body' ->> 'id' = v ->> 'id'
    and octet_length((v -> 'body')::text) <= 65536,
    false);
  if bad is not null then
    raise exception 'invalid record at %', bad using errcode = 'invalid_parameter_value';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('sync_records:' || me::text, 0));
  insert into public.sync_records as cur (user_id, kind, id, body, updated_at, deleted_at, enc)
  -- 한 묶음에 같은 레코드가 여럿이면 이기는 하나만 남긴다
  select distinct on (kind, id) me, kind, id, body, updated_at, deleted_at, enc
  from (
    select r ->> 'kind' as kind, (r ->> 'id')::uuid as id, r -> 'body' as body,
           (r ->> 'updatedAt')::timestamptz as updated_at, (r ->> 'deletedAt')::timestamptz as deleted_at,
           coalesce(r ->> 'enc', 'none') as enc, i
    from jsonb_array_elements(records) with ordinality as e (r, i)
  ) as incoming
  -- 완전 동률이면 묶음에서 먼저 온 쪽
  order by kind, id, updated_at desc, deleted_at is null, i
  on conflict (user_id, kind, id) do update
    set body = excluded.body, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at, enc = excluded.enc, seq = nextval('public.sync_records_seq')
    where excluded.updated_at > cur.updated_at
       or (excluded.updated_at = cur.updated_at and excluded.deleted_at is not null and cur.deleted_at is null);
  get diagnostics applied = row_count;
  return applied;
end;
$$;

revoke all on function public.push_records(jsonb) from anon, authenticated, public;
grant execute on function public.push_records(jsonb) to authenticated;

-- 계정을 지운다. 부른 사람(auth.uid())의 레코드와 로그인 사용자만 지운다.
-- 브라우저에는 공개 키만 있어 auth 사용자를 지울 수 없으므로 정의자 권한으로 돈다
create or replace function public.delete_my_account()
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
  delete from public.sync_records where user_id = me;
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.delete_my_account() from anon, authenticated, public;
grant execute on function public.delete_my_account() to authenticated;
