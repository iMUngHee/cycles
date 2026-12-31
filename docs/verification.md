# Model checking Cycles

The check rules in section 7 of the [schema document](schema.md) are transferred to a TLA+ model, which checks the properties that must hold in whatever order the rules are applied. The model is in `spec/test/model/Cycles.tla`.

The rules of the model include both those that the tool checks (S6, S10, R1, R3, R4, R5) and those that review upholds (B2, P1 to P3, R2). The tool does not compare branches, so review looks at whether the pending list changed correctly. What the model checks are the properties that hold "if review upheld those rules". That a configuration with one rule removed breaks shows what breaks when review misses that rule.

## What is checked

Scenarios chosen by people cannot cover every combination of the order in which change requests arrive. Model checking looks at every order that is possible within the model.

The model has one F and 3 contract revisions. h1 and h3 have the same required cases (a, b), and h2 has different ones (a, c). h3 stands for the case in which the case names stay and only the content of the contract changes. Without it, a defect can hide behind the coincidence that "when the contract changes, the cases change too".

One step of the model is either the merge of one change request or one change outside the repository. A change request proposes arbitrary changes to the contract in the F file, the pending list, the pending marker in the F file, the exception list and the test results, and only what satisfies the rules changes the state. There are 3 kinds of change outside the repository. A case breaks on its own, a case recovers on its own, and an exception expires.

| Property                  | Meaning                                                                                                                                                        | Checked by                |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `Guarded`                 | Right after a change request is merged, every case of the verified contract either was run and passed, or is really broken and recorded with a valid exception | TLC invariant             |
| `AppliedIsVerified`       | The contract in the F file was applied after its cases were confirmed to pass                                                                                  | TLC invariant             |
| `PlaceholderMatches`      | The pending marker in the F file and the pending list match. A retirement request exists only for an F that has a contract                                     | TLC invariant             |
| `TargetDiffers`           | The target differs from the applied contract                                                                                                                   | TLC invariant             |
| `RetiredStaysGone`        | The ID of a retired F is not used again                                                                                                                        | TLC invariant             |
| `ExceptionsInDate`        | Right after a merge, no exception has expired                                                                                                                  | TLC invariant             |
| `ExceptionsFail`          | Right after a merge, the cases under exception are really broken                                                                                               | TLC invariant             |
| `ExcRefsApplied`          | Exceptions refer only to cases written in the contract in the F file                                                                                           | TLC invariant             |
| `PromotionMovesTarget`    | When an implementation change puts a new contract into the F file, it moved the approved target as it is                                                       | TLC action property       |
| `AppliedOnlyByPromotion`  | The only ways for an implementation change to change the contract in the F file are promotion and retirement cleanup                                           | TLC action property       |
| `TargetOnlyBySpec`        | A target is created and changed only by a spec change                                                                                                          | TLC action property       |
| `TargetLeavesByPromotion` | In an implementation change, a target disappears only by being promoted                                                                                        | TLC action property       |
| `RetireOnlyBySpec`        | A retirement request is created only by a spec change, and in an implementation change it disappears only by retirement cleanup                                | TLC action property       |
| Escape paths              | Within the range given under "Escape paths" below, the goal states can be reached by change requests alone                                                     | Search of the state graph |

`verified` is a value that exists only in the model. It does not copy the verdict of the rules. It is computed directly from the contract that entered the F file, whether the cases pass and whether there are exceptions. If the rules wrongly allow a promotion, `verified` becomes `"unverified"` and an invariant breaks. `by` records whether the last step was a spec change, an implementation change or a change outside the repository. The action properties, which ask which change altered what, use this value.

TLC checks the invariants in the order written in the configuration file, and if two or more break in one state it reports only the first. The order was arranged so that each configuration with one rule removed fails on its designated property, so if you change the order, run all configurations again.

### Escape paths

TLC checks properties that hold on every path. Whether "a way to get there remains" can only be known by following the graph backwards, so the state graph that TLC exports is read separately. Changes outside the repository do not count as a way. Neither does recreating an ID after its retirement cleanup.

It is checked whether the following goal states can be reached.

