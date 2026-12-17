# Google Play 등록

Google Play Console(이하 Console)에 넣는 문구와 답을 한곳에 둔다. 앱이 실제로 하는 일만 적고, 기능이 바뀌면 이 문서를 먼저 고친 뒤 Console에 옮긴다.
가격과 상품의 정본은 `packages/contracts`, 개인정보 항목의 정본은 `packages/legal`의 처리방침, iOS 쪽은 [app-store.md](app-store.md)다. 로그인과 결제의 서버 설정은 [accounts-and-secrets.md](accounts-and-secrets.md)의 "앱 로그인(Android)"과 "단골 결제(Android)"에만 적는다.

## 출시 범위

- 싱크런 랩스 조직 계정으로 낸다. 비공개 테스트 12명, 14일 조건은 개인 계정에만 걸려 해당하지 않는다. 내부 테스트 다음 바로 프로덕션이다
- Google Play가 되는 모든 나라(177곳과 "기타 국가")에 낸다. 문구는 한국어, 영어, 일본어를 모두 넣고 기본 언어는 영어(미국)다
- 휴대폰만 낸다. 태블릿용 스크린샷은 넣지 않는다
- 첫 출시에는 관리형 게시를 쓸 수 없다. 심사를 통과하면 바로 공개된다

문구는 App Store와 같은 글에서 시작하되 둘이 다르다. Play는 이름, 설명, 그림에 가격이나 순위를 내세우는 말("무료", "최고")을 쓰지 못하게 하므로 구독 안내의 "무료 체험" 말고는 쓰지 않는다. 해지 안내는 Google Play를 말한다.

## 한국어

앱 이름(30자 이내)

```
후미냥: 한 줄 감정일기
```

간단한 앱 설명(80자 이내)

```
하루 30자, 한 줄만 적으면 고양이 후미가 5cm 길어지는 감정일기
```

자세한 앱 설명(4,000자 이내)

```
일기를 썼더니 고양이가 길어졌어요.
하루 30자, 한 줄이면 충분해요.
오늘 쓰면 후미가 5cm 길어져요.

■ 일기가 늘 작심삼일이었다면
기분 우표를 한 장 고르고 한 줄만 적으세요. 쓸 말이 없으면 우표만 붙여도 돼요.
며칠 쉬어도 괜찮아요. 후미는 줄어들지 않아요.

■ 어디까지 길어질까요?
처음엔 연필만 하다가 바게트를 지나, 언젠가는 고래만큼 길어져요.
후미의 긴 허리에는 그동안 붙인 우표가 그대로 남아요.

■ 한 달 내 기분이 한눈에
붙인 우표가 모여 달력이 돼요. 날짜를 누르면 그날 쓴 한 줄과 후미가 남긴 쪽지를 다시 볼 수 있어요.

■ 친구들도 놀러 와요
7일째 되는 날, 강아지 소바가 와서 후미 등에서 낮잠을 자요. 포테와 유즈도 차례로 찾아와요.
기다리는 동안 후미를 쓰다듬고, 밤에는 불을 꺼 재워 주세요.

■ 홈 화면에 누운 후미
긴 후미 위젯을 두면 앱을 열지 않아도 후미가 보여요. 이 위젯은 누구나 쓸 수 있어요.

■ 가입 없이 바로 시작해요
결제하지 않아도 일기는 계속 쓸 수 있고 광고도 없어요. 일기는 기기에 저장돼요. 로그인하면 다른 기기에서도 이어져요.

■ 더 놀고 싶다면, 후미네 단골
- 친구들이 날마다 번갈아 놀러 와요
- 마당에 해가 뜨고 노을이 져요
- 방울 모자와 목도리를 씌우고, 마당에 눈을 내려요
- 이모티콘 20컷을 친구에게 보내요
- 마당, 편지, 감정 달력 위젯과 앱 아이콘, 계절 선물을 받아요

■ 이용권 안내
- 연간(7일 무료 체험), 월간, 평생(한 번 결제). 가격은 결제 전에 앱에서 보여 드려요
- 연간과 월간은 자동으로 갱신돼요. 갱신일 전에 해지하지 않으면 다음 기간이 결제돼요
- 해지와 관리는 Google Play 앱의 정기 결제에서 할 수 있어요

이용약관 https://fumineko.com/ko/terms
개인정보처리방침 https://fumineko.com/ko/privacy
문의 contact@fumineko.com
```

