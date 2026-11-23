---
name: 기능
about: 새 기능이나 기능 변경. 사용자 관점으로 쓴다.
title: "feat(도메인): "
labels: type:feature
---

## 기능 (사용자 관점)

<!-- 사용자가 무엇을 할 수 있게 되는가. 화면·API·클래스 같은 구현 방식은 적지 않는다. -->

## 관련 FR-ID

<!-- 기존 기능이면 그 ID(예: FR-TIMER-02). 새 기능이면 requirements.md에 새 ID를 주고 여기 적는다. -->

## 규칙 · 제약

<!-- 하루 상한, 시간대, 개인 정보, 처벌 없음 원칙 등 지켜야 할 규칙. -->

## 영향 범위

<!-- 라벨: area:mobile · area:web · area:server · area:packages. 한쪽 플랫폼만이면 platform:ios · platform:android -->

## 완료 정의

- [ ] `requirements.md`가 최종 동작과 일치한다(`[구현 필요]` 표시가 정확하다)
- [ ] 인터페이스가 바뀌었다면 `packages/contracts`와 구현이 일치한다
- [ ] 영향받는 앱 전부에서 typecheck·test가 통과하고, 플랫폼 기능은 iOS·Android 둘 다 확인했다
- [ ] 각 구현 커밋이 FR-ID와 이 이슈를 참조한다
