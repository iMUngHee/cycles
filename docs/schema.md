# The Cycles Schema

Status: draft. This document turns the rules set by the [protocol](protocol.md) into file formats and check rules.

| File                     | Format                      | Role                                                                               | Section                               |
| ------------------------ | --------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------- |
| Repository configuration | YAML                        | Paths and runners                                                                  | [1](#1-repository-configuration-file) |
| F files                  | YAML, 1 or more Fs per file | Feature contracts                                                                  | [2](#2-f-files)                       |
| Pending list             | YAML                        | Targets that are approved but not yet implemented, and the IDs of the Fs to retire | [5](#5-the-pending-list)              |
| Exception list           | YAML                        | Required cases that are left broken with approval                                  | [6](#6-the-exception-list)            |

What the tool does is read the Fs and run the tests bound to them. It looks only at the content that is checked out now and does not compare branches. Rules that need a comparison of two points in time are upheld by review ([7.3](#73-rules-that-review-upholds)).

The schemas are written in JSON Schema (2020-12). The tool reads the YAML files as JSON values and checks them against the schemas. All examples in this document have passed schema validation.

## 1. Repository configuration file

It is `cycles.yaml` in the repository root. If the file does not exist, the defaults are used.

<!-- example:config -->

```yaml
version: 1
paths:
  features: spec/features
  pending: spec/pending.yaml
  exceptions: spec/exceptions.yaml
runners:
  unit:
    run: pnpm vitest run -t "{cases}"
    join: "|"
    files:
      - tests/**/*.test.ts
    failed: node tools/junit-failed.mjs .cycles/unit.xml
  infra:
    run: docker run --rm infra-tests {cases}
exception_max_days: 14
```

| Key                     | Required | Default                | Meaning                                                                                                                                                                                                                                                        |
| ----------------------- | -------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`               | Yes      |                        | Version of the configuration format. Currently 1                                                                                                                                                                                                               |
| `paths.features`        | No       | `spec/features`        | Directory that holds the F files. Subdirectories are read too. If the directory does not exist, the tool gives no verdict. If it is empty, there are 0 Fs. Git does not store empty directories, so keep a file such as `.gitkeep` there while there are no Fs |
| `paths.pending`         | No       | `spec/pending.yaml`    | The pending list file. If the file does not exist, the list counts as empty                                                                                                                                                                                    |
| `paths.exceptions`      | No       | `spec/exceptions.yaml` | The exception list file. If the file does not exist, the list counts as empty                                                                                                                                                                                  |
| `runners.<name>.run`    | Yes      |                        | The command to run. The case names go in place of `{cases}`                                                                                                                                                                                                    |
| `runners.<name>.join`   | No       | 1 space                | The separator between case names. Set it to suit the filter syntax of the test framework                                                                                                                                                                       |
| `runners.<name>.files`  | No       | None                   | List of path patterns (globs) of the files that contain this runner's tests, relative to the repository root. If present, the tool checks that the cases are in those files (S9)                                                                               |
| `runners.<name>.failed` | No       | None                   | The classifier. A command that prints the names of the failed cases of a failed group, one per line ([section 4](#4-runners))                                                                                                                                  |
| `exception_max_days`    | No       | None                   | Upper limit for the expiry date of an exception, in days counted from the day of the check. At most 3650                                                                                                                                                       |

- Runners have no defaults. Every runner that a case that must pass refers to has to be here. The runner of a case written in a target on the pending list may be missing until promotion, because the configuration cannot go into a spec change.
- If the configuration file is not well formed, the tool gives no verdict and ends with exit code 2.
- There are no entries for RFCs, tickets or approvers. Who approves what is set by means that the repository already uses, such as the protection rules of the code host.

<!-- schema:config -->

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Cycles repository configuration",
  "type": "object",
  "additionalProperties": false,
  "required": ["version"],
  "properties": {
    "version": { "const": 1 },
    "paths": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "features": { "type": "string", "pattern": "\\S" },
        "pending": { "type": "string", "pattern": "\\S" },
        "exceptions": { "type": "string", "pattern": "\\S" }
      }
    },
    "runners": {
      "type": "object",
      "propertyNames": { "pattern": "^[a-z][a-z0-9-]*$" },
      "additionalProperties": {
        "type": "object",
        "additionalProperties": false,
        "required": ["run"],
        "properties": {
          "run": { "type": "string", "pattern": "\\{cases\\}" },
          "join": { "type": "string", "minLength": 1 },
          "files": {
            "type": "array",
            "items": { "type": "string", "pattern": "\\S" }
          },
          "failed": { "type": "string", "pattern": "\\S" }
        }
      }
    },
    "exception_max_days": { "type": "integer", "minimum": 1, "maximum": 3650 }
  }
}
```

## 2. F files

All `*.yaml` files under `paths.features` are read, including those in subdirectories. A file is a list of Fs and holds 1 or more.

An F in an F file is a contract that the code keeps now. Contracts that are approved but not yet implemented are in the pending list ([section 5](#5-the-pending-list)). Until it is implemented, a new F has only its `id` and `pending: true` in the F file.

The repository decides how Fs are divided among files. Each F may have its own file, or Fs may be grouped by layer or area. There are no rules for file names either. Whether contracts are the same is compared by content, so moving an F to another file, or merging and splitting files, does not count as a change of contract.

<!-- example:feature -->

```yaml
- id: F-ORDER-001
  title: Orders with the same retry key are created only once
  rfc: [14, 21]
  scope: [order, payment]
  description: >-
    Order requests that carry the same retry key create one order and one payment.
  expectations:
    - input: Send an order request 2 times with the same retry key
      output: 1 order, 1 payment. The second response is the same as the first
      case: test_retry_creates_one_order
      runner: unit
    - input: Send a request with a retry key that is past its retention period
      output: Handled as a new order
      case: test_expired_key_creates_new_order
      runner: unit
  examples: []
  notes: ""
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

### 2.1 Fields and which changes may touch them

The fields fall into three groups.

| Group           | Fields                                                           | In the hash | Changes that may touch them                                               |
| --------------- | ---------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------- |
| Contract fields | `description`, `expectations`, `scope`                           | Yes         | For a target, a spec change. For a contract in an F file, promotion       |
| Identity fields | `id`, `title`, `rfc`                                             | No          | `id` never changes. `title` and `rfc`: spec change, implementation change |
| Free fields     | `examples`, `notes`, `links`, `related`, `expectations[].runner` | No          | Spec change, implementation change                                        |

| Field                   | Required | Meaning                                                                                                                                                                                                                                                                                                                           |
| ----------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                    | Yes      | The ID. `F-<area>-<number>`. The area is uppercase letters and digits, the number has at least 3 digits. Once chosen, it never changes. The ID of a retired F is not used again                                                                                                                                                   |
| `pending`               | No       | Marks that the pending list has a target or a retirement request for this ID. The only value is `true`. It is not written on an F that is not on the pending list ([section 5](#5-the-pending-list))                                                                                                                              |
| `title`                 | Yes      | A one-line title                                                                                                                                                                                                                                                                                                                  |
| `rfc`                   | Yes      | The numbers of the RFCs it is based on. Lists every RFC that created or changed this F                                                                                                                                                                                                                                            |
| `scope`                 | No       | Names of the areas responsible for this F. If the area of responsibility changes, that counts as a change of contract. The repository decides what the names refer to. They may be names of modules or apps, or paths relative to the repository root. The tool does not interpret the names and only includes them in the F hash |
| `description`           | Yes      | Describes the behavior that will be kept                                                                                                                                                                                                                                                                                          |
| `expectations`          | Yes      | List of expected inputs and outputs. 1 or more                                                                                                                                                                                                                                                                                    |
| `expectations[].input`  | Yes      | The expected input or situation                                                                                                                                                                                                                                                                                                   |
| `expectations[].output` | Yes      | The result observed then                                                                                                                                                                                                                                                                                                          |
| `expectations[].case`   | Yes      | The name of the required case that verifies this expectation                                                                                                                                                                                                                                                                      |
| `expectations[].runner` | Yes      | The name of the runner that runs this case. It must be in `runners` in the configuration                                                                                                                                                                                                                                          |
| `examples`              | No       | Usage examples                                                                                                                                                                                                                                                                                                                    |
| `notes`                 | No       | Implementation notes or remarks                                                                                                                                                                                                                                                                                                   |
| `links`                 | No       | Reference links                                                                                                                                                                                                                                                                                                                   |
| `related`               | No       | List of the IDs of related Fs. Names the Fs to look at when this F changes. It points in one direction. The F itself and repeated IDs are not listed                                                                                                                                                                              |

`runner` is inside `expectations` but is not part of the contract. Switching test tools does not change the behavior to keep, so it is not included in the F hash.

`title` is not a contract field so that polishing its wording does not open a gap every time. The meaning of the behavior is held in `description` and `expectations`. `scope` is a contract field. When the responsible modules grow or shrink, there is work to do in those modules, so it has to show up as a gap.

### 2.2 Case names

- A case name refers to one case in the whole repository. The tool puts this name into the runner's command to select the test.
- A case belongs to exactly one F. Another F cannot use the same name. This is checked once in the current F files, and once in the state after the whole pending list has been applied (S4).
- The same name is not used twice within one F either. Every expected input and output needs its own case (S3).
- The case name is a contract field. Changing the name goes through a spec change and promotion.
- To move ownership of a case to another F, add targets for the F that gives it up and the F that receives it together, and promote them together in one implementation change ([7.3](#73-rules-that-review-upholds)).
- Making sure that the names in the test definitions really are unique is the project's responsibility. If the runner states `files`, the tool checks that the name is in a test file ([section 4](#4-runners)).
- The allowed characters are ASCII letters, digits, `_`, `.`, `:`, `/` and `-`.

<!-- schema:feature -->

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Cycles F file",
  "type": "array",
  "minItems": 1,
  "items": {
    "anyOf": [{ "$ref": "#/$defs/feature" }, { "$ref": "#/$defs/placeholder" }]
  },
  "$defs": {
    "feature": {
      "type": "object",
      "additionalProperties": false,
      "required": ["id", "title", "rfc", "description", "expectations"],
      "properties": {
        "id": { "$ref": "#/$defs/featureId" },
        "pending": { "const": true },
        "title": { "type": "string", "pattern": "\\S" },
        "rfc": {
          "type": "array",
          "minItems": 1,
          "uniqueItems": true,
          "items": { "type": ["integer", "string"], "pattern": "\\S" }
        },
        "scope": {
          "type": "array",
          "items": { "type": "string", "pattern": "\\S" }
        },
        "description": { "type": "string", "pattern": "\\S" },
        "expectations": {
          "type": "array",
          "minItems": 1,
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": ["input", "output", "case", "runner"],
            "properties": {
              "input": { "type": "string", "pattern": "\\S" },
              "output": { "type": "string", "pattern": "\\S" },
              "case": { "$ref": "#/$defs/caseName" },
              "runner": { "$ref": "#/$defs/runnerName" }
            }
          }
        },
        "examples": { "type": "array" },
        "notes": { "type": "string" },
        "links": { "type": "array", "items": { "type": "string" } },
        "related": {
          "type": "array",
          "uniqueItems": true,
          "items": { "$ref": "#/$defs/featureId" }
        }
      }
    },
    "placeholder": {
      "type": "object",
      "additionalProperties": false,
      "required": ["id", "pending"],
      "properties": {
        "id": { "$ref": "#/$defs/featureId" },
        "pending": { "const": true }
      }
    },
    "featureId": {
      "type": "string",
      "pattern": "^F-[A-Z][A-Z0-9]*(-[A-Z][A-Z0-9]*)*-[0-9]{3,}$"
    },
    "caseName": {
      "type": "string",
      "pattern": "^[A-Za-z0-9_][A-Za-z0-9_.:/-]*$"
    },
    "runnerName": {
      "type": "string",
      "pattern": "^[a-z][a-z0-9-]*$"
    }
  }
}
```

## 3. The F hash

The F hash is computed from the content of the contract fields. It is not stored in any file of the repository. The tool uses it to compare whether the contracts of two Fs are the same, and people use it to point to a revision of an F from an RFC or a ticket.

It is computed in this order.

1. Take only `description`, `expectations` and `scope`. From each entry of `expectations`, use only `input`, `output` and `case`. A missing `scope` counts as an empty list.
2. Normalize the strings. The method depends on the field.
   - `description` and each name in `scope` are treated as prose. Convert to Unicode NFC, replace each run of spaces, tabs and line breaks (U+0020, U+0009, U+000A, U+000D) with 1 space, and remove leading and trailing spaces. Any other whitespace character counts as a letter. What counts as whitespace differs between languages, so fixing it to these four gives the same hash in every language of implementation.
   - `input` and `output` are treated literally. Convert to Unicode NFC and unify line breaks to `\n`. Spaces and line breaks are preserved, including those at the very end.
3. Sort `expectations` by the code point order of `case`. In `scope`, remove duplicate names and sort by code point order.
4. Serialize to JSON. Sort the keys, put no space after separators, do not escape non-ASCII characters, and encode as UTF-8.
5. Compute SHA-256 and write it as `c1:sha256:<64 hexadecimal digits>`. `c1` is the version of these normalization rules.

`input` and `output` stay literal because the whitespace of an output can be part of the contract. In the contract of a formatter or a serializer, `"A  B"` and `"A B"` are different behavior. YAML line folding (`>-`) is handled by the parser, so breaking lines differently in the file gives the same string. YAML's `|` and `>` add a line break at the end of the string, and `|-` and `>-` do not. That difference changes the hash.

NFC and unified line breaks reconcile different ways of storing the same characters. Two strings that differ only in these two respects count as the same contract.

The restriction "contract fields change only in a spec change" applies to the normalized content. So the following edits do not count as a change of contract and may also be made in an implementation change.

- The order of keys, the indentation, the YAML notation of strings
- The order of entries in `expectations`, the order of names in `scope`
- The position of line breaks and consecutive whitespace in `description`
- Identity fields and free fields

The following edits count as a change of contract.

- Changing any character of `description`, including typo fixes and changes of punctuation
- Changing `input` or `output`. Everything counts except differences in NFC and in the form of line breaks, down to a single space or a single line break at the end
- Adding or deleting entries of `expectations`
- Changing the name of a `case`
- Adding, deleting or changing names in `scope`

The reference implementation is not in this repository. When you implement the hash, follow the 5 steps above and check the result against the test vectors below.

These are the test vectors. The first is the string that results from taking `F-ORDER-001` in the example of [section 2](#2-f-files) through step 4, and its hash. An implementation must reproduce this value.

```
{"description":"Order requests that carry the same retry key create one order and one payment.","expectations":[{"case":"test_expired_key_creates_new_order","input":"Send a request with a retry key that is past its retention period","output":"Handled as a new order"},{"case":"test_retry_creates_one_order","input":"Send an order request 2 times with the same retry key","output":"1 order, 1 payment. The second response is the same as the first"}],"scope":["order","payment"]}
```

```
c1:sha256:391f7f442511f024e9b2307078a4d71f5c5d67ed900fde149f5fc06d45e8013a
```

The second is the same F with its contract fields in Korean. It fails if an implementation escapes non-ASCII characters or does not encode as UTF-8.

```
{"description":"같은 재시도 키로 들어온 주문 요청은 주문과 결제를 한 번씩만 만든다.","expectations":[{"case":"test_expired_key_creates_new_order","input":"보존 기간이 지난 재시도 키로 요청한다","output":"새 주문으로 처리한다"},{"case":"test_retry_creates_one_order","input":"같은 재시도 키로 주문 요청을 2번 보낸다","output":"주문 1건, 결제 1건. 두 번째 응답은 첫 번째와 같다"}],"scope":["order","payment"]}
```

```
c1:sha256:0a21493608b3e2ddd401ec0a62558fc6e1426f7d3842e4844a2ff913116852f0
```

Because hashes are not stored in the repository, there are no records to rewrite when the normalization rules change. The tool always compares two values computed by the same rules. The version mark (`c1`) lets a person see by which rules an old hash in an RFC or a ticket was computed.

## 4. Runners

A runner is a command that takes case names and runs those tests. It is written with a name under `runners` in the configuration, and the expectations of an F refer to that name. The tool does not know which test framework is behind it. It calls the command and looks only at the exit code.

| Exit code | Meaning                                                                                                                              |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 0         | All cases passed to it have passed                                                                                                   |
| 126, 127  | The command could not be started. The tool gives no verdict and ends with 2. The same applies when the command was ended by a signal |
| Any other | At least one of the cases passed to it has failed                                                                                    |

The tool runs the cases in this order.

1. It groups the cases that must pass ([7.1](#71-states-of-an-f)) by runner.
2. It calls the command once for each runner. In place of `{cases}` go the case names, joined with `join`.
3. If the command ends with 0, all cases of that runner have passed.
4. If it does not end with 0, the tool finds out which cases failed. If the runner has a classifier (`failed`), the tool calls it, and if the answer is usable, the printed cases have failed and the rest have passed. If there is no classifier or the answer is not usable, the cases of that runner are run again one at a time.
5. Cases on the exception list are run separately, one at a time, from the start. They are expected to fail, so they are not put into a group.

`cycles test --each` does not group in step 2 and calls the command separately for each case from the start. The classifier is not called then.

The classifier is a command that reads the results of the test framework and prints the names of the failed cases to standard output, one per line. The classifier is what knows the result format of the test framework. The tool reads only the names.

- The tool calls the classifier through the shell in the repository root and passes the case names of the group, joined with line breaks, in the environment variable `CYCLES_CASES`.
- An answer is usable only if all 3 of these conditions hold: the classifier ends with 0, there is at least 1 name, and every name is a case of that group. Whitespace around lines and empty lines are discarded.
- The classifier must read only the results of this run. If it reads a file left by an earlier run, it names the wrong cases. Have the runner's command delete that file when it starts.
- If the classifier prints fewer failures than there were, the rest count as passed. It can be trusted only as far as the exit code of the runner.

- The command is run through the shell, in the repository root. The tool does not read the output of the command and passes it on to standard error.
- Starting containers and preparing the environment is up to the command.
- When cases run as a group, a name that matches no test does not show, because the command ends with 0 if the rest pass. Even when they run one at a time, it does not show with a test framework that ends with 0 when no test matches. So if the runner states `files`, the tool checks that the case name appears literally in one of those files (S9). If the character before or after the name is one that a name may contain, it is taken as part of a longer name and does not count. Only cases that must pass are checked. A runner without `files` is not checked. If no file matches `files`, all cases of that runner count as missing. Patterns can only refer to the inside of the repository. Absolute paths and `..` are format errors in the configuration.
- This check looks only at whether the name is in a file. A name that appears only in a comment passes. Whether a test really runs under that name is determined by the runner's command.
- What the tool guarantees goes only as far as "the command answered so". Whether the command really verifies the case is checked in implementation review.

## 5. The pending list

It is a single file, `paths.pending`. It holds what is approved but not yet implemented. If the file does not exist, has no content or is `{}`, there is nothing pending.

<!-- example:pending -->

```yaml
features:
  - id: F-ORDER-001
    title: Orders with the same retry key are created only once
    rfc: [14, 21, 30]
    scope: [order, payment]
    description: >-
      Order requests that carry the same retry key create one order and one payment.
      A key that is past its retention period is handled as a new order.
    expectations:
      - input: Send an order request 2 times with the same retry key
        output: 1 order, 1 payment. The second response is the same as the first
        case: test_retry_creates_one_order
        runner: unit
      - input: Send a request with a retry key that is past its retention period
        output: Handled as a new order
        case: test_expired_key_creates_new_order
        runner: unit
retire:
  - F-ORDER-002
```

| Key        | Required | Meaning                                                                                                  |
| ---------- | -------- | -------------------------------------------------------------------------------------------------------- |
| `features` | No       | List of targets. A target has the same form as an F in [section 2](#2-f-files). `pending` is not written |
| `retire`   | No       | List of the IDs of the Fs to retire                                                                      |

- If the F file has a contract with the same ID, the target is meant to replace that contract. If the F file has only a pending marker, the target is a new F.
- The tool does not run the cases written in a target. The tests do not have to exist yet. The cases in the F files are run whatever is on the pending list.
- An ID on the pending list has a pending marker in the F file, `pending: true`. For a new F, only `id` and `pending: true` are written. For an F to change or to retire, `pending: true` is added and the contract stays as it is. If the pending markers and the pending list do not match, that is a structure error. This catches an approved target that is dropped by mistake and a pending marker that is left behind after promotion.
- Promotion moves the target to the F file. Replace that F (or its pending marker) in the F file with the target, delete `pending: true` and take it off the pending list. Retirement cleanup deletes that F from the F file and takes it off `retire`. People do both. The tool does not write files.
- Whether the pending list was changed correctly is checked by review ([7.3](#73-rules-that-review-upholds)).

<!-- schema:pending -->

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Cycles pending list",
  "type": ["object", "null"],
  "additionalProperties": false,
  "properties": {
    "features": {
      "type": "array",
      "items": { "type": "object", "required": ["id"] }
    },
    "retire": {
      "type": "array",
      "uniqueItems": true,
      "items": {
        "type": "string",
        "pattern": "^F-[A-Z][A-Z0-9]*(-[A-Z][A-Z0-9]*)*-[0-9]{3,}$"
      }
    }
  }
}
```

The entries of `features` follow the F schema in [section 2](#2-f-files) (`$defs/feature`) and cannot have `pending`.

## 6. The exception list

It is a single file, `paths.exceptions`. If there are no exceptions, it is an empty list (`[]`).

<!-- example:exceptions -->

```yaml
- feature: F-ORDER-001
  cases:
    - test_expired_key_creates_new_order
  issue: 131
  until: 2027-01-15
  why: Retention check switched off for now because of an outage at the payment provider
```

| Field     | Required | Meaning                                                                                                     |
| --------- | -------- | ----------------------------------------------------------------------------------------------------------- |
| `feature` | Yes      | The ID of the F concerned                                                                                   |
| `cases`   | Yes      | The names of the required cases that are left broken. 1 or more. Written exactly as named, without patterns |
| `issue`   | Yes      | The number or address of the tracking issue                                                                 |
| `until`   | Yes      | The expiry date, `YYYY-MM-DD`. Valid through that day                                                       |
| `why`     | Yes      | The reason                                                                                                  |

- The names in `cases` must be cases written in that F in the F file. A case that is only in a target cannot have an exception.
- The tool also runs the cases on the exception list. If they fail, the check does not fail because of them, and the tool reports that an exception applies.
- If one passes, the check fails. The entry has to be deleted.
- If `until` is before the day of the check, the check fails. If it is not a date that really exists, that is a format error.
- If `exception_max_days` is set, the check fails when `until` is later than the day of the check plus that number of days. This limits how long an exception can be granted at a time.
- The day of the check is given with `--date`. Without it, it is the current UTC date.
- That no entry is left for an F being promoted is checked by implementation review ([7.3](#73-rules-that-review-upholds)).

<!-- schema:exceptions -->

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Cycles exception list",
  "type": "array",
  "items": {
    "type": "object",
    "additionalProperties": false,
    "required": ["feature", "cases", "issue", "until", "why"],
    "properties": {
      "feature": {
        "type": "string",
        "pattern": "^F-[A-Z][A-Z0-9]*(-[A-Z][A-Z0-9]*)*-[0-9]{3,}$"
      },
      "cases": {
        "type": "array",
        "minItems": 1,
        "uniqueItems": true,
        "items": {
          "type": "string",
          "pattern": "^[A-Za-z0-9_][A-Za-z0-9_.:/-]*$"
        }
      },
      "issue": { "type": ["integer", "string"], "pattern": "\\S" },
      "until": { "type": "string", "pattern": "^[0-9]{4}-[0-9]{2}-[0-9]{2}$" },
      "why": { "type": "string", "pattern": "\\S" }
    }
  }
}
```

## 7. Check rules

There are two groups of rules. The rules that the tool checks can be judged by looking only at the content that is checked out now. The rules that review upholds need a comparison of the state before and after a change, and the tool does not look at them.

### 7.1 States of an F

A state is derived for every ID in the F files. A combination that is not in this table is a structure error.

| F file                             | Pending list  | State                 |
| ---------------------------------- | ------------- | --------------------- |
| Has a contract and no `pending`    | Not there     | Applied               |
| Has only `id` and `pending: true`  | In `features` | Approved, not applied |
| Has a contract and `pending: true` | In `features` | Gap open              |
| Has a contract and `pending: true` | In `retire`   | Awaiting retirement   |

A state is not a failure. It is information. The cases that must pass are the cases written in the contract in the F file, whatever the state. An F that has only a pending marker has no cases that must pass.

### 7.2 Rules the tool checks

**Structure** (`cycles check`, and at the start of `cycles test`, `cycles hash` and `cycles relate`, which take IDs)

| No. | Rule                                                                                                                                                                                                                                |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | The F files, the pending list and the exception list conform to their schemas. A target has the same form as an F and does not have `pending`                                                                                       |
| S2  | IDs are unique across all F files. They are unique within `features` and within `retire` of the pending list. An ID is not in both `features` and `retire`                                                                          |
| S3  | Case names are unique within the `expectations` of an F. The same holds within a target                                                                                                                                             |
| S4  | A case name belongs to exactly one ID. This is checked once in the current F files and once in the state after the whole pending list has been applied                                                                              |
| S6  | The pending markers in the F files and the pending list match. An ID with `pending: true` is on the pending list, and an ID on the pending list is in an F file with `pending: true`. An ID in `retire` is an F that has a contract |
| S8  | The runners that the cases in the F files refer to are in `runners` in the configuration                                                                                                                                            |
| S9  | If a runner has `files`, the name of every case in the F files that this runner runs appears literally in one of those files                                                                                                        |
| S10 | The F hash of a target differs from the F hash of the same ID in the F file                                                                                                                                                         |
| S11 | The IDs that an F in an F file lists in `related` are in the F files. Either an F with a contract or an F that has only a pending marker will do. IDs listed in a target are not looked at until promotion                          |
| R3  | The `cases` of an exception entry are among the cases written in the F file for the F named in `feature`                                                                                                                            |

In S4, "the state after the whole pending list has been applied" is the F files without the Fs in `retire` and with every F that has a target replaced by that target. An overlap in the current F files is a failure even if a target would resolve it. S8 and S9 do not look at the cases of targets, because those cases are not run yet and the configuration cannot go into a spec change.

**Execution** (`cycles test`)

| No. | Rule                                                                                                                                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | All cases in the F files pass, except those on the exception list                                                                                        |
| R4  | A case on the exception list fails. If it passes, the check fails                                                                                        |
| R5  | It is a failure if the `until` of an exception entry is before the day of the check. If there is an `exception_max_days`, the upper limit is checked too |

If there is any structure problem, the tool does not run the tests.

### 7.3 Rules that review upholds

These rules need a comparison of the state before and after a change request. People check them in spec review and implementation review. [Model checking](verification.md) checks the properties that hold when these rules are kept.

Adding or editing a target or a retirement request on the pending list, or removing one without promotion or retirement cleanup, is a spec change. Anything else is an implementation change.

| No. | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                       | Review         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| B2  | A spec change changes only the pending list and the pending markers in the F files (`id` and `pending: true`). It does not change a contract written in an F file. `cycles hash` is the same before and after                                                                                                                                                                                                                              | Spec           |
| P1  | What a spec change does to the pending list is one of the rows of the first table below                                                                                                                                                                                                                                                                                                                                                    | Spec           |
| P2  | The only ways for an implementation change to change a contract in an F file or the pending list are the promotion and the retirement cleanup in the second table below. It does not add or edit a target or a retirement request, and does not simply remove one                                                                                                                                                                          | Implementation |
| P3  | The F hash of a promoted F is the same as the F hash of the target before the move. Compare `cycles hash --pending` before with `cycles hash` after                                                                                                                                                                                                                                                                                        | Implementation |
| P4  | If a case moves from its current F to the target of another F, the promotion or retirement cleanup of the F that gives it up and the promotion of the F that receives it happen in the same implementation change                                                                                                                                                                                                                          | Implementation |
| P5  | A spec change goes in as a fast-forward on top of the target branch commit that the spec review saw. If an F file or the pending list changed on the target branch after the review, it does not go in, and is rebuilt and reviewed again. If they are unchanged and the F files and the pending list of the rebased candidate are the same as those of the reviewed candidate, rebase onto the latest commit and put it in (protocol 6.5) | Spec           |
| R2  | No exception entry is left for an F being promoted                                                                                                                                                                                                                                                                                                                                                                                         | Implementation |
| B3  | B2, P1 to P5 and R2 do not apply to a change request that brings the latest commit of the integration branch, unmodified, to another branch (protocol 7.6)                                                                                                                                                                                                                                                                                 | Both           |
| S7  | For a change request that changes the configuration file, check that the same Fs, pending list and exception list are read before and after. If a runner's command or the runner name in an F changed, check that the same tests run                                                                                                                                                                                                       | Both           |
| M1  | If the test code of a case in the F files changed and the change neither promotes nor cleans up that F, check that the case was not loosened                                                                                                                                                                                                                                                                                               | Implementation |
| M2  | If the exception list changed, check the reason and the expiry date                                                                                                                                                                                                                                                                                                                                                                        | Implementation |

What a spec change can do:

| Current state         | What a spec change can do                                | State afterwards      |
| --------------------- | -------------------------------------------------------- | --------------------- |
| None                  | Add a target and a pending marker for a new F            | Approved, not applied |
| Approved, not applied | Edit the target                                          | Approved, not applied |
| Approved, not applied | Remove the target and the pending marker (withdraw)      | None                  |
| Applied               | Add a target and add `pending: true`                     | Gap open              |
| Applied               | Put it in `retire` and add `pending: true`               | Awaiting retirement   |
| Gap open              | Edit the target                                          | Gap open              |
| Gap open              | Remove the target and `pending: true` (withdraw)         | Applied               |
| Gap open              | Remove the target and put it in `retire`                 | Awaiting retirement   |
| Awaiting retirement   | Take it off `retire` and remove `pending: true` (cancel) | Applied               |
| Awaiting retirement   | Take it off `retire` and add a target                    | Gap open              |

What an implementation change can do:

| Current state         | What an implementation change can do                                                                                   | State afterwards |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Approved, not applied | Promotion. Replace the F in the F file that has only a pending marker with the target and take it off the pending list | Applied          |
| Gap open              | Promotion. Replace that F in the F file with the target and take it off the pending list                               | Applied          |
| Awaiting retirement   | Retirement cleanup. Delete that F from the F file and take it off `retire`                                             | None             |

- IDs never change. The ID of a retired F is not used again.
- The title, the RFC numbers and the free fields in an F file may be edited directly in any change. Only the contract fields go through promotion.
- Even when the hashes are the same, a hash cannot tell whether the cases really verify the new input and output. Implementation review checks that the target being promoted is the contract that the implementation and the tests were made for.
- If `related` differs between the applied F and the target at promotion, the promoting change decides. Start from what is written in the target, and add references that were only in the applied F if they still hold. If an ID disappears through retirement cleanup or withdrawal, fix every `related` in the F files that lists it in the same change.
- Deleting a target together with its pending marker is deliberately removing something approved. The tool does not prevent it, and review and the repository's protection rules deal with it.
- An RFC states a baseline for each affected F. The baseline is the applied F hash and the entry on the pending list (the F hash of the target, no target, or awaiting retirement). The reviewer of the spec change compares it with the current values on the target branch.

### 7.4 Order of judgement

This is the order in which `cycles test` works.

1. Read the configuration. If it cannot be read, give no verdict (exit code 2).
2. Read the F files, the pending list and the exception list and check the structure (S1 to S4, S6, S8 to S11, R3). If the F directory does not exist or a file cannot be read, give no verdict (exit code 2). If there are structure problems, report all of them and stop (exit code 1).
3. Derive the state of each ID (7.1). If IDs were given, select only those.
4. Run the cases in the F files through the runners ([section 4](#4-runners)).
5. Judge from the results and the exception list (R1, R4, R5).
6. Report the state of each ID and the result of each case.

## 8. Commands

| Command                 | What it does                                                                                                                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cycles check`          | Checks the structure. Does not run tests                                                                                                                                                              |
| `cycles test [F-ID...]` | Runs the cases in the F files and judges. With IDs, it looks only at those. For an F that has only a pending marker, it reports only the state                                                        |
| `cycles hash [F-ID...]` | Prints the ID and the F hash of the Fs in the F files that have a contract. With `--pending`, it prints the targets on the pending list and the IDs to retire                                         |
| `cycles relate <F-ID>`  | Prints one F, the Fs that it lists in `related`, and the Fs that list it in `related`, each with its state. It looks only one step away and only at `related` in the F files. It takes exactly one ID |

| Option              | Meaning                                                                                                                                                                                                    |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--repo <dir>`      | The repository to check. The default is the current directory                                                                                                                                              |
| `--format <format>` | `text` (default) or `json`                                                                                                                                                                                 |
| `--each`            | With `test`, call the command separately for each case                                                                                                                                                     |
| `--runner <name>`   | With `test`, run and report only the cases bound to that runner. May be given several times. An F with no cases left is not reported. If this drops all cases of the Fs selected by ID, the exit code is 2 |
| `--pending`         | With `hash`, print the pending list instead of the F files                                                                                                                                                 |
| `--date <date>`     | With `test`, the day of the check. `YYYY-MM-DD`. The default is the current UTC date                                                                                                                       |

| Exit code | Meaning                                                                                                                                                  |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0         | Passed                                                                                                                                                   |
| 1         | There are failures: structure problems, failed cases, exceptions that do not hold                                                                        |
| 2         | No verdict is possible: wrong usage, a configuration or input that cannot be read, a missing F directory, a runner that cannot be started, an unknown ID |

The result goes to standard output. With `--format json` it is a single document.

- `cycles test`: `result` (`pass`, `fail`), `date`, `features` (for each ID: `id`, `state`, `hash`, `target`, `cases`), `failures`. `hash` is the applied F hash, or `null` if there is no applied contract. `target` is the F hash of the target, or `null` if there is no target. `state` is one of `applied` (applied), `approved` (approved, not applied), `gap` (gap open) and `retiring` (awaiting retirement). The `result` of a case is one of `passed`, `failed` and `excepted`.
- `cycles hash`: `features` (for each F: `id`, `hash`). With `--pending`, it is `features` (for each target: `id`, `hash`) and `retire` (a list of IDs). In text output, `retire` is printed after an ID to retire.
- `cycles relate`: `id`, `state`, `related` (the Fs this F references), `referencedBy` (the Fs that reference this F). Each entry of the lists has `id` and `state`, and without related Fs the lists are empty. In text output, "Fs this F references" and "Fs that reference this F" are printed after the line of the F itself, and an empty list is printed as "none".
- `cycles check`: `result`, `features` (the number of Fs read), `problems`. If there are structure problems, `test`, `hash` and `relate` also print this document before selecting IDs and end with exit code 1.

The output of the runners and the diagnostics of the tool go to standard error.