## 영어

앱 이름(30자 이내)

```
Fumineko: One-Line Mood Diary
```

간단한 앱 설명(80자 이내)

```
Write one line a day and watch Fumi the cat grow 5 cm longer
```

자세한 앱 설명(4,000자 이내)

```
I wrote a diary. My cat got longer.
One line a day is all it takes.
Write today, and Fumi grows 5 cm.

■ If you always quit diaries by day three
Pick a mood stamp and write one line. Nothing to say? Just the stamp is fine.
Take a few days off if you like. Fumi never gets shorter.

■ How long can a cat get?
First a pencil, then a baguette, and one day a whale.
Every stamp you use stays on Fumi's long body.

■ Your whole month at a glance
Your stamps gather into a calendar. Tap a day to see the line you wrote and the note Fumi left you.

■ Friends come over, too
On day 7, Soba the puppy arrives and naps on Fumi's back. Pote and Yuzu visit later on.
While you wait, pet Fumi, and turn off the light at bedtime.

■ Fumi on your Home Screen
Add the long Fumi widget and see Fumi without opening the app. This widget is for everyone.

■ Start right away, no sign-up
You can keep writing without paying, and there are no ads. Your diary is stored on your device. Sign in to continue on your other devices.

■ Want to play more? Become a member
- Friends take turns visiting every day
- The sun rises and sets over the yard
- Dress Fumi in a pom-pom hat and scarf, and let it snow in the yard
- Send 20 Fumi stickers to your friends
- Get yard, letter and mood calendar widgets, app icons and seasonal gifts

■ Plans
- Yearly (with a 7-day free trial), monthly, and lifetime (one payment). Prices are shown in the app before you buy
- Yearly and monthly plans renew automatically unless you cancel before the renewal date
- Manage or cancel under Subscriptions in the Google Play app

Terms https://fumineko.com/en/terms
Privacy https://fumineko.com/en/privacy
Contact contact@fumineko.com
```

## 일본어

앱 이름(30자 이내)

```
ふみねこ: ひとこと感情日記
```

간단한 앱 설명(80자 이내)

```
1日ひとこと書くと、猫のふみが5cmのびる感情日記
```

자세한 앱 설명(4,000자 이내)

```
日記を書いたら、猫がのびました。
1日30文字、ひとことで十分です。
今日書くと、ふみが5cmのびます。

■ 日記がいつも三日坊主だったら
気分の切手を1枚選んで、ひとことだけ書いてください。書くことがなければ、切手だけでも大丈夫です。
何日か休んでも平気です。ふみは短くなりません。

■ どこまでのびるでしょう
はじめはえんぴつ、次はバゲット、いつかはクジラの長さまで。
ふみの長い胴には、これまで貼った切手がそのまま残ります。

■ ひと月の気分がひと目で
貼った切手が集まって、カレンダーになります。日付を押すと、その日のひとことと、ふみが残したメモをまた読めます。

■ 友だちも遊びに来ます
7日目に、子犬の「そば」が来て、ふみの背中でお昼寝します。「ぽて」と「ゆず」も順番にやって来ます。
待っているあいだは、ふみをなでて、夜は明かりを消して寝かせてあげてください。

■ ホーム画面にごろんとふみ
長いふみのウィジェットを置くと、アプリを開かなくてもふみに会えます。このウィジェットはだれでも使えます。

■ 登録なしですぐに始められます
お支払いなしで日記をずっと書けて、広告もありません。日記は端末に保存されます。ログインすると、ほかの端末でも続きが書けます。

■ もっと遊びたいなら、常連さん
- 友だちが毎日かわるがわる遊びに来ます
- 庭に朝日がのぼり、夕焼けになります
- ぼんぼり帽子やマフラーを着せて、庭に雪を降らせます
- ふみのスタンプ20枚を友だちに送れます
- 庭、手紙、気分カレンダーのウィジェット、アプリアイコン、季節の贈りものがもらえます

■ プランについて
- 年間(7日間の無料体験つき)、月間、ずっと(1回払い)。価格は購入前にアプリで表示します
- 年間と月間は自動で更新されます。更新日の前に解約しないと、次の期間の料金がかかります
- 解約と管理は、Google Playアプリの定期購入からできます

利用規約 https://fumineko.com/ja/terms
プライバシーポリシー https://fumineko.com/ja/privacy
お問い合わせ contact@fumineko.com
```

## 공통 칸

