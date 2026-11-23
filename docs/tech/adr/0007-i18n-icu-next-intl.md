# 0007. 문구는 ICU 메시지 JSON 하나로 두고, 웹은 next-intl, 모바일은 같은 코어(use-intl)로 읽는다

- 상태: Accepted (2026-11-24)
- 관련: [ADR 0004](0004-web-app-nextjs-first.md), [ADR 0006](0006-web-app-state-and-parity.md)(남은 질문 "i18n 라이브러리"를 이 결정이 닫음), `docs/specs/001-web-app/spec.md`

## 맥락

- 화면 문구는 ko·en·ja이고 `packages/i18n` 하나가 출처다(ADR 0001). 웹과 모바일, 나중의 iOS 위젯이 같은 문구를 읽는다.
- 복수형과 자리표시자("{count}일 연속")가 언어마다 다르다. 일본어·한국어는 복수형이 없고 영어는 있다.
- 웹은 Next.js App Router라 서버 컴포넌트와 정적 생성에서 문구를 읽어야 한다. 공개 페이지는 언어별 경로로 색인된다(ADR 0003).

## 고려한 선택지

1. **next-intl(웹) + use-intl(모바일)**: ICU 메시지 형식. App Router의 서버 컴포넌트·정적 생성·언어 경로를 기본으로 지원한다. 코어 `use-intl`은 Next.js 없이 React Native에서도 쓴다.
2. **i18next + react-i18next**: 생태계가 가장 크다. 기본 형식이 ICU가 아니라 플러그인이 필요하고, App Router 서버 컴포넌트 연결은 직접 만든다.
3. **FormatJS(react-intl)**: ICU 표준 구현. App Router 언어 경로·정적 생성 연결은 직접 만든다.

## 결정

선택지 1. 문구는 `packages/i18n/messages/<언어>.json`에 ICU 메시지로 둔다. 한국어 파일이 키의 기준이고, 다른 언어는 같은 키와 같은 자리표시자를 가진다(테스트로 강제). 웹은 모든 언어를 하위 경로(`/ko`, `/en`, `/ja`)에 두고 접속 언어로 강제 이동하지 않는다. 모바일은 같은 JSON을 `use-intl`로 읽는다.

## 결과

- 좋음: 문구 파일이 하나의 표준 형식이라 웹·앱·생성 파일(위젯 문자열)이 같은 원본을 쓴다. 서버 컴포넌트에서 문구를 읽어 공개 페이지가 HTML에 본문을 담는다.
- 나쁨: next-intl의 라우팅 관례(프록시, `[lang]` 레이아웃)에 묶인다. 바꾸려면 라우팅 층을 다시 짠다.
- 재검토 시점: 모바일에서 `use-intl`이 Hermes 환경에서 문제를 일으키면, 또는 번역 관리 도구를 들일 때.
