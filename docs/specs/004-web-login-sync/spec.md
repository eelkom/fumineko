# 004. 웹 로그인과 기록 동기화

- FR: FR-BACKUP-01, FR-BACKUP-02, FR-PLAT-03
- 이슈: #111
- 결정: ADR 0005(어댑터와 계약), ADR 0010(수단, 권유, 동의, 삭제), ADR 0011(서울, 프로젝트 하나)

## 배경

웹 기록은 그 브라우저의 IndexedDB에만 있어 사이트 데이터를 지우거나 기기를 바꾸면 사라진다. 공개 때부터 선택형 Google 로그인과 동기화를 넣어 기록이 남는다는 믿음을 준다. 로그인하지 않아도 지금처럼 모두 쓴다. 서버는 두지 않고 Supabase(Auth, Postgres, RLS)를 어댑터 뒤에 둔다. 나중에 `apps/server`가 같은 Postgres와 사용자 id를 이어받는다.

## 수용 기준

이슈 #111의 AC-1~AC-11을 그대로 쓴다. 테스트 이름에 AC 번호를 넣는다.

## 범위 밖

이메일·Apple·LINE·카카오 로그인, 모바일 앱 로그인, 실시간 동기화, 친구 기능, 결제, 기기 안 본문 암호화, 계정 연결(수단마다 계정은 따로).

## 화면과 상태

```mermaid
stateDiagram-v2
  [*] --> 손님
  손님 --> 로그인중: 로그인(외부 브라우저)
  손님 --> 브라우저안내: 로그인(인앱 브라우저)
  로그인중 --> 동의: 첫 로그인
  로그인중 --> 동기화: 동의한 적 있음
  동의 --> 동기화: 동의
  동의 --> 손님: 거절(로그아웃)
  동기화 --> 동기화: 기록 바뀜, 온라인 됨, 탭 보임
  동기화 --> 손님: 로그아웃(기기 기록 남김)
  동기화 --> 삭제확인: 계정 삭제
  삭제확인 --> 손님: 서버 삭제 뒤 기기 기록을 남길지 고름
```

- **권유(AC-1)**: 첫 기록을 저장한 직후 오늘 화면 쪽지 아래 한 줄 "기록을 지키려면 로그인하세요"와 닫기. 기록 본문이 어디에 저장되는지 한 줄로 밝힌다. 닫으면 `LOGIN_PROMPT_INTERVAL_DAYS`(7일, domain 상수) 동안 안 보이고, 최대 `LOGIN_PROMPT_MAX`(3번). 기록 지키기 안내는 하루에 하나라, 첫 기록 날은 로그인 권유가 홈 화면 안내보다 먼저 오고 홈 화면 안내는 로그인하지 않은 사람에게 다음 기록 날에 온다.
- **마이페이지 "기록 지키기"**: 손님이면 로그인 버튼과 "이 브라우저에만 저장돼요", 로그인했으면 계정 표시(이메일 일부 가림), 마지막 동기화 시각, 로그아웃, 계정 삭제.
- **인앱 브라우저(AC-2)**: 로그인을 누르면 Google로 보내지 않고, 이미 있는 "방법 보기: 앱 안 브라우저" 시트를 연다. LINE은 `openExternalBrowser=1`, Android는 `intent://` Chrome 링크.
- **동의(AC-4)**: 처음 로그인하면 한 장 시트 "이 기기의 기록을 계정에 올려 다른 기기에서도 이어 봐요"와 동의, 취소. 동의 시각은 계정 쪽 프로필에 남겨 다른 기기에서 다시 묻지 않는다.

## 데이터 변경

