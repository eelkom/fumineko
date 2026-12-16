-- 첫 Android 버전(1.0)부터 최소 지원 버전을 읽는다. 스토어 주소는 패키지 이름으로 정해져 있어 공개 전에도 넣는다.
-- 다시 돌려도 운영자가 바꾼 값을 덮지 않는다
insert into public.app_version_policies (platform, min_version, store_url)
values ('android', '1.0', 'https://play.google.com/store/apps/details?id=com.fumineko.app')
on conflict (platform) do nothing;
