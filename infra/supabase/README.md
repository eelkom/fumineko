# Supabase

웹 로그인과 기록 동기화의 서버 쪽이다(ADR 0005, 0010, 0011). 표준 Postgres만 쓰고, 표와 함수는 이 폴더의 SQL 마이그레이션으로만 만든다. 대시보드에서 손으로 바꾸지 않는다.

- `migrations/`: 시각 순서로 적용하는 SQL. 같은 파일을 다시 돌려도 깨지지 않게 쓴다
- `backup/`: 운영 DB 백업(`dump.sh`)과 복원 확인(`restore-check.sh`), 둘의 왕복 시험(`test.sh`, CI `db` job). 설정과 절차는 `docs/ops/db-backup.md`
- `functions/`: Edge Function(Deno). 앱만 쓰는 서버 일을 둔다. `deno test infra/supabase/functions/`로 시험하고 CI `db` job도 돌린다
- `test/run.sh`: 임시 로컬 Postgres(Homebrew `postgresql`)에 Supabase의 `auth`만 흉내 내어 마이그레이션을 적용하고 `test/*.test.sql`을 돌린다. CI(`ci.yml`의 `db` job)도 PR과 main 푸시마다 러너의 PostgreSQL로 같은 스크립트를 돌린다

## 적용

프로젝트는 하나(`fumineko`, 서울)이고 공개 주소와 로컬 개발이 함께 쓴다(ADR 0011). 그래서 적용 전에 `test/run.sh`가 통과해야 한다.

1. Supabase 대시보드 → SQL Editor에서 새 마이그레이션 파일 내용을 그대로 실행한다. 또는 Supabase CLI로 `supabase link` 뒤 `supabase db push`
2. Database → Tables에서 새 표의 RLS가 켜져 있는지 본다

## 되돌리기

운영 DB는 되돌리지 않고 앞으로만 간다. 내리는 마이그레이션(down)은 두지 않는다. 대신 웹을 앞 배포로 되돌려도(`docs/ops/accounts-and-secrets.md` "배포 확인과 되돌리기") 그 코드가 새 스키마에서 그대로 돌게 쓴다.

- 더하기만 한다: 새 표, 새 열(기본값이 있거나 비어도 되는), 새 함수. 이전 코드가 모르는 것이 생겨도 이전 코드는 깨지지 않는다
- 바꾸거나 지우는 것은 두 번에 나눈다: 먼저 새 것을 더하고 코드가 새 것만 쓰게 배포한 뒤, 이전 코드로 돌아갈 일이 없을 때 다음 마이그레이션에서 옛것을 지운다
- 함수의 인자나 돌려주는 모양을 바꿀 때도 같다. 새 이름이나 새 인자로 더하고, 옛 함수는 코드가 더 부르지 않을 때 지운다
- 마이그레이션이 잘못 들어갔으면 되돌리는 SQL을 손으로 돌리지 않고, 고치는 새 마이그레이션을 `test/run.sh`로 확인한 뒤 적용한다

## 계약

- 표 `sync_records`: 기기와 계정 사이에 주고받는 레코드(`packages/contracts`의 `SyncRecord`). 본문은 도메인 레코드 그대로이고, 서버는 위로 꺼낸 종류, id, 고친 시각, 지운 시각으로만 고르고 가른다. `seq`는 받기 커서다. 브라우저(`authenticated`)는 자기 행을 읽기만 한다
- 함수 `push_records(jsonb)`: 정의자 권한으로 부른 사람의 행만 쓴다. 고친 시각이 늦은 쪽, 같으면 지운 쪽, 그것도 같으면 이미 있는 쪽을 둔다. 같은 사용자의 올리기는 잠금으로 줄을 세운다. 반영한 수를 돌려준다
- `push_records(jsonb)`: 올리기. 고친 시각이 늦은 쪽, 같으면 지운 쪽을 남긴다. 부른 사람의 권한(RLS)으로 돈다
- `delete_my_account()`: 부른 사람의 행과 로그인 사용자를 지운다. 브라우저에는 공개 키만 있어 정의자 권한으로 돈다
- 표 `app_version_policies`와 함수 `app_version_policy(platform)`: 앱 플랫폼마다 최소 지원 버전과 스토어 주소(`packages/contracts`의 `appVersion`). 로그인하지 않은 사람(`anon`)도 함수로 `{ minVersion, storeUrl }`을 읽고, 표는 직접 읽거나 쓰지 못한다. 값은 SQL Editor에서 바꾼다(`update public.app_version_policies set min_version = '1.1', updated_at = now() where platform = 'ios'`). 스토어 주소는 iOS면 `https://apps.apple.com/`, Android면 `https://play.google.com/`으로 시작해야 앱이 버튼을 둔다. 최소 버전을 올리기 전에 그 버전이 스토어에 공개되었는지 본다

