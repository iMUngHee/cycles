# Cycles

A specification of a spec-driven development methodology for teams whose code is written by agents. Instead of lines of code, people review the behavior that the system will keep, and tests check that it is kept. The name comes from the two review cycles: spec review approves what to guarantee, and implementation review verifies that the guarantee was kept.

New here? The [illustrated guide](https://imunghee.github.io/cycles/) walks through the method in drawings ([한국어](https://imunghee.github.io/cycles/ko/)).

One behavior to keep is called an F (feature contract) and is written in YAML. Every expected input and output of an F names the test that verifies it.

```yaml
- id: F-ORDER-002
  title: A cancelled order is not charged again
  rfc: [21]
  description: When a payment is requested for a cancelled order, no payment is created.
  expectations:
    - input: Request a payment for a cancelled order
      output: No payment is created, and the response says that the order is cancelled
      case: test_cancelled_order_rejects_payment
      runner: unit
```

- `spec/features/*.yaml` holds only the contracts that the code keeps now. Every test named there must pass.
- A contract that is approved but not yet implemented is written as a target in `spec/pending.yaml`. When all tests of the target pass, the target moves to the F file.
- Spec and implementation do not change in the same change request.
- The tool looks at a single checkout and runs the tests bound to the Fs. Rules that need a comparison of the state before and after a change are upheld by review.

## Documents

| Path                                           | Content                                                                                      |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [`docs/protocol.md`](docs/protocol.md)         | The rules. Start here if you are new                                                         |
| [`docs/schema.md`](docs/schema.md)             | File formats, the F hash, check rules, the order of judgement, commands                      |
| [`docs/variants.md`](docs/variants.md)         | What an implementation reduced to fit a single repository does differently from the protocol |
| [`docs/rfcs.md`](docs/rfcs.md)                 | What was decided in the design, and why. The `rfc` field of an F points here                 |
| [`docs/prior-art.md`](docs/prior-art.md)       | Precedents and opposite choices for each rule                                                |
| [`docs/verification.md`](docs/verification.md) | How the combination of the rules was checked with a TLA+ model, and the results              |
| [`spec/features/`](spec/features)              | The behavior that the CLI and the model must keep. 26 Fs, all applied                        |
| [`spec/test/model/`](spec/test/model)          | The TLA+ model with its configurations, and the table of cases                               |
| [`site/`](site)                                | The source of the illustrated guide                                                          |

## Implementing it

This repository holds the specification and its guide, without the code and tests of the CLI. `spec/features` is an English translation of the Fs of the reference implementation, which is written in TypeScript. The `runner` and `case` values and the `src` and `scripts` paths in `scope` refer to the runners, tests and directories of that implementation. When you build it in another language, follow `input` and `output` and choose your own names.

1. Read the files as described in sections 1 to 6 of `docs/schema.md`. The JSON Schemas are in the document.
2. The F hash must reproduce the test vectors in section 3 of `docs/schema.md`.
3. Judge the rules of 7.2 in the order of 7.4, and follow the commands and exit codes of section 8.
4. Write a test for every expectation in `spec/features`. F-ENV-001 applies only to the reference implementation, which runs on Node, and F-MODEL-001 to F-MODEL-004 are Fs of the model, not of the CLI.

For a tool that only one repository will use, you may reduce it to what you need, as in [`docs/variants.md`](docs/variants.md).

This specification covers everything up to RFC 25. It was written in Korean and translated into English. The Korean original is [the first commit](https://github.com/iMUngHee/cycles/tree/8cc32fb).
