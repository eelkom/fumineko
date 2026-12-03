# 운영 DB 백업과 복원

Supabase 무료 플랜에는 백업이 없어, GitHub Actions가 하루 한 번 운영 DB를 떠서 암호화해 Cloudflare R2에 둔다. 돈이 들지 않는 범위에서 기록 유실을 막는 장치이고, 사용자가 모여 Supabase Pro(일일 백업, PITR)나 자체 서버(#332)로 옮기면 다시 정한다.

## 무엇을, 언제, 어디에

| 항목 | 내용 |
| --- | --- |
| 대상 | 운영 프로젝트 `fumineko`의 `public` 스키마(기록 `sync_records`, 동의 `legal_consents`, 함수, 정책)와 `auth` 스키마(로그인 사용자). Storage는 쓰지 않아 뺀다 |
| 형식 | `pg_dump --format=custom`. 올리기 전에 `pg_restore --list`가 읽고, 세 표의 데이터 항목이 있는지 본다 |
| 암호화 | age 공개 키(X25519). 개인 키는 운영자만 오프라인으로 가진다. 워크플로, 저장소, R2 어디에도 개인 키가 없어 백업을 만드는 쪽도 보관하는 쪽도 풀 수 없다 |
| 언제 | 매일 03:17 KST 예약 실행과 수동 실행(Actions → DB 백업 → Run workflow) |
| 어디에 | R2 버킷 `fumineko-db-backup`의 `daily/fumineko-<UTC 시각>.dump.age` |
| 보관 | 30일. R2 수명 주기 규칙이 지운다(만료 뒤 하루 안). 처리방침은 "30일이 지나면 늦어도 하루 안에"로 밝힌다 |
| 접속 | Supavisor session 풀러(포트 5432, IPv4). 직접 연결은 무료 플랜에서 IPv6만이라 GitHub 러너가 닿지 않고, transaction 풀러(6543)는 세션 상태를 지키지 않아 `pg_dump`에 맞지 않는다. `dump.sh`가 6543 주소를 거절한다 |
| `pg_dump` 버전 | 실행 때 서버의 `server_version_num`을 읽어 같은 메이저의 `postgresql-client-NN`을 PGDG에서 설치하고, 다르면 실패한다. 서버 메이저는 실행 로그 첫 단계에 찍힌다 |
| 실패 알림 | 백업 job이 실패하면 `backup-red` 라벨 이슈를 열고(열려 있으면 댓글), 다시 성공하면 닫는다 |

보관 30일의 근거:

- 사고를 알아채는 데 걸리는 시간. 동기화 사고는 사용자가 다음에 다른 기기에서 열 때 드러나고, 하루 한두 번 쓰는 앱이라 몇 주 안에 알게 된다. 30일이면 사고 전 백업이 남는다
- 지운 계정이 남는 기간. 회원탈퇴한 계정도 그동안 백업에 남으므로 짧을수록 좋다. 처리방침 3장 1항과 회원탈퇴 안내가 이 30일을 밝힌다
- 비용. 지금 덤프는 수십 KB~수 MB이고 30개를 두어도 R2 무료 한도(저장 10GB, 쓰기 100만 회)의 아주 작은 부분이다. 내보내기 요금은 없다

보관 기간을 바꾸면 수명 주기 규칙, 이 문서, `packages/legal`의 처리방침과 회원탈퇴 안내를 함께 바꾸고 판을 올린다.

## 설정(사용자가 직접)

비밀 값은 만든 사람의 비밀번호 관리자와 아래 자리에만 둔다. 저장소, 이슈, 대화에 붙이지 않는다. 이 장치를 밝힌 처리방침 1.1은 배포일에 시행하므로 배포가 끝나면 바로 넣어도 된다. 6번의 마지막 변수가 비어 있는 동안은 백업이 돌지 않는다.

1. **age 키 쌍.** 맥에서 `brew install age` 뒤 아래를 실행한다. `-pq=false`가 필요하다(러너의 age 1.1은 post-quantum 키를 읽지 못한다)
   ```bash
   age-keygen -pq=false -o fumineko-db-backup-key.txt
   ```
   화면에 찍힌 `public key: age1...`(62자)이 공개 키다. 파일 전체(`AGE-SECRET-KEY-1...` 줄)가 개인 키이고, 비밀번호 관리자의 보안 메모와 오프라인 사본(USB 등) 두 곳에 두고 맥의 파일은 지운다. 개인 키를 잃으면 모든 백업을 풀 수 없다
2. **R2 켜기와 버킷.** Cloudflare 대시보드(도메인과 같은 운영자 개인 계정) → R2 Object Storage. 처음이면 R2를 켠다(결제 수단을 물을 수 있으나 무료 한도 안에서는 청구되지 않는다). Create bucket
   - 이름 `fumineko-db-backup`
   - Location: Provide a location hint → Asia-Pacific (APAC). 관할(Jurisdiction)은 고르지 않는다. 위치 힌트는 처음 만들 때만 정해지고 최선 노력이다
   - Default storage class: Standard(무료 한도는 Standard에만 있다)
3. **수명 주기 규칙.** 버킷 → Settings → Object lifecycle rules → Add rule
   - 이름 `daily-30d`, 접두사(prefix) `daily/`, Delete uploaded objects after 30 days. 기본으로 있는 미완료 멀티파트 정리 규칙은 그대로 둔다
4. **API 토큰.** R2 → Manage API tokens(Account Details의 API Tokens) → Create Account API token
   - 이름 `github-db-backup`, 권한 Object Read & Write, Specify bucket(s)에서 `fumineko-db-backup` 하나만, TTL Forever
   - R2에는 쓰기 전용 권한이 없어 이 토큰은 이 버킷을 읽고 지울 수도 있다. 백업이 암호문이라 토큰이 새도 내용은 보이지 않지만 백업을 지울 수는 있다. 워크플로는 main에서만 백업 job을 돌린다
   - 만들면 Access Key ID와 Secret Access Key가 한 번만 보인다. Account ID는 R2 개요 화면 오른쪽에 있다
5. **Supabase 접속 문자열.** Supabase 대시보드 → 프로젝트 `fumineko` → Connect → Connection String → Method: Session pooler. `postgresql://postgres.<ref>:[YOUR-PASSWORD]@aws-…pooler.supabase.com:5432/postgres` 모양이고, 비밀번호 자리에 DB 비밀번호를 넣는다(특수 문자는 URL 인코딩)
6. **GitHub.** 저장소 `eelkom/fumineko` → Settings
   1. Secrets and variables → Actions → Secrets 탭 → New repository secret으로 넣는다. 저장소 비밀 값은 모든 플랜의 비공개 저장소에서 쓸 수 있고, 워크플로가 main에서만 백업 job을 돌린다

      | 이름 | 값 |
      | --- | --- |
      | `DB_BACKUP_DATABASE_URL` | 5번의 session 풀러 접속 문자열 |
      | `DB_BACKUP_R2_ACCOUNT_ID` | Cloudflare Account ID |
      | `DB_BACKUP_R2_ACCESS_KEY_ID` | 4번의 Access Key ID |
      | `DB_BACKUP_R2_SECRET_ACCESS_KEY` | 4번의 Secret Access Key |

   2. 같은 화면의 Variables 탭 → New repository variable

      | 이름 | 값 |
      | --- | --- |
      | `DB_BACKUP_R2_BUCKET` | `fumineko-db-backup` |
      | `DB_BACKUP_AGE_RECIPIENT` | 1번의 공개 키 `age1...`. 공개해도 되는 값이고, 이것을 넣는 순간 백업이 켜진다. 맨 마지막에 넣는다 |

7. **첫 실행.** Actions → DB 백업 → Run workflow(main). 끝나면 실행 요약의 "올림: daily/…" 줄과 R2 버킷의 객체를 본다. 첫 단계 로그의 "서버 PostgreSQL 메이저"를 아래 "기록"에 적는다
8. **복원 연습.** 아래 "복원 연습"을 한 번 해 보고 결과를 "기록"에 적는다

## 복원 확인(로컬)

백업이 실제로 풀리고 기록이 들어 있는지 운영 DB를 건드리지 않고 본다. 맥에 `age`와 Homebrew PostgreSQL(서버와 같거나 새 메이저, 예: `brew install postgresql@17`)이 있어야 한다.

1. 내려받기: Cloudflare 대시보드 → R2 → `fumineko-db-backup` → `daily/`에서 가장 최근 객체를 Download
2. 개인 키를 비밀번호 관리자에서 임시 파일로 꺼낸다(예: `~/fumineko-db-backup-key.txt`)
3. 저장소 루트에서 실행한다. `postgresql@17`처럼 버전 붙은 패키지면 앞에 `PATH="$(brew --prefix postgresql@17)/bin:$PATH"`를 붙인다
   ```bash
   bash infra/supabase/backup/restore-check.sh ~/Downloads/fumineko-<시각>.dump.age ~/fumineko-db-backup-key.txt
   ```
   개인 키로 풀고, 임시 로컬 Postgres를 띄워 `--no-owner --no-acl`로 복원한 뒤 `public`·`auth` 표마다 행 수를 보인다. 끝나면 임시 DB와 풀린 덤프를 지운다. 더 들여다보려면 앞에 `RESTORE_KEEP=1`을 붙이면 DB를 켜 두고 접속과 끄는 명령을 알려 준다
4. 행 수 확인: Supabase SQL Editor에서 같은 표를 세어 견준다. 백업 뒤 생긴 행만큼 운영 쪽이 많을 수 있다
   ```sql
   select (select count(*) from auth.users) as users,
          (select count(*) from public.sync_records) as records,
          (select count(*) from public.legal_consents) as consents;
   ```
5. "pg_restore 오류"가 0이 아니면 `./restore-errors.log`를 본다. Supabase에만 있는 확장이나 역할(예: `auth` 함수가 가리키는 것)에 관한 오류는 로컬에서 날 수 있고, 표 만들기나 데이터(`COPY`) 오류면 백업이 쓸모없으니 이슈로 연다
6. 끝나면 개인 키 임시 파일, 내려받은 백업, `restore-errors.log`를 지운다

## 운영 복구(사고 때)

운영 DB의 기록이 사라지거나 깨졌을 때만 한다. 되돌리기 전에 지금 상태를 먼저 떠 둔다(Actions에서 DB 백업을 수동 실행).

1. 원인을 막는다. 웹이 원인이면 Vercel에서 앞 배포로 되돌린다(`accounts-and-secrets.md` "배포 확인과 되돌리기")
2. 사고 전 마지막 백업을 위 "복원 확인"으로 풀고 행 수를 본다(`RESTORE_KEEP=1`)
3. 백업 시각 뒤 회원탈퇴한 사용자를 되살리지 않는다. 임시 DB의 `auth.users` id 가운데 지금 운영 `auth.users`에 없는 id(백업 뒤 탈퇴한 사람)를 먼저 뽑아, 그 사람의 행은 넣지 않는다. 사고로 운영 `auth.users`가 일부라도 사라졌으면 이 비교로는 피해자와 탈퇴자를 가를 수 없으니, 회원탈퇴 요청 메일과 사고 시각, 사라진 행의 범위를 대조해 판단한다
4. 되살릴 범위를 정한다. 한 사용자나 일부 행이면 임시 DB에서 그 행만 골라 SQL Editor로 넣는다. 전체면 새 Supabase 프로젝트를 만들어 `infra/supabase/migrations`를 적용한 뒤 `pg_restore --data-only --no-owner --no-acl`로 `auth.users`와 `public` 표 데이터를 넣고, 웹의 Supabase 주소와 키, Google OAuth 리디렉션 주소를 새 프로젝트로 바꾼다
5. 무엇이 사라졌고 무엇을 되살렸는지 이슈에 남긴다. 사용자 기록이 유출되었으면 개인정보 보호법에 따른 통지와 신고를 따로 판단한다

전체 복구는 아직 연습하지 않았다. 처음 하게 되면 실제로 한 순서로 이 절을 고친다.

## 실패했을 때

`backup-red` 이슈의 실행 링크에서 실패한 단계를 본다.

| 단계 | 흔한 원인 | 할 일 |
| --- | --- | --- |
| 클라이언트 설치 | 비밀 값이나 변수가 비었다, 접속 문자열이 틀렸다, 프로젝트가 멈췄다(무료 플랜은 활동이 적으면 멈춘다) | 값을 다시 넣거나 대시보드에서 프로젝트를 다시 켠다 |
| 덤프, 확인, 암호화 | DB 비밀번호가 바뀌었다, 표 이름이 바뀌었다(`dump.sh`의 확인 목록), 공개 키 형식이 틀렸다 | 접속 문자열을 새로 넣는다. 표를 바꾼 마이그레이션이면 `dump.sh`와 `test.sh`를 같은 PR에서 고친다 |
| R2에 올리기 | 토큰이 만료되거나 지워졌다, 버킷 이름이 다르다 | 4번으로 토큰을 새로 만들어 비밀 값을 바꾼다 |

## 기록

| 날짜 | 한 일 | 서버 메이저 | 결과 |
| --- | --- | --- | --- |
| 2026-12-03 | 첫 실행(수동, Actions 실행 47098254112) | 17(pg_dump 17.12) | 성공. `daily/fumineko-20261203T114141Z.dump.age` 138,111바이트. 덤프 확인과 올린 크기 대조 통과, 실패 알림 이슈 없음 |
| 2026-12-03 | 복원 연습(R2 대시보드에서 내려받아 `restore-check.sh`, 로컬 PostgreSQL 17.12) | 17 | 성공. pg_restore 오류 0. 행 수가 운영과 같다(`auth.users` 1, `auth.identities` 1, `public.sync_records` 11, `public.legal_consents` 1) |