| 칸 | 값 |
| --- | --- |
| 앱 또는 게임, 유료 또는 무료 | 앱, 무료(무료로 낸 앱은 나중에 유료로 바꾸지 못한다. 단골은 인앱 상품이다) |
| 패키지 이름 | `com.fumineko.app`. 첫 업로드 뒤 바꾸지 못한다 |
| 카테고리 | 라이프스타일 |
| 이메일 | `contact@fumineko.com` |
| 웹사이트 | `https://fumineko.com` |
| 전화번호 | 비워 둔다(선택 칸이다). 개발자 계정의 전화번호는 따로 공개된다 |
| 개인정보처리방침 URL | `https://fumineko.com/en/privacy` |
| 계정 삭제 URL | `https://fumineko.com/en/account/delete` |

## 사업자 정보

인앱 상품이 있는 한국 개발자는 개발자 계정의 "대한민국 개발자용 추가 요구사항" 세 칸을 채워야 한다. 비우면 저장도 심사 제출도 되지 않는다. 입력은 **직접** 한다.

| 칸 | 값 |
| --- | --- |
| 사업자 등록 번호 | 싱크런 랩스의 번호 |
| 전자상거래 라이선스 번호(통신판매업 신고번호) | `간이과세자 신고 면제` |
| 대행사(신고를 받은 시·군·구청) | `해당 없음` |

Google 안내에는 신고 면제인 사업자가 어떻게 적는지 나와 있지 않다. 이 칸 때문에 거절되면 같은 내용으로 다시 내지 않고, 통신판매업을 신고해 번호를 받은 뒤 낸다. 번호가 생기면 두 칸과 `packages/legal/src/operator.ts`를 함께 고친다.

## 출시 노트

```
<en-US>
This is the first version of Fumineko for Android.
</en-US>
<ja-JP>
ふみねこのAndroid版、最初のバージョンです。
</ja-JP>
<ko-KR>
후미냥 안드로이드 첫 버전입니다.
</ko-KR>
```

## 이미지

원본은 Figma "App Store 스크린샷 6.9인치" 페이지다. 언어별 묶음 여덟 장을 그대로 쓰고, 넷째 장(위젯)과 대표 그래픽만 같은 페이지의 "Google Play용" 묶음에서 가져온다. 넷째 장은 보조 글에서 "무료"를 뺀 것이다.

| 이미지 | 규격 | 원본 |
| --- | --- | --- |
| 앱 아이콘 | 512×512 PNG(32비트), 1MB 이하. 모서리를 깎지 않은 정사각 | `apps/mobile/ios/App/App/Assets.xcassets/AppIcon.appiconset`을 줄인다 |
| 대표 그래픽 | 1024×500 JPG 또는 투명 없는 PNG. 필수 | "Google Play용" 묶음, 언어마다 하나 |
| 휴대폰 스크린샷 | 2~8장, 변마다 320~3,840px, 긴 변이 짧은 변의 2.3배 이하, 장마다 8MB 이하 | 1320×2868(2.17배) 여덟 장, 언어마다 |

스토어 등록정보의 AI 선언은 "애셋 라벨 지정 안함"으로 둔다.

## 앱 콘텐츠 답

저장하는 순서가 있다. 타겟층은 앱 액세스를 저장해야 열리고, 데이터 보안은 타겟층을 저장해야 끝까지 저장된다. 앱 액세스에는 프로모션 코드가 필요하고 코드는 상품이 활성이어야 만들 수 있으므로, 상품부터 만든다. 저장한 답은 "게시 개요"에 모였다가 제출할 때 한꺼번에 심사로 간다.

| 항목 | 답 |
| --- | --- |
| 광고 | 없음 |
| 광고 ID | 쓰지 않음 |
| 앱 액세스 | 특별한 액세스 권한 없이 쓸 수 있지만 일부가 구독 뒤에 있다. 아래 "심사 메모"를 안내로 넣고 "전체 액세스 권한 제공"을 체크한다 |
| 타겟층 | 16~17세, 18세 이상. 계정은 만 14세부터 만들 수 있고, 13세 미만을 고르면 가족 정책이 걸린다. "어린이의 관심을 끌 수 있는가"를 물으면 어린이를 위해 만든 앱이 아니라고 답한다 |
| 건강 앱 | 건강 기능 없음. 기분을 우표로 남기는 일기이고 진단, 치료, 스트레스 관리 안내가 없다. 쉬어 가기(FR-TIMER)를 만들면 다시 답한다 |
| 뉴스, 정부, 금융 기능 | 모두 없음 |
| 판매자 상태(유럽) | 판매자다. 약관 주소는 `https://fumineko.com/en/terms` |
| 민감한 권한 | 신고할 것이 없다. 알림 권한은 사용자가 켤 때 묻고, 정확한 알람 권한은 매니페스트에서 뺐다 |

