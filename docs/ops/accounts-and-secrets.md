# 계정과 비밀 값

외부 서비스 계정, 권한, 비밀 값이 **어디에 있는지**를 적는다. 값 자체는 여기에도 저장소 어디에도 적지 않는다.
아직 만들지 않은 계정은 `(예정)`으로 표시한다.

## 환경

| 환경 | 쓰임 | 앱 이름·ID | 결제 | 분석·오류 키 |
| --- | --- | --- | --- | --- |
| development | 로컬 개발, 시뮬레이터 | `후미냥 Dev`, 번들 ID 끝에 `.dev` | 스토어 샌드박스 | 개발 프로젝트 |
| preview | 내부 테스트(TestFlight 내부, Play 내부 테스트) | `후미냥 Preview`, `.preview` | 스토어 샌드박스 | 개발 프로젝트 |
| production | 스토어 출시 | `후미냥`, 접미사 없음 | 실결제 | 운영 프로젝트 |

번들 ID의 바탕은 `com.fumineko.app`이다. 지금은 production 값 하나만 있고, 세 환경은 Capacitor 설정(`capacitor.config.ts`)과 네이티브 빌드 구성(iOS scheme·configuration, Android product flavor) `development`·`preview`·`production`으로 나눌 예정이다. 접미사가 달라서 한 기기에 함께 설치된다.

## 계정

| 서비스 | 무엇에 쓰나 | 비밀 값의 위치 | 상태 |
| --- | --- | --- | --- |
| Apple Developer · App Store Connect | iOS 빌드·심사·인앱 상품(단골 구독 그룹 `dangol`과 상품 셋, ADR 0020). App Store Server Notifications V2는 Supabase Edge Function 주소로 받는다 | App Store Connect API 키(`.p8`)와 서명 인증서는 GitHub Environments | 예정 |
| Google Play Console | Android 빌드·심사·인앱 상품. 싱크런 랩스 조직 계정을 함께 쓴다 | 업로드 키(`.jks`)는 사용자의 맥과 별도 백업 한 곳, 값은 그 맥의 `apps/mobile/android/local.properties`. 서비스 계정 JSON은 Supabase Edge Function 비밀 설정 | 계정 있음, 앱 만들기 전 |
| PostHog | 제품 분석(웹 앱 공개 때부터) | 프로젝트 키는 호스팅 환경 변수(웹), 앱 빌드는 앱을 빌드하는 기기의 `apps/web/.env`에 같은 키 | 웹·앱 있음(아래 "분석과 오류 수집") |
| Sentry | 오류 수집(웹 앱 공개 때부터) | DSN과 소스맵 업로드 토큰은 호스팅 환경 변수(웹), 앱 빌드는 앱을 빌드하는 기기의 `apps/web/.env`에 같은 값 | 웹·앱 있음(아래 "분석과 오류 수집") |
| 웹 호스팅 | 웹 앱과 약관·공유 링크(Vercel). Hobby 플랜은 비상업 용도라 수익화 전에 Pro로 올린다 | 호스팅 환경 변수 | 있음(아래 "웹 호스팅") |
| Supabase | 로그인과 동기화(서울 `ap-northeast-2`, ADR 0011. 지금은 프로젝트 하나이고, 출시 전 Pro로 올릴 때 dev를 나눈다. 무료 플랜은 활동이 적으면 멈추고 백업이 없다) | publishable 키는 웹 설정(공개), secret 키는 클라이언트에 넣지 않고 서버 환경 변수에만 | 있음(아래 "로그인") |
| OAuth 제공자 | 로그인 수단. 웹은 Google Cloud OAuth 클라이언트 하나. iOS 앱은 Google(iOS 클라이언트)과 Apple을 네이티브 시트로 쓰고, Android 앱은 Google만 계정 창으로 쓴다(ADR 0012, 0023). LINE과 카카오는 보류. 이메일 로그인을 쓰지 않아 메일 발송 서비스(SMTP)와 보내는 도메인 인증은 두지 않는다. Supabase 인증의 사이트 주소는 도메인이고, 리디렉트 허용 목록과 Google 클라이언트의 승인된 주소에는 도메인과 vercel.app 주소를 함께 둔다 | 클라이언트 비밀 값은 Supabase 대시보드 인증 설정 | 웹 Google 있음(아래 "로그인") |
| 도메인 · DNS | `fumineko.com`. 웹, 받는 메일, 나중에 유니버설 링크와 서버 | 등록과 DNS는 Cloudflare 대시보드. DNS 토큰이 생기면 GitHub Environments | 있음(아래 "도메인") |
| Cloudflare R2 | 운영 DB의 암호화된 백업 보관(버킷 `fumineko-db-backup`, 위치 힌트 APAC, 30일 수명 주기). 도메인과 같은 운영자 개인 계정 | 버킷 하나에 Object Read & Write인 API 토큰은 GitHub 저장소 비밀 값(`DB_BACKUP_*`). 백업을 푸는 age 개인 키는 운영자의 비밀번호 관리자와 오프라인 사본에만 | 예정(설정 순서는 `db-backup.md`) |
| GitHub | 저장소, Actions | GitHub Environments(`preview`·`production`, 예정). 백업 접속 문자열과 R2 키는 저장소 비밀 값, 백업 공개 키와 버킷 이름은 저장소 변수 | 있음 |