- **계약(`packages/contracts`, zod, Supabase 타입 없음)**: `SyncRecord = { kind: "entry" | "segment" | "timer" | "profile", id, body, updatedAt, deletedAt?, enc: "none" }`, `PushRequest`, `PullResponse { records, cursor }`. `body`는 domain 스키마로 검사한다. `enc`는 본문 암호화 방식 칸이고 지금은 `"none"`(AC-11).
- **서버(`infra/supabase/migrations/`, 표준 Postgres)**
  - 표 `sync_records(user_id uuid default auth.uid(), kind, id, body jsonb, updated_at, deleted_at, enc, seq bigint)`. 기본 키 `(user_id, kind, id)`. `seq`는 시퀀스로 삽입과 수정 때 매기는 커서(AC-9). 같은 사용자의 올리기는 잠금으로 줄을 세워 커서 순서와 커밋 순서가 같다.
  - RLS: `user_id = auth.uid()`인 행만 읽는다. 쓰기 권한은 주지 않고 `push_records`로만 쓴다.
  - 함수 `push_records(jsonb)`(security definer, `auth.uid()`의 행만): 받은 레코드마다 `updated_at`이 늦은 쪽, 같으면 지운 쪽, 그것도 같으면 이미 있는 쪽을 둔다(AC-5). 반영한 수를 돌려주고, 이 값은 커서가 아니다.
  - 함수 `delete_my_account()`(security definer): `auth.uid()`의 행과 `auth.users` 행만 지운다(AC-7).
- **기기**: IndexedDB에 `sync` store(커서, 마지막으로 올린 시각, 동의한 계정 id). DB 버전 9. 프로필에 `loginPromptDismissedAt`, `loginPromptCount`(권유 간격). 예시 데이터는 올리지 않는다.
- **동기화 흐름**: 올리기는 마지막으로 올린 시각 이후에 바뀐 레코드, 받기는 커서 이후 레코드. 받은 것은 이미 있는 `mergeRecords` 규칙으로 기기에 합친다. 기록이 바뀔 때, 온라인이 될 때, 탭이 다시 보일 때 돈다. 실패하면 기기에 남고 다음에 다시 보낸다(AC-6).

## 이벤트

`login_prompt_shown`, `login_prompt_dismissed`, `login_started`, `login_completed`, `sync_consented`, `sync_failed`(오류 종류만), `account_deleted`. 본문, 이메일, 사용자 id는 보내지 않는다.

## 엣지 케이스

- 다른 계정으로 로그인: 기기에 다른 계정의 기록이 있으면 섞지 않고, 로그아웃 때 기기 기록을 남길지 고른다.
- 두 기기에서 같은 레코드를 고침: `updatedAt`이 늦은 쪽, 같으면 지운 쪽(서버와 기기가 같은 규칙).
- 오프라인, 탭 닫힘: 기기에 먼저 저장하므로 잃지 않는다. 다음에 열 때 올린다.
- 고정 시계 동률: 시각도 지운 상태도 같으면 서버에 이미 있는 쪽을 두고, 기기는 받기 때 서버 값을 따른다. 서버는 `mergeRecords`의 직렬화 비교를 하지 않는다.
- 무료 플랜이 멈춤: 동기화 실패로 다루고 기기 기록은 그대로다.

## 정한 것

- 첫 기록 직후 로그인 권유를 먼저 보인다. 기록을 잃을 위험을 가장 잘 알릴 때이기 때문이다(사용자, 2026-11-27). 홈 화면 안내는 다음 기록 날로 미룬다.
- 권유는 닫으면 7일 동안 안 보이고, 최대 3번이다.

## 작업 (PR 넷)

- [ ] PR 1 계약과 서버: `packages/contracts` 동기화 스키마, `infra/supabase` 마이그레이션(표, RLS, 두 함수). 마이그레이션은 사용자가 Supabase에 적용(또는 CLI 연결 뒤 적용)
- [ ] PR 2 어댑터: `apps/web/src/platform/supabase/`의 `AuthService`(PKCE Google, 세션, 로그아웃, 삭제)와 `SyncRepository`(올리기, 받기), 기기 `sync` store(DB 9), 스토어의 동기화 흐름. 받은 행의 머리 칸은 본문에서 다시 만든다(서버 시각 표기가 계약과 다르다). 올리기 전에 계약 스키마로 걸러 잘못된 레코드 하나가 묶음을 막지 않게 한다. 가짜 저장소로 AC-4~AC-6 테스트
- [ ] PR 3 화면: domain 상수(권유 간격·횟수), 마이페이지 기록 지키기, 동의 시트, 권유 한 줄, 인앱 브라우저 안내, 삭제 확인, 문구 ko·en·ja, 분석 이벤트
- [ ] PR 4 확인: 공개 주소에서 실제 Google 로그인과 두 브라우저 동기화를 손으로 확인하고, Google 동의 화면을 프로덕션으로 게시(사용자)