콘텐츠 등급(IARC) 설문은 게임이 아닌 앱으로 답한다. 폭력, 성적 내용, 욕설, 약물, 도박, 공포는 모두 없음이다. 사용자끼리 대화하거나 글을 나누는 기능이 없고 위치를 다른 사람에게 보이지 않는다. 디지털 상품 구매는 "있음"이다(무작위 상품은 없다).

## 데이터 보안 답

| 물음 | 답 |
| --- | --- |
| 사용자 데이터를 수집하거나 공유하는가 | 수집한다 |
| 전송할 때 모두 암호화하는가 | 예 |
| 계정을 만드는 방법 | OAuth(Google 로그인) |
| 데이터 삭제를 요청할 수 있는가 | 예. 계정 삭제 URL은 위 "공통 칸" |

모든 항목의 "공유"는 아니요다. 받는 곳은 운영자를 대신해 처리하는 업체(처리방침 5장)뿐이다. "임시 처리"도 모두 아니요다. 아래는 처리방침 2장의 항목이고 App Store 개인정보 라벨과 같은 범위다. 문의 메일은 앱이 보내는 것이 아니라 넣지 않는다.

| Google 항목 | 무엇 | 목적 | 필수 여부 |
| --- | --- | --- | --- |
| 개인 정보: 이름, 이메일 주소 | Google 로그인이 주는 값 | 앱 기능, 계정 관리 | 선택(로그인하지 않으면 보내지 않는다) |
| 개인 정보: 사용자 ID | 계정 식별자, 분석에는 바꾼 값 | 앱 기능, 분석, 계정 관리 | 선택 |
| 개인 정보: 기타 정보 | Google 프로필 사진 주소, 동의 기록 | 앱 기능, 계정 관리 | 선택 |
| 금융 정보: 구매 내역 | 로그인한 사람의 단골 구매 | 앱 기능 | 선택 |
| 앱 활동: 기타 사용자 제작 콘텐츠 | 로그인한 사람이 동기화한 기분 우표, 한 줄, 설정 | 앱 기능 | 선택 |
| 앱 활동: 앱 상호작용 | 이용 기록 | 분석 | 선택(설정에서 끈다) |
| 위치: 대략적인 위치 | IP로 추정한 국가. IP는 저장하지 않는다 | 분석 | 선택 |
| 앱 정보 및 성능: 비정상 종료 로그, 진단 | 오류 정보 | 앱 기능 | 필수(끄는 설정이 없다) |
| 앱 정보 및 성능: 기타 앱 성능 데이터 | 화면이 뜨고 반응하는 속도 | 분석 | 선택 |
| 기기 또는 기타 ID | 익명 기기 식별자 | 분석 | 선택 |

건강 정보는 고르지 않는다. 기분 우표는 일기의 일부라 "기타 사용자 제작 콘텐츠"에 넣는다.

## 심사 메모

앱 액세스의 안내에 이름 `Membership (no account needed)`로 넣는다. 안내 칸은 500자까지다. 심사자는 결제하거나 무료 체험을 쓰지 않으므로 평생 상품의 프로모션 코드 세 개를 `<CODES>` 자리에 넣는다. 코드는 저장소에 적지 않는다.

```
No account is needed: open the app, pick a mood stamp and send it. Google sign-in is optional (sync only) and any Google account works. Membership adds outfits, stickers, widgets and app icons. To see it without paying, redeem a lifetime code in the Google Play app (profile icon > Payments & subscriptions > Redeem code), then reopen the app. Codes: <CODES>
```

코드는 Console의 프로모션 코드에서 평생 상품으로 만든다. 지금 쓰는 묶음은 `Play review 1.0`(10개, 2027-12-10까지)이고, 코드 값은 "코드 다운로드" 파일로만 볼 수 있다. 기한이 지나면 새로 만들어 안내를 바꾼다.

## 출시 순서