## 웹 호스팅

Vercel 팀 `eelkoms-projects`의 프로젝트 `fumineko`가 GitHub 저장소 `eelkom/fumineko`와 연결되어 있다. 각 서비스의 이름을 바꾸면 이 문서를 함께 고치고, Sentry의 주소 이름(slug)을 바꾸면 `apps/web/next.config.ts`의 `org`·`project`도 고친다.

- 빌드: 루트 디렉터리 `apps/web`, 프레임워크 Next.js, Node 24(CI와 같다). pnpm 워크스페이스를 저장소 루트에서 설치하고 Turborepo로 빌드한다
- 배포: `main`에 병합하면 production, PR마다 preview 주소가 생긴다
- 함수 리전: 서울(`icn1`). 첫 시장이 한국이라 사용자와 가까운 곳에 둔다
- 공개 주소: `https://fumineko.com`. 프로젝트 도메인에 apex와 `www.fumineko.com`을 두고, www는 apex로 영구 리디렉트(308)한다. 처음 쓰던 `nobinobi-indol.vercel.app`도 production을 그대로 보여 주지만 밖에 알리지 않는다(기기 기록이 주소마다 따로 저장된다)
- 환경 변수: production의 `NEXT_PUBLIC_SITE_URL`이 `https://fumineko.com`이라 robots.txt와 sitemap이 도메인을 가리키고 검색을 허용한다. 비어 있으면 검색을 막는다(`apps/web/.env.example`). 빌드 때 들어가는 값이라 바꾸면 다시 배포해야 반영된다

### 배포 확인과 되돌리기

- 어느 커밋이 나갔는가: production 배포는 `main` 병합 커밋 하나마다 하나이고, Vercel이 배포마다 커밋 SHA를 기록하고 그 커밋에 GitHub 상태 `Vercel`(배포 화면 링크)을 단다. `gh api repos/eelkom/fumineko/commits/<SHA>/status`가 `success`면 그 커밋의 배포가 끝난 것이다. 지금 공개 주소가 어느 배포인지는 Vercel 대시보드 Deployments의 Current 표시(또는 Vercel MCP `list_deployments`의 production 맨 위와 `githubCommitSha`)로 본다
- 배포 뒤 확인: 병합한 세션이나 사람이 `https://fumineko.com/ko/app`이 200으로 열리고 바뀐 화면이 보이는지 본다. 기록은 브라우저에만 저장되므로 새 브라우저 창에서 기록해 봐도 다른 사용자의 기록에 닿지 않는다. 로그인해 동기화하는 확인은 운영 계정이 아닌 시험용 Google 계정으로만 한다
- 웹 되돌리기: 대시보드 Deployments에서 Instant Rollback 또는 `vercel rollback`. 다시 빌드하지 않고 라우팅만 바꿔 몇 초 안에 돌아간다. Hobby 플랜은 바로 앞 production 배포로만 되돌릴 수 있다. 되돌린 뒤에는 `main`에 병합해도 production 도메인이 새 배포로 넘어가지 않으므로, 고친 커밋을 병합한 뒤 `vercel promote <배포>`나 대시보드 Promote로 되돌리기를 푼다. 그 전에 GitHub에서 원인 PR을 revert해 `main`과 공개 주소를 맞춘다
- DB는 웹과 따로 되돌리지 않는다. 마이그레이션은 앞으로만 가고, 웹을 앞 배포로 돌려도 새 스키마에서 돌도록 마이그레이션을 쓴다(`infra/supabase/README.md` "되돌리기")