| Goal                               | Meaning                                                                                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `clean:h1`, `clean:h2`, `clean:h3` | The state in which that contract has no entry on the pending list, no exceptions, and all of its cases pass. Asked only for states before retirement cleanup |
| `absent`                           | The state with neither an F nor an entry on the pending list. The empty repository at the start is included                                                  |
| `retired`                          | The state in which retirement cleanup is finished                                                                                                            |

What was checked covers this range.

| Configuration        | Situation                                                              | What was checked                                                                                                                                                   |
| -------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Spec`               | Any case can be made to pass again                                     | From every state before retirement cleanup, the clean state of each of the three contracts can be reached. From every state, `absent` and `retired` can be reached |
| `SpecIncident`       | The case that is only in the old contract cannot be made to pass again | The clean state of h2, `absent` and `retired` can be reached                                                                                                       |
| `SpecIncidentShared` | The case shared by the three contracts cannot be made to pass again    | **There are states from which** the clean state of h2 **cannot be reached**. `absent` and `retired` can be reached                                                 |

The third is not a failure but the expected result. If behavior that must be kept can never be implemented, it is right that promotion is impossible. The ways left are an RFC that removes the behavior from the contract, or retirement. So the property in an incident goes only as far as "a contract that does not require the permanently failing case can be reached".

## Running it

You need Java and the TLA+ tools (`tla2tools.jar` 1.7.4, https://github.com/tlaplus/tlaplus/releases/tag/v1.7.4). One configuration is run like this.

```sh
cd spec/test/model
java -cp <tla2tools.jar> tlc2.TLC -workers auto -metadir "$(mktemp -d)" -config Spec.cfg Cycles.tla
```

The list of cases is in `spec/test/model/cases.tsv`. The columns are name, kind, configuration and expectation. Only for `escape` does the expectation take two columns, first the exit code and then the goal.

| Kind     | Expected result                                                                                                                                          |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pass`   | All properties hold                                                                                                                                      |
| `broken` | A configuration with one rule removed. The property given in the table breaks. It is a failure if another property breaks or nothing breaks              |
| `escape` | Checks whether the goal can be reached in the state graph. 0 means that it can be reached from every state, 1 that there are states from which it cannot |

The configurations in which all properties hold have 1957 states (`Spec`), 1348 states (`SpecIncident`) and 1204 states (`SpecIncidentShared`).

`escape` cannot be judged with TLC alone. It needs a script that exports the state graph with `-dump dot,actionlabels <file>` and follows the edges of `SpecChange` and `ImplChange` backwards from the goal states. This repository does not contain that script. The results obtained with the reference implementation are as follows.

| Case                                    | Configuration        | Goal       | States checked | States that cannot reach it |
| --------------------------------------- | -------------------- | ---------- | -------------- | --------------------------- |
| `model_can_always_escape`               | `Spec`               | `clean:h1` | 1904           | 0                           |
|                                         |                      | `clean:h2` | 1904           | 0                           |
|                                         |                      | `clean:h3` | 1904           | 0                           |
|                                         |                      | `absent`   | 1957           | 0                           |
|                                         |                      | `retired`  | 1957           | 0                           |
| `model_can_escape_incident`             | `SpecIncident`       | `clean:h2` | 1296           | 0                           |
|                                         |                      | `absent`   | 1348           | 0                           |
|                                         |                      | `retired`  | 1348           | 0                           |
| `model_shared_incident_blocks_contract` | `SpecIncidentShared` | `clean:h2` | 1152           | 792                         |
| `model_shared_incident_allows_retiring` | `SpecIncidentShared` | `absent`   | 1204           | 0                           |
|                                         |                      | `retired`  | 1204           | 0                           |

When you write this script, tell the case in which the graph could not be read apart from "there are states that cannot reach the goal". If the number of states read differs from the number that TLC reported, or if no edge or no goal state was found at all, give no verdict.

These cases are bound to F-MODEL-001 to F-MODEL-004 in `spec/features/model.yaml`.

## Configurations with one rule removed

Whether the model really catches anything is checked by removing rules. Each configuration removes exactly one rule and designates the property that has to break. If another property breaks, that counts as a failure.