앞 단계가 끝나야 다음을 할 수 있다. **직접**은 사용자가 손으로 하는 일, **확인**은 에이전트가 내용을 알리고 사용자의 확인을 받은 뒤 하는 일이다.

1. [ ] **직접** 업로드 키를 만들고(끝남) 다른 곳에 하나 더 보관한다. 자리와 이름은 `apps/mobile/AGENTS.md` "Android"
2. [x] 업로드 키의 SHA-1로 Google 로그인 클라이언트를 만든다
3. [x] **확인** 운영 DB에 `android_version_policy`, `dangol_purchases_store` 마이그레이션을 적용하고 함수 둘을 배포한다
4. [x] Google Cloud의 서비스 계정 둘과 Pub/Sub를 만든다. **직접** 키를 비밀 설정에 넣는다
5. [x] main 커밋에서 `build:web`과 `sync`를 돌린 뒤(`apps/mobile/AGENTS.md` "명령"과 "Android") 서명한 묶음 파일을 만든다. 첫 업로드는 `clean`부터 빌드하고, 함께 만든 APK에서 `aapt2 dump resources`로 `drawable/ic_stat_fumi`의 번호가 `app/stable-ids.txt`와 같은지 본다(`aapt2`는 AAB를 읽지 못한다)
   ```bash
   ./gradlew clean bundleRelease assembleRelease -PversionCode=$(git rev-list --count --first-parent HEAD)
   ```
6. [x] **확인** Console에 앱을 만들고 위 문구, 이미지, 답을 넣는다. 개발자 프로그램 정책과 미국 수출법 동의는 **직접** 한다
7. [x] **확인** 묶음 파일을 내부 테스트 트랙에 올린다(버전 이름, 빌드 번호, 커밋을 알린다)
8. [x] Console의 앱 무결성 화면에 나오는 앱 서명 키마다 그 SHA-1로 Google 로그인 클라이언트를 만든다. 키가 셋이다(`accounts-and-secrets.md` "앱 로그인(Android)")
9. [x] **확인** 상품 셋과 나라별 가격을 `DANGOL_PRICES`대로 등록하고 체험 혜택, `play-billing` 초대, 실시간 개발자 알림까지 마친다(`accounts-and-secrets.md` "단골 결제(Android)"의 Play Console 목록)
10. [x] **확인** 평생 상품의 프로모션 코드를 만들어 앱 액세스 안내의 `<CODES>`를 채운다. 상품이 활성이어야 만들 수 있다
11. [x] 라이선스 테스터 계정으로 내부 테스트 앱을 받아 아래 "제출 전 확인"을 본다. 새로 올린 묶음 파일이 내려오기까지 길면 1시간쯤 걸리니 설치된 빌드 번호부터 본다
12. [x] **확인** 프로덕션에 제출한다. 제출한 빌드: 1.0 (332), `9ba7c640`
13. [ ] 심사 결과를 받는다

## 제출 전 확인

내부 테스트 트랙에서 받은 앱으로 본다. 실제 휴대폰이 없으면 Google Play가 든 에뮬레이터로 하고, 못 본 것을 이슈에 적는다. 아래 체크는 1.0을 에뮬레이터(Google Play 이미지)에서 본 결과다.

- [x] 처음 켜고 Google로 로그인하면 계정의 기록이 돌아온다
- [x] 연간(체험) 시험 구매, 서버 기록, 갱신 알림, 끝난 뒤 잠김
- [x] 코어 2개(`emulator -cores 2`)에서 앱을 껐다 켜도 단골이 열려 있다. Play에 연결하는 방식을 바꾸면 다시 본다. 코어가 넉넉한 기기에서는 드러나지 않는 막힘이 있다
- [ ] 봉투를 보내고 완전히 닫았다 열어도 기록이 남아 있다
- [ ] 로그아웃, 회원탈퇴
- [ ] 월간, 평생 구매와 해지, 구매 복원, 다른 기기에서 같은 계정의 단골
- [ ] 심사 메모의 프로모션 코드로 평생 단골이 열린다
- [ ] 결제 창이 떠 있는 동안과 돌아온 뒤 앱 아이콘 바꾸기가 쓰던 화면을 닫지 않는다
- [ ] 소식 알림 허용 창과 알림
- [ ] 위젯 넷이 그날 자료를 보여 주고 단골이 끝나면 잠긴다
- [ ] 실제 휴대폰에서 위 항목
- [ ] Console의 출시 전 보고서에 비정상 종료가 없다
