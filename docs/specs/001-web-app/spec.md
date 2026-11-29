# 001. 웹 앱

- FR: FR-ENTRY-01~04, FR-DOG-01~03, FR-GROWTH-01~02, FR-REWARD-01~02, FR-STREAK-01~02, FR-TIMER-01~04, FR-NOTE-01~03, FR-ONBOARD-01~02, FR-SHARE-01, FR-PLAT-03, FR-BACKUP-01~02
- NFR: NFR-DATA-01~03, NFR-TIME-01, NFR-PERF-03, NFR-A11Y-01, NFR-I18N-01, NFR-PRIVACY-01
- 이슈: #30
- 결정: ADR 0004, 0005, 0006, 0007

## 배경

`apps/prototype`(HTML 한 장)에서 다듬은 디자인과 동작을 `apps/web`(Next.js)으로 옮긴다. 모바일이 함께 쓸 공용 패키지를 이 과정에서 세운다. 동작의 정답은 프로토타입이 아니라 `requirements.md`와 `packages/domain`이다. 프로토타입과 다르면 문서를 먼저 고친다.

## 수용 기준

- AC-1: WHEN 같은 상태와 같은 입력을 주면 THE `packages/domain` 함수 SHALL 프로토타입 DOMAIN과 같은 결과(마디 수, 길이, 스트릭, 마일스톤, 주간 리포트, 무늬)를 낸다
- AC-2: WHEN 레코드를 만들거나 고치면 THE 도메인 SHALL UUID, `createdAt`, `updatedAt`을 채우고, 지울 때는 `deletedAt`을 남긴다
- AC-3: Given 기분을 골랐을 때 When 허리 늘리기를 누르면 Then 마디가 하나 늘고 새로고침해도 남는다
- AC-4: Given 두 탭이 열려 있을 때 When 한쪽에서 기록하면 Then 다른 탭에도 보이고 어느 쪽 기록도 사라지지 않는다
- AC-5: WHEN 자정이 지나거나 탭이 다시 보이면 THE 웹 앱 SHALL 오늘 날짜를 다시 계산한다
- AC-6: Given 집중 타이머가 돌 때 When 탭이 백그라운드였다가 돌아오면 Then 남은 시간은 실제 지난 시간으로 계산된다
- AC-7: Given 같은 마디 상태 When 캐릭터를 그리면 Then 마디 배치와 동작 좌표는 `packages/pet-geometry` 결과와 같다
- AC-8: Given 동작 줄이기 설정 When 화면을 보면 Then 걷기와 반복 동작이 멈추고 놀이 버튼은 멈춘 자세 한 장만 보인다
- AC-9: WHEN 검색 크롤러가 오면 THE 웹 앱 첫 화면(`/[lang]/app`) SHALL 색인되고 그 아래 웹 앱 경로 SHALL `noindex` 헤더를 낸다. 언어 주소(`/[lang]`)는 웹 앱 첫 화면으로 임시 이동한다(ADR 0013)
- AC-10: Given 로그인하지 않은 사용자 When FR-BACKUP-02의 시점이 오면 Then 로그인 안내가 닫을 수 있게 보이고, 닫은 뒤에는 정한 간격 안에 다시 보이지 않는다
- AC-11: 키보드와 화면 읽기 프로그램으로 기록, 타이머, 마이페이지 놀이를 끝까지 할 수 있다(axe 위반 0)

## 범위 밖

- 모바일 앱, 결제, 위젯·잠금화면·가드·걸음·수면
- 시각 회귀 테스트(화면 안정 뒤), 오프라인 서비스 워커

## 화면과 상태

화면: 별도 랜딩이나 체험 페이지 없이 웹 앱 첫 화면이 처음 온 사람의 첫 화면이다(ADR 0013). 웹 앱의 오늘·집중·리포트·마이페이지, 온보딩. 상태를 어디에 두는지는 ADR 0006의 표를 따른다. 웹 앱은 저장소를 읽는 동안 스켈레톤, 읽은 뒤 첫 방문이면 온보딩, 아니면 오늘 화면이다.

## 데이터 변경

`packages/domain` 스키마가 정본이고, 의도는 `docs/tech/data-model.md`(domain PR에서 만든다)에 적는다. 모든 레코드는 동기화를 대비해 UUID, `createdAt`, `updatedAt`, `deletedAt`(선택)을 가진다. 충돌은 `updatedAt`이 늦은 쪽이 이기고, 기록·마디는 추가 위주라 같은 id만 비교한다. 게스트 기록을 계정에 합칠 때는 두 쪽 레코드를 id로 합치고, 같은 날 기록이 둘이면 둘 다 남긴다(하루 제한은 새 기록에만 적용).

## 이벤트

활성화 퍼널을 `packages/analytics`에 둔다: 첫 방문, 온보딩 완료, 첫 기록, 3일째 기록, 첫 마일스톤, 로그인 안내 노출·닫기·로그인, 앱 설치 안내 노출·이동. 기록 본문과 캐릭터 이름은 보내지 않는다.

## 엣지 케이스

- 자정·시간대 변경, 탭을 오래 열어 둔 채 날짜가 바뀜
- 저장소 영구화 거부, 사이트 데이터 삭제, 시크릿 창
- 마디 수백 개의 긴 허리, 여러 탭 동시 기록

## 열린 질문

- 로그인 안내의 정확한 횟수와 간격(분석 데이터로 조정)

## 작업

각 PR은 `Refs #30`으로 걸고 마지막 PR에서 이슈를 닫는다.

- [x] 이 스펙, ADR 0006, FR-BACKUP-02, NFR-DATA-03·PERF-03
- [x] `packages/domain`(동기화 대비 모델, 저장소 인터페이스), Turborepo, 공용 설정, `data-model.md`
- [x] `apps/web` 뼈대: 토큰, i18n, 린트, 에러 화면, 오류 보고 입구(PostHog·Sentry는 웹 앱 공개 때), PWA manifest, 에이전트 스킬, FF 플러그인(보류 이슈 #15 닫음)
- [x] `packages/pet-geometry`, 캐릭터 컴포넌트, Storybook
- [x] 오늘 화면(IndexedDB 저장소, 스토어, 기록)
- [ ] 집중 타이머: 보류(#42). 오늘의 기록을 먼저 다듬는다
- [ ] 리포트
- [ ] 마이페이지
- [ ] 온보딩, 쪽지, 회상, 친구 방문, 축하
- [x] 언어 주소를 웹 앱 첫 화면으로 보내고 첫 화면을 검색에 낸다(체험 페이지 대신, ADR 0013)
- [ ] Supabase 로그인·동기화와 로그인 안내