## 로그인

웹 로그인은 Supabase Auth의 Google 공급자 하나다(ADR 0010, 0011). 브라우저가 PKCE로 Supabase에 로그인하고, Supabase가 Google과 주고받는다. Google 클라이언트 비밀 값은 Supabase 대시보드에만 있고 저장소와 Vercel에는 없다.

### Supabase

- 조직 `eelkom`(무료 플랜), 프로젝트 `fumineko`, 리전 Northeast Asia (Seoul) `ap-northeast-2`. 프로젝트 주소(Project URL)는 대시보드 홈과 Settings → API Keys에 있다
- 데이터베이스 비밀번호는 만든 사람의 비밀번호 관리자에만 있다. 잃으면 Settings → Database에서 새로 정한다. 바꾸면 백업 접속 문자열(GitHub 저장소 비밀 값 `DB_BACKUP_DATABASE_URL`)도 바꾼다
- 백업: 무료 플랜에 백업이 없어 GitHub Actions가 하루 한 번 떠서 R2에 둔다. 설정, 복원, 실패 대응은 [db-backup.md](db-backup.md)
- Authentication → Sign In / Providers: Google을 켰다. Apple은 앱 출시 때 켠다(아래 "앱 로그인(iOS)"). Email은 껐다(매직 링크, OTP 포함). 익명 로그인은 껐다
- Authentication → URL Configuration
  - Site URL: `https://fumineko.com`
  - Redirect URLs: `https://fumineko.com/**`, `https://nobinobi-indol.vercel.app/**`, `http://localhost:3000/**`
- API 키는 Settings → API Keys의 새 방식(publishable, secret)을 쓴다. 옛 anon·service_role 키는 2027년 초에 없어진다

### Google Cloud

- 조직 `cmlee5075-org` 아래 프로젝트 `fumineko`. 콘솔의 Google 인증 플랫폼(APIs & Services → OAuth)에서 관리한다
- 브랜딩(동의 화면): 앱 이름 `Fumineko`, 지원 이메일은 소유자 계정 주소. 대상은 외부이고 테스트 모드로 시작했다. 공개 전에 프로덕션으로 게시한다(테스트 모드는 테스트 사용자로 등록한 계정만 로그인된다)
- 클라이언트 `fumineko-web`(웹 애플리케이션)
  - 승인된 JavaScript 원본: `https://fumineko.com`, `https://nobinobi-indol.vercel.app`, `http://localhost:3000`
  - 승인된 리디렉션 URI: `https://<Supabase 프로젝트 ref>.supabase.co/auth/v1/callback` 하나
- 브랜딩의 승인된 도메인: `fumineko.com`, `nobinobi-indol.vercel.app`, `<Supabase 프로젝트 ref>.supabase.co`. 클라이언트에 원본을 더하면 자동으로 들어간다
- 클라이언트 ID와 비밀 값은 Supabase의 Google 공급자 설정에 넣었다. 비밀 값을 새로 만들면 그곳도 함께 바꾼다

### 앱 로그인(iOS)

앱은 웹뷰 안 OAuth를 쓰지 않는다. 네이티브 시트(Capgo 소셜 로그인 플러그인)로 Google이나 Apple의 ID 토큰을 받아 Supabase `signInWithIdToken`에 넘긴다. 시트에는 nonce의 SHA-256 해시를, Supabase에는 원래 nonce를 준다. 같은 Google 계정이면 웹과 앱이 같은 Supabase 사용자(UUID)다. Google의 `sub`는 클라이언트가 달라도 같기 때문이다. Apple로 가입한 사람이 회원탈퇴하면 앱이 Apple 확인 시트를 한 번 더 띄워 인가 코드를 받고, Edge Function `revoke-apple-token`이 그 코드를 토큰으로 바꿔 Apple에 취소한다(`infra/supabase/README.md` "Edge Function").

설정 체크리스트(값은 저장소에 넣지 않는다. 팀 ID와 `.p8` 키는 Supabase 비밀 설정에만 둔다):