| Configuration               | Rule removed                                                                           | Property that breaks      | What happens                                                                                                               |
| --------------------------- | -------------------------------------------------------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `BrokenSpecEditsApplied`    | A spec change does not change the contract in the F file                               | `AppliedIsVerified`       | When it is changed directly to a contract with the same case names, it becomes "applied" merely because the old tests pass |
| `BrokenPromotionDiffers`    | Promotion moves the target as it is                                                    | `PromotionMovesTarget`    | A contract that was not approved enters the F file                                                                         |
| `BrokenImplEditsApplied`    | An implementation change changes the contract only by promotion and retirement cleanup | `AppliedOnlyByPromotion`  | The contract is deleted without a retirement request, which drops its cases                                                |
| `BrokenImplEditsTarget`     | An implementation change does not add or edit a target                                 | `TargetOnlyBySpec`        | A target appears that did not go through spec review                                                                       |
| `BrokenImplDropsTarget`     | An implementation change does not remove a target without promotion                    | `TargetLeavesByPromotion` | An approved target disappears without being implemented                                                                    |
| `BrokenImplEditsRetire`     | An implementation change does not add a retirement request or simply remove one        | `RetireOnlyBySpec`        | A retirement is started or cancelled without spec review                                                                   |
| `BrokenRetiredReuse`        | The ID of a retired F is not used again                                                | `RetiredStaysGone`        | A new target is added for the ID of a retired F                                                                            |
| `BrokenNoPlaceholderCheck`  | The pending markers and the pending list match (S6)                                    | `PlaceholderMatches`      | The target is removed and the pending marker is left behind                                                                |
| `BrokenTargetEqualsApplied` | The target differs from the applied contract (S10)                                     | `TargetDiffers`           | A target that changes nothing shows up as a gap                                                                            |
| `BrokenAppliedMayFail`      | The cases in the F file pass (R1)                                                      | `AppliedIsVerified`       | A promotion goes through with a broken case                                                                                |
| `BrokenExcOnPromotion`      | There is no exception on an F being promoted (R2)                                      | `AppliedIsVerified`       | A promotion goes through with an exception on a broken case                                                                |
| `BrokenExcOffApplied`       | Exceptions refer to cases in the F file (R3)                                           | `ExcRefsApplied`          | An exception is put on a case that is only in the target                                                                   |
| `BrokenExcAllowsPass`       | A case on the exception list fails (R4)                                                | `ExceptionsFail`          | An exception stays on a case that already passes                                                                           |
| `BrokenExcNotRun`           | Cases on the exception list are run too (R4)                                           | `Guarded`                 | A test is left out of the run and hidden behind an exception                                                               |
| `BrokenExpiredAllowed`      | Exceptions have not expired (R5)                                                       | `ExceptionsInDate`        | A merge goes through with an expired exception in place                                                                    |

Of these, 4 came from defects that the documents and the model had missed.

- `BrokenSpecEditsApplied`: continues `BrokenNoEntryOnChange` from the time when guards were used. The external review of 2026-12-15 found it. The two contracts of the model had different cases, so this situation did not occur, and adding contract h3 with the same cases brought it to light.
- `BrokenExcNotRun`: found by the external review. The first version of the model contained the defect as well.
- `BrokenImplDropsTarget`, `BrokenImplEditsRetire`: found by the review of RFC 18, which made the pending list hold targets. These did not occur while guards were used, because deleting an entry then made the target subject to verification at once.

`BrokenSpecDropsEntry`, `BrokenSpecFreeGuard`, `BrokenImplAddsEntry` and `BrokenImplEditsGuard` from the time when guards were used have been removed. Guards are gone, so those rules no longer exist. What they protected (the cases of an applied contract do not shrink without promotion) is continued by `BrokenImplEditsApplied` and `BrokenSpecEditsApplied`.

That model checking passed means "the properties written in the model hold within the model". It does not mean that no property was left out, nor that the model contains every case in the documents.

## How to read a failure

TLC prints the shortest counterexample as a sequence of states. In front of each state is the step that produced it (`SpecChange`, `ImplChange`, `Break`, `Recover`, `Expire`).

