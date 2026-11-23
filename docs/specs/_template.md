# NNN. 기능 이름

- FR: FR-XXX-NN
- 이슈: #N

<!-- 1~2쪽을 넘기지 않는다. 길어지면 기능을 쪼갠다. -->

## 배경

한 문단. 왜 이 기능이 필요한가.

## 수용 기준

번호를 붙이고 한 줄에 하나. 규칙은 EARS, 화면 흐름은 Given/When/Then. 테스트 이름에 AC 번호를 넣는다.

- AC-1: WHEN … THE 앱 SHALL …
- AC-2: Given … When … Then …

## 범위 밖

- 

## 화면과 상태

화면 목록과 상태 전이. 상태가 셋 이상이면 Mermaid `stateDiagram-v2`로 그린다.

## 데이터 변경

`packages/domain` 타입의 추가·변경. 스키마가 바뀌면 마이그레이션과 백업 버전.

## 이벤트

`packages/analytics`에 추가할 이벤트와 속성.

## 엣지 케이스

- 자정·시간대 변경
- 오프라인
- 앱 강제 종료

## 열린 질문

- 

## 작업

- [ ] 
