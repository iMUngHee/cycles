# A variant fitted to a single repository

This document lists what a second implementation, reduced for use in a single Rust repository, does differently from the [protocol](protocol.md). Apart from what is listed here, the file formats and the exit codes are the same as in the protocol. Because some formats differ, the reference implementation cannot read the files of this variant. Rule numbers are those of section 7 of the [schema document](schema.md).

There are two reasons for building it separately. The gate of that repository already runs the whole test suite, so using the reference implementation would run the same tests once more. And some of the protocol's requirements were not needed in that repository.

## What is looser

| Item                                       | Protocol                                                    | Variant                                                                                                                | What takes its place                                                                                              |
| ------------------------------------------ | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `rfc`                                      | Required                                                    | May be omitted                                                                                                         | The reason for changing or ending a promise is left in an issue or a commit                                       |
| `runner`                                   | Required for every expectation                              | May be omitted if the configuration has only one runner                                                                | That runner is used                                                                                               |
| Ownership of cases (S3, S4)                | A case belongs to exactly one expectation and one F         | One test may be used for several expectations                                                                          | Nothing. When a test breaks, every F that names it is reported                                                    |
| `case` of a target                         | Required                                                    | May be left empty                                                                                                      | The name is chosen when the test is written                                                                       |
| Pending marker of a new F (S6)             | A new F also has its `id` and `pending: true` in the F file | A new target is written only in the pending list. `pending: true` is added only when an existing F is changed or ended | Nothing. The tool does not notice if an approved new target is dropped by mistake                                 |
| F hash                                     | Computed from the contract fields and printed               | Not created                                                                                                            | A changed contract is seen in `git diff`. Whether a target equals the applied contract (S10) is compared directly |
| Exception list (R3 to R5)                  | Exceptions with an expiry date are possible                 | Does not exist                                                                                                         | With a failing test the full check does not pass                                                                  |
| Separation of spec and implementation (B2) | Not changed in the same change request                      | Separate commits are recommended                                                                                       | Nothing                                                                                                           |
| Behavior that already has a test           | Put on the pending list as a target, then promoted          | Written directly into the F file                                                                                       | Only what has no test goes through a target                                                                       |
| Commands                                   | `check`, `test`, `hash`, `relate`                           | `check`, `test`                                                                                                        |                                                                                                                   |

## What is stricter

| Item                        | Protocol                                                    | Variant                                                                                                                                                                                                                 |
| --------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Whether a case exists (S9)  | It is enough that the name appears literally in a test file | There must be exactly one test function of that name, and it must not be `#[ignore]`. Names in comments do not count                                                                                                    |
| Deciding what passed (R1)   | Looks at the exit code of the runner                        | Reads the result of each case from a JUnit report. A test that did not run, a skipped test and a test that ran twice under the same name have not passed                                                                |
| Files that are not read     | Not defined                                                 | It is a failure if there is a file under the parent of the F directory that the tool does not read. `README.md` and the pending list are exempt. A file whose extension was mistakenly written as `.yml` is caught here |
| A repository without any F  | Read as 0 Fs, passes                                        | A failure                                                                                                                                                                                                               |
| `notes` of a target         | Optional                                                    | Required. It states why there is no test and whether the behavior is kept now                                                                                                                                           |
| `related` of a target (S11) | Not looked at until promotion                               | Checks that the ID is in an F file or on the pending list                                                                                                                                                               |

## Judging from the report

Every runner states all of `run`, `join`, `report` and `files`. `report` is the path of the JUnit report that `run` writes, a key that the protocol's configuration does not have. `files` is read as `.gitignore` patterns, so `*.rs` also refers to files in subdirectories.

```yaml
version: 1
runners:
  nextest:
    run: cargo nextest run --profile check -E 'test(/(^|::)({cases})$/)'
    join: "|"
    report: target/nextest/check/junit.xml
    files: ["*.rs"]
```

- `cycles test` deletes the old report, calls `run` and then reads the new report. If the command stops before it runs the tests, there is no report, so the tool gives no verdict and ends with exit code 2.
- `cycles test --reported` runs no tests and judges from the last report. Called right after the gate has run the whole test suite, it avoids running the same tests twice. If a test bound to an F was left out of that run, it shows as not run and fails.
- Because it reads the report, it does not need to call a classifier or run cases again one at a time to find the failed ones. In return, the tool has to know the JUnit format and the shape of test names.

## Guidelines for writing Fs

These were settled while writing Fs in that repository. They do not conflict with the protocol, so any repository can use them.

- Write the result, not the implementation. Use the name of a function or a table only when it is needed to state the result.
- `description` is a promise too. Write no more than the expectations state.
- Write each value on one line, even if it is long. Then a changed line in `git diff` is exactly a changed promise.
- Behavior that is easily mistaken for a promise but is not one goes into the `notes` of the nearest F.
