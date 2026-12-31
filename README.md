# Cycles

에이전트가 코드를 쓰는 팀을 위한 스펙 주도 개발 방법론의 명세다. 사람은 코드 줄 대신 시스템이 계속 지킬 동작을 리뷰하고, 그 동작이 지켜지는지는 테스트가 확인한다. 이름은 두 리뷰 사이클에서 왔다. 스펙 리뷰는 무엇을 보장할지 승인하고, 구현 리뷰는 그 보장을 지켰는지 검증한다.

지킬 동작 하나를 F(기능 계약)라고 부르고 YAML로 적는다. F의 예상 입출력마다 그것을 검증하는 테스트의 이름이 있다.

```yaml
- id: F-ORDER-002
  title: 취소된 주문은 다시 결제하지 않는다
  rfc: [21]
  description: 취소된 주문에 결제 요청이 오면 결제를 만들지 않는다.
  expectations:
    - input: 취소된 주문에 결제를 요청한다
      output: 결제를 만들지 않고 취소된 주문이라고 알린다
      case: test_cancelled_order_rejects_payment
      runner: unit
```

- `spec/features/*.yaml`에는 지금 코드가 지키는 계약만 있다. 여기 적힌 테스트는 모두 통과해야 한다.
- 승인됐지만 아직 구현되지 않은 계약은 `spec/pending.yaml`에 목표로 적는다. 목표의 테스트가 모두 통과하면 목표를 F 파일로 옮긴다.
- 스펙과 구현은 같은 변경 요청에서 바꾸지 않는다.
- 도구는 체크아웃 하나만 보고 F에 묶인 테스트를 돌린다. 변경 전후를 비교해야 하는 규칙은 리뷰가 지킨다.

## 문서

| 경로                                           | 내용                                                    |
| ---------------------------------------------- | ------------------------------------------------------- |
| [`docs/protocol.md`](docs/protocol.md)         | 규칙. 처음이면 여기부터 읽는다                          |
| [`docs/schema.md`](docs/schema.md)             | 파일 형식, F 해시, 검사 규칙, 판정 순서, 명령           |
| [`docs/variants.md`](docs/variants.md)         | 저장소 하나에 맞춰 줄인 구현이 프로토콜과 다르게 한 것  |
| [`docs/rfcs.md`](docs/rfcs.md)                 | 설계에서 정한 것과 그 이유. F의 `rfc` 필드가 가리킨다   |
| [`docs/prior-art.md`](docs/prior-art.md)       | 규칙마다의 선례와 반대 사례                             |
| [`docs/verification.md`](docs/verification.md) | 규칙의 조합을 TLA+ 모델로 확인한 방법과 결과            |
| [`spec/features/`](spec/features)              | CLI와 모델이 지켜야 하는 동작. F 26개이고 모두 적용됐다 |
| [`spec/test/model/`](spec/test/model)          | TLA+ 모델과 설정, 케이스 표                             |

## 구현하려면

이 저장소에는 명세만 있고 CLI의 코드와 테스트는 없다. `spec/features`는 TypeScript로 만든 참조 구현의 F를 그대로 옮긴 것이다. `runner`와 `case`, 그리고 `scope`의 `src`와 `scripts` 경로는 그 구현의 실행기, 테스트, 디렉터리를 가리킨다. 다른 언어로 만들 때는 `input`과 `output`을 따르고 이름은 새로 정한다.

1. `docs/schema.md`의 1~6장대로 파일을 읽는다. JSON Schema가 문서 안에 있다.
2. F 해시는 `docs/schema.md` 3장의 검증용 값을 재현해야 한다.
3. 7.2의 규칙을 7.4의 순서로 판정하고, 8장의 명령과 종료 코드를 따른다.
4. `spec/features`의 기대마다 테스트를 만든다. F-ENV-001은 Node로 만든 참조 구현에만 해당하고, F-MODEL-001~004는 CLI가 아니라 모델의 F다.

저장소 하나에서만 쓸 도구라면 [`docs/variants.md`](docs/variants.md)처럼 필요한 만큼 줄여도 된다.

이 명세는 RFC 25까지 반영했다.