- 표 `dangol_purchases`와 함수 `record_dangol_purchase(...)`: 계정의 단골 구매 기록(ADR 0020, 0024). 원거래 번호(Play는 구매 토큰) 하나가 한 행이고 한 계정에만 붙는다. 스토어(`store`, `app_store` 또는 `play`), 상품, 환경(`Production`, `Sandbox`), 지금 반영한 거래, 구매 시각, 이번 기간 끝(평생은 비어 있다), 환불 시각, 체험으로 시작했는지, 지금 판의 서명 시각을 둔다. 쓰기는 Apple 서명을 검증했거나 Google에 확인한 Edge Function이 `service_role`로 함수를 불러서만 하고, 로그인한 사람은 자기 행을 읽기만 한다. 함수는 같은 원거래를 잠금으로 줄 세운다. 거래끼리는 구매 시각이 뒤인 쪽(같으면 만료가 뒤인 쪽)이 환불 여부까지 통째로 바꾸고, 같은 거래의 판(환불 전, 환불, 환불 취소)끼리는 Apple 서명 시각이 늦은 쪽이 이긴다. 그래서 순서가 뒤바뀌어 온 알림이 환불을 걷거나 되살리지 못하고, 업그레이드 전 옛 거래의 환불은 기록을 흔들지 않는다. Play는 Google에 상태를 물은 시각이 서명 시각 자리에 들어가고, 한 번 환불된 토큰은 다시 살아나지 않는다. App Store 함수가 부르는 `record_dangol_transaction(...)`은 스토어를 `app_store`로 정해 같은 규칙을 부른다. 결과는 `applied`, `stale`, `unknown`(계정 없이 왔는데 기록이 없다), `other_account`(다른 계정에 붙은 원거래)다. 계정을 지우면 함께 지워진다

## Edge Function