- [x] Apple Developer → Identifiers → `com.fumineko.app`에 Sign in with Apple을 켠다(저장소의 `App.entitlements`가 이 권한을 요청한다)
- [x] Apple Developer → Keys에서 Sign in with Apple을 켠 키를 만들고 `.p8`을 내려받는다. 키 ID를 적어 둔다. `.p8`은 다시 받을 수 없으니 비밀번호 관리자에 둔다
- [x] Supabase → Authentication → Sign In / Providers → Apple을 켜고 Client IDs에 `com.fumineko.app`을 넣는다. 네이티브 로그인만 쓰므로 Secret Key(웹 OAuth용)는 비워 둔다
- [x] Supabase → Edge Functions → Secrets에 `APPLE_TEAM_ID`(팀 ID), `APPLE_KEY_ID`(키 ID), `APPLE_PRIVATE_KEY`(`.p8` 내용 전체, BEGIN·END 줄 포함)를 넣는다. `APPLE_CLIENT_ID`는 넣지 않으면 번들 ID다
- [x] 함수를 배포한다: `supabase functions deploy revoke-apple-token --workdir infra --project-ref <ref>`(JWT 확인을 켠 채로)
- [x] Google Cloud → 같은 프로젝트 `fumineko`에 iOS 클라이언트 `fumineko-ios`(번들 ID `com.fumineko.app`)를 만든다. 클라이언트 ID와 역순 클라이언트 ID(`com.googleusercontent.apps.…`)가 나온다
- [x] Supabase → Google 공급자 → Client IDs에 웹 클라이언트 ID 뒤로 iOS 클라이언트 ID를 쉼표로 더한다. Skip nonce checks는 끈 채로 둔다
- [x] 앱 빌드 기기의 `apps/web/.env`에 `NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID`(iOS 클라이언트 ID)를 넣는다. 앱 빌드도 `NEXT_PUBLIC_SUPABASE_URL`·`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`를 쓴다
- [x] `apps/mobile/ios/App/project.yml`의 빌드 설정 `GOOGLE_REVERSED_CLIENT_ID`에 역순 클라이언트 ID를 넣는다(공개 값이라 커밋해도 된다). Google 시트가 앱으로 돌아오는 URL scheme이다
- [ ] Apple Developer → Certificates, Identifiers & Profiles → Services → Sign in with Apple for Email Communication에 보내는 주소 `contact@fumineko.com`(또는 도메인 `fumineko.com`)을 등록한다. 이메일 가리기로 가입한 사람의 전달용 주소(`@privaterelay.appleid.com`)로는 등록한 곳에서 보낸 메일만 전달된다. 회원탈퇴 안내가 앱을 못 쓰는 사람에게 전달용 주소로 확인 메일을 보낸다고 약속하므로 출시 전에 한다. 보내려면 Gmail의 "다른 주소에서 메일 보내기"도 필요하다(아래 "도메인")
- [ ] 기기에서 확인: 웹에서 쓰던 Google 계정으로 앱에 로그인해 기록이 보이는지, Apple로 가입해 회원탈퇴한 뒤 iPhone 설정 → Apple 계정 → Apple로 로그인에서 후미냥이 사라졌는지

Apple 확인 시트를 닫으면 탈퇴하지 않는다. 토큰 취소가 실패하면(설정 누락, Apple 오류) 오류 종류만 알리고 탈퇴는 그대로 한다. 사용자는 iPhone 설정에서 직접 연결을 끊을 수 있다.

### 앱 로그인(Android)

Android 앱은 Google 계정 창(Credential Manager)으로 ID 토큰을 받아 iOS와 같은 길로 Supabase에 넘긴다. 앱은 웹 클라이언트 `fumineko-web`의 ID를 쓰고, 그래서 토큰의 받는 쪽도 웹 클라이언트다. Supabase 설정은 바꾸지 않는다. Google은 앱의 패키지 이름과 서명 키가 같은 프로젝트의 Android 클라이언트로 등록돼 있는지 본다. 등록되지 않은 키로 서명한 앱에서는 계정 창이 실패한다. Android 클라이언트 ID는 어디에도 넣지 않는다.

서명 키마다 Android 클라이언트가 하나씩 필요하다(패키지 이름 `com.fumineko.app`은 같다).

- [x] 개발용 `fumineko-android-debug`: 빌드 기기의 `~/.android/debug.keystore` 지문. 기기마다 키가 다르므로 다른 컴퓨터에서 빌드하면 하나 더 만든다
- [x] 업로드 키 `fumineko-android-upload`: 업로드 키로 서명한 빌드를 직접 설치해 볼 때 쓴다
- [x] Play 앱 서명 키: 스토어에서 받은 앱이 쓴다. Play Console의 앱 무결성 화면에 지금 키, 양자 내성 키, 기존 키의 SHA-1이 따로 있어 셋 다 등록했다(`fumineko-android-play`, `fumineko-android-play-pqc`, `fumineko-android-play-previous`). 이것이 없으면 내부 테스트와 출시 앱에서 로그인이 되지 않는다
- [x] 앱 빌드 기기의 `apps/web/.env`에 `NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID`(웹 클라이언트 ID)를 넣는다

