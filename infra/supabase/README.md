# Supabase

웹 로그인과 기록 동기화의 서버 쪽이다(ADR 0005, 0010, 0011). 표준 Postgres만 쓰고, 표와 함수는 이 폴더의 SQL 마이그레이션으로만 만든다. 대시보드에서 손으로 바꾸지 않는다.

- `migrations/`: 시각 순서로 적용하는 SQL. 같은 파일을 다시 돌려도 깨지지 않게 쓴다
- `test/run.sh`: 임시 로컬 Postgres(Homebrew `postgresql`)에 Supabase의 `auth`만 흉내 내어 마이그레이션을 적용하고 `test/*.test.sql`을 돌린다. CI(`ci.yml`의 `db` job)도 PR과 main 푸시마다 러너의 PostgreSQL로 같은 스크립트를 돌린다

## 적용

프로젝트는 하나(`fumineko`, 서울)이고 공개 주소와 로컬 개발이 함께 쓴다(ADR 0011). 그래서 적용 전에 `test/run.sh`가 통과해야 한다.

1. Supabase 대시보드 → SQL Editor에서 새 마이그레이션 파일 내용을 그대로 실행한다. 또는 Supabase CLI로 `supabase link` 뒤 `supabase db push`
2. Database → Tables에서 `sync_records`의 RLS가 켜져 있는지 본다

## 계약

- 표 `sync_records`: 기기와 계정 사이에 주고받는 레코드(`packages/contracts`의 `SyncRecord`). 본문은 도메인 레코드 그대로이고, 서버는 위로 꺼낸 종류, id, 고친 시각, 지운 시각으로만 고르고 가른다. `seq`는 받기 커서다. 브라우저(`authenticated`)는 자기 행을 읽기만 한다
- 함수 `push_records(jsonb)`: 정의자 권한으로 부른 사람의 행만 쓴다. 고친 시각이 늦은 쪽, 같으면 지운 쪽, 그것도 같으면 이미 있는 쪽을 둔다. 같은 사용자의 올리기는 잠금으로 줄을 세운다. 반영한 수를 돌려준다
- `push_records(jsonb)`: 올리기. 고친 시각이 늦은 쪽, 같으면 지운 쪽을 남긴다. 부른 사람의 권한(RLS)으로 돈다
- `delete_my_account()`: 부른 사람의 행과 로그인 사용자를 지운다. 브라우저에는 공개 키만 있어 정의자 권한으로 돈다