- `revoke-apple-token`: 앱에서 Apple로 가입한 사람이 회원탈퇴할 때 Apple 토큰을 취소한다(App Store 심사 지침 5.1.1(v)). 앱이 Apple 확인 시트로 받은 인가 코드를 `{ authorizationCode }`로 보내면, 부른 사람의 세션으로 Apple 신원을 확인하고, 코드를 Apple 토큰으로 바꿔 그 토큰의 주인(id_token `sub`)이 부른 사람인지 본 뒤 Apple에 취소한다. 토큰은 남기지 않는다. 성공은 204, 실패는 `{ error: 종류 }`(`unauthorized`, `not_apple`, `bad_request`, `not_configured`, `other_user`, `apple_token`, `apple_revoke`)이고 코드와 토큰은 응답에 싣지 않는다. 계정 삭제는 하지 않고, 앱이 이어서 `delete_my_account()`를 부른다. 웹에서 탈퇴하면 Apple 확인 시트를 띄울 수 없어 이 함수를 부르지 않는다. 웹은 Apple 로그인이 없어 Apple 신원은 앱에서만 붙고, 앱에서 탈퇴하면 취소된다
- 비밀 설정(Edge Functions → Secrets): `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`(`.p8` 내용). 넣는 절차는 `docs/ops/accounts-and-secrets.md` "앱 로그인(iOS)"
- 배포: `supabase functions deploy revoke-apple-token --workdir infra --project-ref <ref>`. JWT 확인은 켠 채로 둔다
- `dangol-transactions`: 앱이 보낸 단골 서명 거래(StoreKit 2 JWS)를 계정에 남긴다. 앱은 로그인한 채 사거나 복원했을 때, 단골인 채 로그인했을 때 현재 권한의 거래를 `{ transactions }`로 보낸다(`packages/contracts`의 `dangolPurchase`). 거래마다 Apple 서명(심어 둔 Apple Root CA - G3까지 이어지는 체인), 번들 ID, 계정 토큰(`appAccountToken`)을 보고 `record_dangol_transaction`을 부른다. 계정 토큰이 있으면 부른 사람이어야 하고, 없으면(로그인 전에 산 구매) 원거래가 다른 계정에 붙지 않았을 때만 부른 사람에게 붙인다. 응답은 거래마다 `applied`, `stale`, `other_account`, `invalid`이고, 요청 전체의 실패는 `{ error: 종류 }`(`unauthorized`, `bad_request`, `not_configured`, `record_failed`)다. JWT 확인은 켠 채로 배포한다
- `app-store-notifications`: App Store Server Notifications V2 웹훅. Apple이 보낸 알림과 그 안의 서명 거래를 같은 방식으로 검증하고 계정 없이 `record_dangol_transaction`을 부른다. 갱신은 새 거래로, 환불은 환불 시각으로 반영되고, 기록이 없는 원거래는 만들지 않는다. 서명이 틀리면 401, 기록하지 못하면 500(Apple이 다시 보낸다), 그 밖은 모두 200이다. Apple은 세션 없이 부르므로 `--no-verify-jwt`로 배포한다. 서명이 곧 인증이다
- 위 두 함수가 쓰는 비밀 값은 플랫폼이 넣는 `SUPABASE_URL`과 secret 키뿐이라 따로 넣을 것이 없다. App Store 서명 검증은 네트워크 없이 끝난다. 시험(`_shared/testChain.ts`)은 Apple 것이 아닌 자체 체인으로 서명하고, 운영 검증기는 그 체인을 거부한다
- `play-purchases`: Android 앱이 보낸 Google Play 구매를 계정에 남긴다(ADR 0024). 앱은 `{ purchases: [{ productId, purchaseToken }] }`를 `dangol-transactions`와 같은 때에 보낸다. 구매 토큰은 서명된 증명이 아니라 조회 열쇠라, Google Play Developer API에 지금 상태를 물은 답만 믿고 `record_dangol_purchase`를 부른다. 살 때 실은 계정 id(`obfuscatedExternalAccountId`)가 있으면 부른 사람이어야 한다. 승인하지 않은 구매면 승인도 한다. 응답은 `dangol-transactions`와 같고 실패 종류에 `play_unavailable`(Google에 묻지 못했다)이 더 있다. JWT 확인은 켠 채로 배포한다
- `play-notifications`: Play 실시간 개발자 알림(RTDN) 웹훅. Pub/Sub 푸시가 부르고, 푸시에 붙은 Google 서명 ID 토큰의 서명, 받는 주소(이 함수의 주소), 서비스 계정을 확인한다. 알림은 신호로만 쓰고 상태는 Google에 다시 물어 이미 있는 기록에 반영한다. 환불 알림이면 환불로 남긴다. 승인하지 않은 결제는 기록이 없어도(로그인하지 않은 구매) 승인만 한다. 인증이 틀리면 401, 묻거나 승인하거나 기록하지 못하면 500(Pub/Sub가 다시 보낸다), 그 밖은 200이다. `--no-verify-jwt`로 배포한다
- Play 두 함수의 비밀 설정: `GOOGLE_PLAY_SERVICE_ACCOUNT`(서비스 계정 키 JSON 전체), `PLAY_PUSH_SERVICE_ACCOUNT`(푸시에 쓰는 서비스 계정 이메일). 만들고 넣는 절차는 `docs/ops/accounts-and-secrets.md` "단골 결제(Android)". 없으면 두 함수 모두 500이고, 기기의 결제와 단골 판정은 그대로 된다
- 배포: `supabase functions deploy play-purchases --workdir infra --project-ref <ref>`, `supabase functions deploy play-notifications --no-verify-jwt --workdir infra --project-ref <ref>`
- 배포: `supabase functions deploy dangol-transactions --workdir infra --project-ref <ref>`, `supabase functions deploy app-store-notifications --no-verify-jwt --workdir infra --project-ref <ref>`. 웹훅 주소(`https://<ref>.supabase.co/functions/v1/app-store-notifications`)는 App Store Connect에 넣는다(`docs/ops/accounts-and-secrets.md` "단골 결제")