지문은 `keytool -list -v -keystore <키 파일> -alias <별칭>`의 SHA1 줄이다.

### iOS 위젯

홈 화면 위젯 확장(`com.fumineko.app.widget`)은 앱과 App Group 폴더 하나를 함께 쓴다. 앱이 그 폴더에 위젯 자료를 쓰고 위젯이 읽는다. App Group ID와 Apple 팀 ID는 저장소에 두지 않고, 빌드하는 기기의 `apps/mobile/ios/App/Config/Local.xcconfig`(커밋하지 않는다, 꼴은 `Local.xcconfig.example`)에 `FUMINEKO_APP_GROUP`·`DEVELOPMENT_TEAM`으로 둔다. 값의 정본은 Apple Developer 화면이다. 비어 있으면 앱은 위젯 자료를 쓰지 않고 위젯은 빈 상태로 보인다.

- [x] Apple Developer → Identifiers → App Groups에서 그룹을 하나 만든다(`group.`으로 시작)
- [x] Identifiers의 `com.fumineko.app`과 `com.fumineko.app.widget`(없으면 만든다)에 App Groups를 켜고 위 그룹을 고른다
- [x] 빌드 기기의 `Config/Local.xcconfig`에 그룹 ID와 팀 ID를 넣는다

### 단골 결제

단골은 StoreKit 2로 앱에서 사고, 계정에 남기는 기록과 App Store 알림은 Supabase Edge Function이 받는다(ADR 0020, `infra/supabase/README.md` "Edge Function"). 따로 넣는 비밀 값은 없다.

- [x] Supabase에 마이그레이션 `dangol_purchases`를 적용하고 `dangol-transactions`, `app-store-notifications`를 배포한다
- [x] App Store Connect → 앱 → 앱 정보 → App Store 서버 알림에 프로덕션 서버 URL과 Sandbox 서버 URL을 둘 다 `https://<Supabase 프로젝트 ref>.supabase.co/functions/v1/app-store-notifications`로, 버전 2로 넣는다. 같은 프로젝트가 두 환경을 함께 받고 기록의 `environment`로 가른다
- [ ] 넣은 뒤 Sandbox로 테스트 알림을 보내 함수 로그에 `type=TEST`가 남는지 본다

### 단골 결제(Android)

Google Play로 팔고, 로그인한 사람의 구매 기록과 Play 알림은 Supabase Edge Function이 받는다(ADR 0024, `infra/supabase/README.md` "Edge Function"). 서버 설정이 없어도 앱에서 사고 쓰는 것은 된다. 계정 기록, iPhone과 잇기, 앱을 열지 않은 사이 끝난 결제의 승인만 되지 않는다.

Supabase와 Google Cloud(상품보다 먼저 할 수 있다):

- [x] Supabase에 마이그레이션 `dangol_purchases_store`를 적용한다. 앱보다 먼저 한다. 이미 배포한 App Store 함수는 그대로 돈다
- [x] Google Cloud(로그인 클라이언트가 있는 프로젝트)에서 Google Play Android Developer API와 Cloud Pub/Sub API를 켠다
- [x] 서비스 계정 둘을 만든다. `play-billing`은 Play에 묻는 계정이고 Google Cloud 역할은 주지 않는다. `play-push`는 Pub/Sub 푸시에 쓰고 키를 만들지 않는다
- [ ] (서버 설정은 끝남, 파일 옮기기는 남음) `play-billing`의 키(JSON)를 내려받아 Supabase → Edge Functions → Secrets에 `GOOGLE_PLAY_SERVICE_ACCOUNT`로 파일 내용 전체를 넣고, 파일은 비밀번호 관리자에 두고 지운다. `PLAY_PUSH_SERVICE_ACCOUNT`에는 `play-push`의 이메일을 넣는다
  - Google Cloud 조직 정책 `iam.disableServiceAccountKeyCreation`이 키 만들기를 막는다. 키를 바꿀 때는 조직 정책 관리자 역할을 잠깐 붙여 이 프로젝트만 예외로 열고, 키를 만든 뒤 예외와 역할을 바로 되돌린다. 보안 설정을 여는 일이라 사용자 확인을 먼저 받는다