| Variable   | Meaning                                                                                   |
| ---------- | ----------------------------------------------------------------------------------------- |
| `applied`  | The contract in the F file: the applied F hash, or `None`                                 |
| `target`   | The pending list: the F hash of the target, a retirement request, or `None`               |
| `mark`     | Whether the F file has a pending marker (`pending: true`)                                 |
| `by`       | The last step: a spec change, an implementation change or a change outside the repository |
| `exc`      | The exception list: for each case none, valid or expired                                  |
| `world`    | The results of running the cases: no record, fail (including skipped), pass               |
| `verified` | The contract that was really verified. A value that exists only in the model              |
| `retired`  | Whether retirement cleanup is finished. A value that exists only in the model             |

When there is a counterexample, first see whether that sequence is really possible under the rules of the documents. If it is, the rules have a defect. If it contains a step that the documents make impossible, the model has diverged from the documents. Do not loosen a property to make it pass.

## Consequences of the rules that the model revealed

These are not defects. They are behavior that follows from combining the rules.

- When an exception expires, every change request is blocked, including spec changes. That applies to the spec change of an RFC after the fact as well. An implementation change that extends the expiry date or resolves the exception is needed first.
- When a broken case passes again for a reason outside the repository, every change request is blocked. An implementation change that deletes the exception entry is needed.

## What the model does not look at

The model is a transfer of the documents, and people check whether the transfer is right. The following is not in the model.

- Interactions when there are several Fs. Ownership of cases (S4), duplicate cases within an F (S3) and the order of promotion after changing several Fs together are outside the model. The rule that Fs are promoted together when a case moves between them (P4) cannot be checked either with this model, which has a single F. Implementation review upholds it.
- Propagation between branches (B3).
- Whether the spec on the target branch changed after spec review looked at it (P5). Spec changes happen one at a time in the model, and the model does not represent changes that are waiting to be merged.
- Changes to the configuration (S7) and the file-level judgment of the boundaries of a change (B2).
- Edits to the title, the RFC numbers and the free fields of an F file. They are not part of the contract, and any change may make them (B2).
- Running the cases. The model's `world` is the result of running each case, and the model assumes that the runner really ran the case. Where the model says "there is a record of a run", it means that the tool ran the case.
- Results that change when a spec change is merged. In the model a spec change does not change the results of running the cases. Results that differ from run to run are represented only by changes outside the repository (`Break`, `Recover`).
- The checks for the protection of cases and for changes to the exception list (M1, M2). They were left out because they are not failures.
- For a promotion after the target changed again while pending, whether the implementation and the tests were made for that target. This is the part that protocol 9.2 leaves to a check by a person.
- 4 or more contract revisions, or 4 or more cases.
- The implementation of the tool. The Fs (`spec/features`) and the cases bound to them check the behavior of the tool. There is no check yet that compares the model's `Checks` with the verdict of the tool on the same input.

## When you change a rule

When you edit section 7 of `schema.md` or sections 5.4, 9.2 or 10 of `protocol.md`, do the following.

1. Before editing, run all cases in `cases.tsv`. A pass means only that the old rules still hold.
2. Transfer the changed rule to `Required`, `Checks`, `SpecChange`, `ImplMoves` and `ImplChange` in `spec/test/model/Cycles.tla`. Do not edit them to make the check pass. Transfer what the documents say. If you change `CasesOf`, change the table of cases in the script that checks the escape paths as well.
3. Edit a property only when the promise was changed on purpose. Leave the old and the new wording in this document.
4. If there is a defect that the new rule is meant to prevent, add a configuration `Broken*` with only that rule removed, and write the case and the property that has to break in `spec/test/model/cases.tsv`. Adding that case as an expectation of F-MODEL-002 or F-MODEL-004 is a spec change. If no property breaks, either a property is missing or the model does not contain the situation in which the defect shows.
5. Run all cases again.

If the changed rule is about something that the model does not represent (propagation between branches, changes waiting to be merged, the baseline of an RFC, the configuration), skip 2 and 4. Do 1 and 5 as they are. Instead, write that rule and the reason in "What the model does not look at" above. Whether to extend the model to include the rule is decided separately.
