-- 앱 플랫폼마다 최소 지원 버전과 스토어 주소. 앱이 켜질 때 app_version_policy로 읽고, 앱 버전이 더 낮으면 업데이트를 안내한다.
-- 로그인 전에도 읽으므로 로그인(Supabase Auth)에 기대지 않는다. 자체 서버로 옮겨 Auth를 꺼도 옛 앱이 이 함수로 안내를 받는다.
-- 값은 운영자가 SQL로만 바꾼다. 브라우저는 표를 직접 읽거나 쓰지 못한다.

create table if not exists public.app_version_policies (
  platform text primary key check (platform in ('ios', 'android')),
  -- 형식은 packages/contracts appVersion의 VERSION과 같게 둔다(앱은 그 형식만 비교한다)
  min_version text not null check (min_version ~ '^\d+(\.\d+)*$'),
  -- 스토어의 앱 주소. 스토어에 등록하기 전에는 비어 있고, 앱은 버튼 없이 안내한다
  store_url text check (store_url ~ '^https://'),
  updated_at timestamptz not null default now()
);

alter table public.app_version_policies enable row level security;
revoke all on public.app_version_policies from anon, authenticated, public;

-- 첫 iOS 버전(1.0)부터 쓴다. 다시 돌려도 운영자가 바꾼 값을 덮지 않는다
insert into public.app_version_policies (platform, min_version) values ('ios', '1.0') on conflict (platform) do nothing;

-- 그 플랫폼의 { minVersion, storeUrl }. 줄이 없으면 둘 다 null이다. 계약은 packages/contracts의 appVersion
create or replace function public.app_version_policy(platform text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object('minVersion', p.min_version, 'storeUrl', p.store_url)
  from (select 1) as one
  left join public.app_version_policies as p on p.platform = app_version_policy.platform;
$$;

revoke all on function public.app_version_policy(text) from anon, authenticated, public;
grant execute on function public.app_version_policy(text) to anon, authenticated;