- [x] `play-purchases`, `play-notifications`를 배포한다
- [x] Pub/Sub 주제 `play-billing`을 만들고 `google-play-developer-notifications@system.gserviceaccount.com`에 게시자 역할을 준다
- [x] 그 주제에 푸시 구독을 만든다. 엔드포인트와 대상(audience)은 둘 다 `https://<Supabase 프로젝트 ref>.supabase.co/functions/v1/play-notifications`이고, 인증을 켜고 서비스 계정 `play-push`를 고른다

Play Console(결제 프로필을 만들고, 결제가 든 묶음 파일을 트랙에 올린 뒤):

- [x] 사용자 및 권한에서 `play-billing` 이메일을 초대하고 이 앱의 "재무 데이터 보기"와 "주문 및 구독 관리"만 준다
- [x] 구독 둘을 만든다. 상품 ID는 `com.fumineko.app.dangol.yearly`와 `com.fumineko.app.dangol.monthly`, 기본 요금제 ID는 `yearly`와 `monthly`(자동 갱신, 1년과 1개월), 가격은 `packages/contracts`의 `DANGOL_PRICES`다. 유예 기간은 기본값 그대로 둔다
- [x] 연간 기본 요금제에 혜택 `trial`을 만든다. 무료 체험 7일, 자격은 신규 고객 확보에서 "이 앱의 구독을 쓴 적 없음"이다(월간을 쓰던 사람도 받지 않는다)
- [x] 일회성 상품 `com.fumineko.app.dangol.lifetime`을 만든다. 소비하지 않는 상품 하나이고 수량은 여럿을 켜지 않는다
- [x] 수익 창출 설정의 실시간 개발자 알림에 주제 전체 이름(`projects/<프로젝트>/topics/play-billing`)을 넣고 "구독과 일회성 상품의 알림 모두"를 고른다. 그 밖의 설정은 평생의 승인과 환불을 알려 주지 않는다. 테스트 알림을 보내 함수 로그에 `nothing to apply`가 남는지 본다
- [x] 설정 → 라이선스 테스트에 시험 계정을 넣고 내부 테스트 트랙에서 산다. 시험 구매는 기록의 `environment`가 `Sandbox`라 다른 기기의 단골을 열지 않는다. 시험 구매의 체험은 3분, 1년은 30분이고, 승인하지 않으면 몇 분 안에 환불된다

### 환경 변수

