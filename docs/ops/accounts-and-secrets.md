# 계정과 비밀 값

외부 서비스 계정, 권한, 비밀 값이 **어디에 있는지**를 적는다. 값 자체는 여기에도 저장소 어디에도 적지 않는다.
아직 만들지 않은 계정은 `(예정)`으로 표시한다.

## 환경

| 환경 | 쓰임 | 앱 이름·ID | 결제 | 분석·오류 키 |
| --- | --- | --- | --- | --- |
| development | 로컬 개발, 시뮬레이터 | `노비노비 Dev`, 번들 ID 끝에 `.dev` | 스토어 샌드박스 | 개발 프로젝트 |
| preview | 내부 테스트(TestFlight 내부, Play 내부 테스트) | `노비노비 Preview`, `.preview` | 스토어 샌드박스 | 개발 프로젝트 |
| production | 스토어 출시 | `노비노비`, 접미사 없음 | 실결제 | 운영 프로젝트 |

세 환경은 Expo `app.config.ts`와 EAS 빌드 프로필 `development`·`preview`·`production`으로 나눈다. 접미사가 달라서 한 기기에 함께 설치된다.

## 계정

| 서비스 | 무엇에 쓰나 | 비밀 값의 위치 | 상태 |
| --- | --- | --- | --- |
| Apple Developer · App Store Connect | iOS 빌드·심사·인앱 상품, Family Controls 권한 신청 | App Store Connect API 키(`.p8`)는 EAS 자격 증명 | 예정 |
| Google Play Console | Android 빌드·심사·인앱 상품 | 서비스 계정 JSON은 EAS 자격 증명 | 예정 |
| Expo · EAS | 빌드, 스토어 제출, OTA 업데이트 | EAS Secrets(환경별) | 예정 |
| RevenueCat | 구독·평생권 관리 | 공개 SDK 키는 앱 설정, 비밀 키는 EAS Secrets | 예정 |
| PostHog | 제품 분석(웹 앱 공개 때부터) | 프로젝트 키(환경별)는 EAS Secrets와 호스팅 환경 변수 | 예정 |
| Sentry | 오류 수집(웹 앱 공개 때부터) | DSN은 앱·웹 설정, 업로드 토큰은 EAS Secrets와 호스팅 환경 변수 | 예정 |
| 웹 호스팅 | 랜딩·약관과 웹 앱(Vercel). Hobby 플랜은 비상업 용도라 수익화 전에 Pro로 올린다 | 호스팅 환경 변수 | 있음(아래 "웹 호스팅") |
| Supabase | 로그인과 동기화(서울, dev·prod 프로젝트를 나눈다. 무료 플랜은 활동이 적으면 멈추고 백업이 없어 출시 전 Pro로 올린다) | anon 키는 앱·웹 설정(공개), service_role 키는 클라이언트에 넣지 않고 서버 환경 변수에만 | 예정 |
| OAuth 제공자(Google·Apple·카카오) | 로그인 수단 | 클라이언트 비밀 값은 Supabase 대시보드 인증 설정 | 예정 |
| 도메인 · DNS | 웹, 유니버설 링크, 서버 | DNS 토큰은 GitHub Environments | 예정 |
| GitHub | 저장소, Actions | GitHub Environments(`preview`·`production`) | 있음 |

## 웹 호스팅

Vercel 팀 `eelkoms-projects`의 프로젝트 `nobinobi`가 GitHub 저장소와 연결되어 있다.

- 빌드: 루트 디렉터리 `apps/web`, 프레임워크 Next.js, Node 24(CI와 같다). pnpm 워크스페이스를 저장소 루트에서 설치하고 Turborepo로 빌드한다
- 배포: `main`에 병합하면 production, PR마다 preview 주소가 생긴다
- 함수 리전: 서울(`icn1`). 첫 시장이 한국이라 사용자와 가까운 곳에 둔다
- 접근: Vercel 로그인 보호가 `vercel.app` 주소 전체에 걸려 있어 팀 밖에서는 볼 수 없다. 공개할 때 연결할 도메인만 보호에서 빠진다
- 환경 변수: `NEXT_PUBLIC_SITE_URL`은 아직 넣지 않았다. 넣기 전까지 robots.txt가 검색을 막는다(`apps/web/.env.example`)

## 규칙

- 저장소에는 `.env.example`만 둔다. 실제 `.env`와 스토어 키(`.p8`·`.p12`·`.jks`)는 `.gitignore` 대상이다.
- 비밀 값을 실수로 커밋했으면 커밋을 되돌리는 것으로 끝내지 않고 값을 새로 발급한다.
- 키를 새로 만들거나 옮기면 이 표의 위치를 같은 PR에서 고친다.

## 서버 인프라

자체 서버가 생기면 `infra/`(Terraform)를 추가하고 그때의 결정을 ADR로 남긴다. 따를 규칙:

- Terraform은 비밀 값의 그릇만 만들고 값은 클라우드 CLI로 넣는다. tfstate에 비밀 값이 남지 않게 한다.
- GitHub Actions는 키 파일 없이 Workload Identity Federation으로 인증한다.
- PR에서 plan 결과를 코멘트로 달고, 병합하면 staging 뒤 prod 순서로 적용한다. 최초 1회 `bootstrap/`은 사람이 직접 적용한다.
- 비밀 값 없는 `terraform.tfvars`와 `.terraform.lock.hcl`은 커밋한다.
- DNS를 Cloudflare 무료 플랜에 두면 프록시를 켜지 않는다(DNS만 사용).
- DB는 시점 복구(PITR)와 삭제 보호를 켜고, 로그는 사용자와 가까운 리전에 둔다.
- 결제를 직접 연동으로 옮길 때는 App Store Server Notifications와 Google Play 실시간 개발자 알림(RTDN)을 받을 엔드포인트가 필요하다.