| 변수 | 종류 | Vercel 환경 | 쓰임 |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | 공개(빌드 때 번들에 들어간다) | Production, Preview, Development | Supabase 프로젝트 주소(`https://<프로젝트 ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 공개 | Production, Preview, Development | publishable 키(`sb_publishable_`로 시작). 접근 통제는 RLS가 한다 |
| `NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID` | 공개 | 없음(앱 빌드 기기의 `.env`에만) | 앱 빌드의 네이티브 Google 로그인. 웹 빌드는 쓰지 않는다 |
| `NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID` | 공개 | 없음(앱 빌드 기기의 `.env`에만) | Android 앱 빌드의 네이티브 Google 로그인. 웹 클라이언트 ID를 넣는다. 웹 빌드는 쓰지 않는다 |
| `NEXT_PUBLIC_IOS_APP_ID` | 공개 | Production, Preview(앱이 App Store에 나온 뒤) | App Store 앱 ID(숫자). 웹의 단골 시트 앱 받기와 iPhone Safari 스마트 앱 배너가 쓴다. 비우면 둘 다 숨긴다 |

secret 키는 웹에 두지 않는다(Next.js API Route가 없다). Google 클라이언트 ID와 비밀 값은 환경 변수가 아니다.

PR마다 생기는 preview 주소는 허용 목록에 없어 preview에서는 Google 로그인이 Site URL로 돌아간다. preview에서 로그인을 시험해야 하면 Supabase Redirect URLs에 preview 주소 패턴을 더한다.

## 도메인

`fumineko.com` 하나만 쓴다. 언어는 경로(`/ko`·`/en`·`/ja`)로 나누고 나라별 도메인을 두지 않는다.

- 등록과 DNS: Cloudflare Registrar, 운영자 개인 계정. 팀 공용 계정에 두지 않는다. 갱신은 1년 단위다
- DNS 레코드(모두 프록시를 끄고 DNS만 쓴다. 인증서는 Vercel이 발급한다)

  | 이름 | 종류 | 값 |
  | --- | --- | --- |
  | `fumineko.com` | A | `216.198.79.1` |
  | `fumineko.com` | A | `64.29.17.1` |
  | `www` | CNAME | Vercel이 프로젝트 도메인 설정에 보여 주는 `*.vercel-dns-017.com` 주소 |

- 받는 메일: Cloudflare Email Routing이 `contact@fumineko.com`을 운영자 Gmail로 전달한다. MX·SPF·DKIM 레코드는 Email Routing이 넣고 잠근다. 받기만 하고, 이 주소로 보내려면 Gmail의 "다른 주소에서 메일 보내기"를 따로 설정한다. 나머지 주소(catch-all)는 버린다

## 분석과 오류 수집

둘 다 무료 플랜이고 데이터 지역은 US다. 웹 코드의 입구는 `apps/web/src/platform/analytics`(PostHog)와 `apps/web/src/platform/sentry`(Sentry)이고, 변수 이름과 설명은 `apps/web/.env.example`에 있다.

| 서비스 | 조직 · 프로젝트 | 대시보드에서 끈 것 |
| --- | --- | --- |
| PostHog US Cloud | `fumineko` · `fumineko-web` | autocapture, 세션 녹화, 히트맵, 웹 바이탈, 데드 클릭 |
| Vercel Web Analytics | Vercel 프로젝트 `fumineko`의 Analytics 탭에서 켠다(켜지 않으면 수집 스크립트가 404를 내고 아무것도 쌓이지 않는다). Hobby는 월 5만 이벤트, 보고 1개월이고 넘치면 수집만 멈춘다 | 해당 없음(코드는 운영 배포에서만 붙는다) |
| Sentry US | 표시 이름 `fumineko`. 주소 이름(slug)은 `nobinobi` · `nobinobi-web`(Next.js)이고 코드의 `org`·`project`가 이 값을 쓴다. slug를 바꾸면 조직 토큰이 끊긴다 | 해당 없음(코드에서 세션 녹화와 트레이싱을 쓰지 않는다) |

| 변수 | 종류 | Vercel 환경 | 쓰임 |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_POSTHOG_KEY` | 공개(빌드 때 번들에 들어간다) | Production, Preview, Development | PostHog 프로젝트 키. 없으면 아무 데도 보내지 않는다. 개발 서버(`next dev`)는 값이 있어도 보내지 않는다 |
| `NEXT_PUBLIC_POSTHOG_HOST` | 공개 | Production, Preview, Development | `https://us.i.posthog.com`. 없으면 같은 주소를 쓴다 |
| `NEXT_PUBLIC_SENTRY_DSN` | 공개 | Production, Preview, Development | 오류를 보낼 곳. 없거나 개발 서버면 보내지 않는다 |
| `SENTRY_AUTH_TOKEN` | 비밀(Sensitive), 빌드 전용 | Production, Preview | 소스맵 업로드. 없으면 업로드를 건너뛰고 빌드는 된다. Turborepo가 빌드에 넘긴다(`turbo.json`의 `passThroughEnv`) |

- preview와 production은 같은 PostHog·Sentry 프로젝트를 쓴다. Sentry는 이벤트의 environment(`vercel-preview`·`vercel-production`)로, PostHog는 모든 이벤트에 붙는 `deploy_env`(Vercel이 넣는 `NEXT_PUBLIC_VERCEL_ENV`)로 나눠 본다
- 앱 빌드(`pnpm build:app`)는 웹과 같은 PostHog·Sentry 프로젝트로 보내고, Sentry environment `app`과 PostHog `deploy_env` `app`으로 나눠 본다. 값은 앱을 빌드하는 기기의 `apps/web/.env`에 운영자가 직접 넣는다(`NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`). 키나 DSN이 비면 빌드 끝에 경고 한 줄이 나오고 그 묶음은 아무 데도 보내지 않는다. 토큰이 있으면 소스맵을 `nobinobi-web`에 올리고, 앱 묶음에는 `.map` 파일을 남기지 않는다(`apps/web/scripts/app-export.mjs`)
- iOS 앱과 Android 앱은 운영체제로 나눠 본다. Sentry는 `environment:app os.name:Android`로 찾고, PostHog는 `deploy_env = app`에 `OS`(`$os`) 조건을 더한다. 화면이 뜨기 전이나 네이티브 코드에서 앱이 통째로 꺼지는 오류는 Sentry에 오지 않으므로 Android는 Play Console의 Android vitals에서 본다
- 앱에는 주소창이 없어 `?internal=1`을 쓸 수 없다. 운영자 계정(아래 `internal` 표시)으로 로그인하면 그 앱이 이용 분석에서 빠진다. 오류 수집은 웹처럼 운영자도 뺀다는 구분이 없다
- E2E(`pnpm --filter @fumineko/web e2e`)는 프로덕션 빌드라 키와 DSN을 비우고 빌드한다(`apps/web/playwright.config.ts`)
- 코드에서도 PostHog의 자동 수집, 세션 녹화, 히트맵, 데드 클릭, 성능, 예외, 설문을 끈다. 대시보드 설정이 바뀌어도 코드가 막는다. 익명 기기 식별자는 쿠키 없이 localStorage(`ph_*`)에만 두고, 로그인하면 계정 식별자에 `fumineko:` 접두어를 붙인 SHA-256으로 `identify`하며(사람 프로필은 이때만 생긴다), 로그아웃하면 `reset`한다. 설정의 이용 분석 끄기, GPC, 내 기기 표시는 `consent.ts`의 판정 하나를 PostHog와 Vercel 방문 통계가 함께 따른다
- PostHog 이벤트(처리방침의 "통계")는 무료 플랜 기본 보관 1년이다. 처리방침의 "이용 기록 30일"은 화면 이용 기록(세션 녹화, 무료 플랜 기본 30일)을 켤 때의 보관 기간이다
- Vercel 방문 통계는 공개 화면 전체의 방문 수와 유입 경로를 본다. 쿠키 없이 같은 방문을 24시간 묶고, 보내기 전에 `utm_*` 밖의 검색어와 해시를 떼고 쪽지 공유 링크 번호를 `[id]`로 묶는다(`apps/web/src/platform/analytics/vercelEvent.ts`). 켜졌는지는 대시보드의 Analytics 탭에서 방문 수가 쌓이는지로 본다. 확인하려고 화면을 열 때는 운영자 기기 표시가 없는 브라우저를 쓴다(아래 `?internal=1`). Vercel MCP `aggregate_pageviews`는 이 프로젝트(Hobby)에서 방문이 쌓여 있어도 404 "Web Analytics not found"를 돌려주므로 켜짐 판단에 쓰지 않는다
- IP는 코드로 막을 수 없어 대시보드에서 끈다: PostHog 프로젝트 설정의 "Discard client IP data", Sentry 프로젝트 설정의 "Prevent Storing of IP Addresses"
- 운영자 본인의 브라우저는 분석에서 뺀다: 웹 앱 주소에 `?internal=1`을 붙여(예: `https://fumineko.com/ko/app?internal=1`) 기기와 브라우저마다 한 번 주소창에 직접 열면 그 브라우저는 PostHog 이벤트와 Vercel 방문을 보내지 않는다. 랜딩 주소에 붙여도 된다. `?internal=0`이면 다시 보낸다. 값은 읽은 뒤 주소에서 사라진다. 표시는 그 브라우저의 localStorage에만 있어 사이트 데이터를 지우면 다시 연다. 홈 화면에 설치한 웹 앱은 주소창이 없어 켤 수 없다. 운영자만 쓰는 수단이라 처리방침의 사용자 설정이 아니다
- 운영자 계정으로 로그인한 브라우저도 같은 표시가 켜진다(인앱 브라우저처럼 주소창이 없을 때 쓴다). 표시는 Supabase SQL 편집기에서 운영자 계정에만 단다: `update auth.users set raw_app_meta_data = raw_app_meta_data || '{"internal": true}' where email = '<운영자 이메일>';`. 새 값은 다음 로그인이나 토큰 갱신(1시간 안) 뒤에 브라우저에 닿는다. 로그인 전에 이미 보낸 이벤트는 남고, `?internal=0`으로 끈 브라우저는 로그인해도 다시 켜지지 않는다(`?internal=1`로 켠다). Android 인앱 브라우저는 Google 로그인이 막힐 수 있어 그때는 링크로 `?internal=1`을 연다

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
- App Store Server Notifications와 Play 실시간 개발자 알림(RTDN)은 Supabase Edge Function이 받는다(위 "단골 결제", "단골 결제(Android)").
