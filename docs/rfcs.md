# RFC records

These are the RFCs of Cycles and its reference implementation. "This repository" in the text means the repository that holds the reference implementation. Paths under `src` and `scripts` also belong to that repository. What was decided during the design is written down here with a number. The `rfc` field of an F points to that number. When a decision changes, it is written under a new number that says which one it replaces. The RFCs were written in Korean and translated later. The F hashes in them belong to earlier, Korean revisions of the contracts, so they match none of the files in `spec/features`. The text output that RFC 25 quotes in Korean is given in English in the schema document.

An RFC is the grounds for creating, changing or retiring an F. A change to the protocol document that does not change an F goes in as a document change without an RFC, and the reason is left in the message of that commit. RFCs 1 to 17 also contain protocol decisions written before this distinction was made.

## RFC 1. An F is a contract written in YAML, and one file is a list of Fs

- An F consists of identity fields (`id`, `title`, `rfc`), contract fields (`description`, `expectations`, `scope`) and free fields (`examples`, `notes`, `links`).
- An expectation (`expectations`) states the input, the output and the name of the case that verifies them.
- How Fs are divided into files is up to the repository. Fs and files are not matched 1:1.
- An ID is unique in the whole repository, and a case name belongs to only one F.

## RFC 2. A revision of an F is pointed to by a hash of its content

- Git commit hashes are not used, because they change in a squash merge.
- The contract fields are normalized to make a hash that starts with `c1:sha256:`. Fs that differ only in notation get the same hash.
- The hash is not written down in the repository. It is computed when needed. There is no need to know from the hash which one is the latest.

## RFC 3. `scope` is a contract field

- If more or fewer modules are responsible, the contract is considered changed.

## RFC 4. Only pending Fs are written in the pending list

- An F that is not on the list is applied exactly as written.
- For an F on the list, the cases written in `guard` must pass. `guard` holds the cases of the last applied contract. If the F has never been applied, it is empty.
- There are 4 states: applied, "approved, not applied", gap open and awaiting retirement.

## RFC 5. Cases left broken are written in an exception list with expiry dates

- An entry states the F, the cases, the tracking issue, the expiry date and the reason.
- If a case on the exception list passes, the entry must be deleted. Once the expiry date has passed, it is a failure.

## RFC 6. The tool reads Fs and runs the tests bound to them

- That is all the tool does. It does not manage the progress of a project as a whole.
- The tool looks only at the content that is checked out now. It does not compare branches.
- The separation of spec changes and implementation changes, whether the pending list changed correctly, and the checking of configuration changes are rules that review upholds.
- The tool reports which cases failed, case by case.

## RFC 7. Tests are bound from the F

- Each expectation states a case name and a runner name. The command that the runner name points to is written in the configuration.
- The runner name is not a contract field. Changing the test tool is not a change of contract.
- The tool groups the cases by runner and calls each runner once. If the command fails, it runs the cases of that runner again one at a time to find the ones that failed.
- There is also a mode that runs the cases one at a time from the start, because a name that matches no test does not show when cases run as a group.
- The tool does not read the result format of the test framework. It looks only at the exit code of the command.

## RFC 8. Without a configuration file, the defaults are used

- The configuration is kept in `.cyclesrc` at the repository root. If it is missing, the tool reads from the default paths.
- Runners have no default.

## RFC 9. This repository checks itself with its own Fs

- The behavior of this tool is written as Fs, and once the implementation is finished, this repository is checked with this tool.
- The implementation language is TypeScript. Node runs `.ts` directly.

## RFC 10. The tool checks that a case exists as a real test

- A runner may list the paths of the files that hold its tests. The tool checks whether the names of the cases that must pass appear literally in those files.
- This method does not need to know which test framework is used. It prevents a case with a wrong name from passing in a test framework that ends in success even when no test matched.
- Cases that are not required yet (those newly written by an F on the pending list) are not checked. Whether the runner of such a case is in the configuration is not checked either. The configuration is not an F file, so it cannot go into a spec change, and it must be possible to add an F that uses a new runner with a spec change alone.
- A runner without paths is not checked, because there are also runners whose test files are not in the repository.

## RFC 11. The contracts state which inputs allow no verdict and which values the output has

- An unreadable input is not a failure. It is something on which no verdict can be given.
- The format check is as strict as the schema document says.
- Every command accepts `--format json`. States are given as fixed English values.
- Case names are not repeated within a guard. The upper limit for expiry dates of exceptions has a range.
- Reading from the default paths when there is no configuration file and runners having no default both hold at once. If there is an F that points to a runner, the check cannot pass without a configuration.

## RFC 12. Model checking is bound to Fs too

- The properties that the rules of the protocol must keep are written as Fs, and TLA+ model checks serve as their cases.
- The model checks can be run one case at a time and are bound with one runner. This repository confirms that the way of binding is the same even when the kind of runner differs.
- The cases are kept in `spec/test`.

## RFC 13. The classifier of a runner may report the failed cases

- When a command that ran cases as a group fails, it has to be known which cases failed. Running them again one at a time is slow for a runner in which a single case is expensive.
- A classifier command may be attached to a runner. The classifier prints the names of the failed cases, one per line. Reading the result format of the test framework is the classifier's job, and the tool reads only the names.
- If the classifier's answer cannot be used (there is no answer, it contains a name that is not in the group, or the classifier fails), the cases are run again one at a time. The same goes for a runner without a classifier.
- The classifier is kept outside the tool. When the test framework changes, only the classifier is replaced.

## RFC 14. Select which runner to run, and print the pending list entry

- Runners differ in how long they take and which environment they need. A runner can be selected so that only its cases run.
- A spec change that changes a contract has to copy the cases from before the change into the pending list. The tool prints that entry from the F that is checked out now. It is run before the F is edited.
- The tool only prints the entry. Whether the pending list changed correctly is still looked at in review.

## RFC 15. In this repository, areas of responsibility are written as paths from the repository root

- What a name in `scope` refers to is up to the repository. The tool does not interpret the names and only includes them in the F hash.
- This repository writes them as paths. With only a name such as `parse`, a reader cannot tell which directory is meant.
- The tool does not check whether the paths really exist.

## RFC 16. The configuration file is named `cycles.yaml`

- This replaces `.cyclesrc`, which RFC 8 decided on. That name does not tell that the content is YAML.
- The format stays YAML. It is the same format as that of the Fs, the pending list and the exception list, it allows comments, and a long command can be written over several lines.
- A file with the old name is not read.

## RFC 17. Running in the environments stated as supported is made a contract

- This tool states that it runs on Node 24.12 or later, and the CI of those who use it may be Linux. Development has so far been done only on one version on one machine.
- The behavior does not change. Cases are added that check a promise already written down. A change that only strengthens verification is also handled with an RFC.
- The cases run all of the tool's cases in a container. The output of that run tells which case broke.
- If the host already is that environment, the runner skips the run, because the tool's cases are running in that environment in the same run.

## RFC 18. F files hold the applied contracts, and the pending list holds the targets

This replaces RFC 4. It also replaces the clause of RFC 11 on duplicates in a guard and the part of RFC 14 that prints the pending list entry. The rest of RFC 14, selecting which runner to run, stays as it is.

### Affected Fs and baselines

| F             | Applied F hash that is the baseline                                          | Status in the pending list |
| ------------- | ---------------------------------------------------------------------------- | -------------------------- |
| F-CLI-001     | `c1:sha256:07216d443d9daabbeb3345d4e6f21363768d5244790f8d27de151940d5b2dd12` | No target                  |
| F-FEATURE-003 | `c1:sha256:6d176fa64bdaf85ce4e84406df507f7b2a2ee41dc4d1227a73609048971df966` | No target                  |
| F-GUARD-001   | `c1:sha256:927090b566fdf3c61d76dbd5d805d38c03838ea6befc00f1afdde719a1f9d0fa` | No target                  |
| F-HASH-001    | `c1:sha256:3c46221169b6a2c67ace07e155dc1881e4e37992cf4021005181b006ac377b43` | No target                  |
| F-MODEL-001   | `c1:sha256:91467147dcedbe0709771dc52da354307c28706cf265a48ab234e441bd5a2913` | No target                  |
| F-MODEL-002   | `c1:sha256:74ea3cfa9ec2e6df542cecdf2cc0989f6725f05aa6154e4bb9ab94f40a0dbf34` | No target                  |
| F-MODEL-003   | `c1:sha256:883ce120a2f2be0a3f7b38dc37cf26e5190cfdf92ec0c04299a281b659485dcd` | No target                  |
| F-PENDING-001 | `c1:sha256:95c7d005aaa61e7c15a4e0bea6fc5cd5150138cc4ddfdb117be7083d5d55fc7a` | No target                  |

F-GUARD-001 is retired. The contracts of the others change. F-PENDING-002, F-PENDING-003, F-PENDING-004 and F-MODEL-004 are new Fs. An F with many expectations is split so that those with different meanings are written separately.

### Why change

At present the F files hold the approved targets, and the pending list holds the case names of the last applied contract (the guard). Using it showed the following.

- When a contract is changed, the input and output of the old contract disappear from the F file. While the gap is open, "the behavior that is guaranteed now" cannot be read in writing.
- Every time a contract is changed, the old cases and runners have to be copied into the guard. If they are written wrongly, the tool does not know.
- To find out "what is guaranteed now", one has to read the F files and the pending list together and work it out from the state table.

### What it changes to

- The F files (`spec/features`) hold the contracts that the code keeps now. All cases written here must pass. Only cases on the exception list are left out.
- The pending list (`spec/pending.yaml`) holds what is approved but not yet implemented. `features` is the list of the Fs that are targets, in the same shape as an F in an F file. `retire` is the list of the IDs of the Fs to retire. Both keys may be omitted. If the file is missing, is empty or is `{}`, there is nothing on the list. The tool does not run the cases written in a target.
- An ID on the pending list has a placeholder in the F file. The placeholder is `pending: true`. `pending` is written only on an F in an F file, and its only value is `true`. On an F without a placeholder, `pending` is not written. It is not written on a target.
  - For a new F, the F file has only `id` and `pending: true`. The contract is only in the target on the pending list.
  - For an F to change or to retire, the contract in the F file stays as it is and `pending: true` is added. This is because that contract must be kept until the promotion or the retirement cleanup is finished.
- Promotion is moving the target into the F file. `pending: true` is deleted in the move.

The state is a value that is reported. A combination that is not in this table is a structure error.

| F file                             | Pending list  | State                 |
| ---------------------------------- | ------------- | --------------------- |
| Has a contract and no `pending`    | Not there     | Applied               |
| Has only `id` and `pending: true`  | In `features` | Approved, not applied |
| Has a contract and `pending: true` | In `features` | Gap open              |
| Has a contract and `pending: true` | In `retire`   | Awaiting retirement   |

### What each kind of change can do

A change that adds or edits a target or a retirement request on the pending list, or removes one without promotion or retirement cleanup, is a spec change. A spec change changes only the pending list and the placeholders in the F files (`id` and `pending: true`). It does not change the contracts written in the F files, nor the set of IDs that have a contract.

| Current state         | What a spec change can do                                   | State afterwards      |
| --------------------- | ----------------------------------------------------------- | --------------------- |
| None                  | Add the target and the placeholder of a new F               | Approved, not applied |
| Approved, not applied | Edit the target                                             | Approved, not applied |
| Approved, not applied | Remove the target and the placeholder (withdraw)            | None                  |
| Applied               | Add a target and add `pending: true`                        | Gap open              |
| Applied               | Put it into `retire` and add `pending: true`                | Awaiting retirement   |
| Gap open              | Edit the target                                             | Gap open              |
| Gap open              | Remove the target and `pending: true` (withdraw)            | Applied               |
| Gap open              | Remove the target and put it into `retire`                  | Awaiting retirement   |
| Awaiting retirement   | Remove it from `retire` and remove `pending: true` (cancel) | Applied               |
| Awaiting retirement   | Remove it from `retire` and add a target                    | Gap open              |

Every other change is an implementation change. The only ways for an implementation change to change a contract in an F file or the pending list are promotion and retirement cleanup. Taking an entry off the pending list as part of promotion or retirement cleanup belongs to the implementation change.

| Current state         | What an implementation change can do                                                              | State afterwards |
| --------------------- | ------------------------------------------------------------------------------------------------- | ---------------- |
| Approved, not applied | Promotion. Replace the placeholder in the F file with the target and take it off the pending list | Applied          |
| Gap open              | Promotion. Replace that F in the F file with the target and take it off the pending list          | Applied          |
| Awaiting retirement   | Retirement cleanup. Delete that F from the F file and remove it from `retire`                     | None             |

- The F hash of a promoted F is the same as the F hash of the target before the move.
- An implementation change does not add or edit a target or a retirement request, and does not remove one without promotion or retirement cleanup. It also does not touch the targets and retirement requests of any F that it does not promote or clean up.
- No exception entry for an F that is promoted is left behind.
- IDs never change. The ID of a retired F is not used again.
- The title, the RFC numbers and the free fields in an F file may be edited directly in any change. Only the contract fields go through promotion. For a change that changes a runner name, whether it is a spec change or an implementation change, the reviewer of that change request checks that the same tests run.
- The rules above do not apply to a change request that brings the current tip of the integration branch, unmodified, to another branch. The changes in it were reviewed one by one when they entered the integration branch. The rules apply as usual to a change request that brings an older point or only a part.

These rules need a comparison of the state before and after a change, so review upholds them. Review compares `cycles hash` (applied contracts) and `cycles hash --pending` (targets) before and after. Even if the hashes are the same, the hash cannot tell whether the cases really verify the new input and output. As now, implementation review checks that the target being promoted is the same as the contract that the implementation and the tests were made for.

### What the tool checks at a single point in time

- The Fs in the F files and the targets on the pending list match the format. A target has the same format as an F, and `runner` is required there too. The top level of the pending list is a map that has only `features` and `retire`, or it is empty. The values of both keys are lists.
- An F that is only a placeholder has only `id` and `pending: true`.
- The placeholders in the F files and the pending list match. An ID with `pending: true` is in `features` or `retire`. An ID in `features` or `retire` is in an F file with `pending: true`. An F that is only a placeholder is in `features`. An ID in `retire` is that of an F that has a contract.
- IDs are not repeated within the F files. They are not repeated within `features`. They are not repeated within `retire`. One ID is not in both `features` and `retire`.
- The F hash of a target differs from the F hash of the same ID in the F files. If they are the same, it is a target that changes nothing. To edit only the title, the RFC numbers or a runner name, edit them directly in the F file.
- Case names are not repeated within one F. The same holds within a target.
- A case name belongs to only one ID. This is checked once on the current F files and once on the state after the whole pending list has been applied. That later state is the F files with the Fs in `retire` removed and the F of each ID that has a target replaced by the target. A duplicate in the current F files is a failure even if a target would resolve it.
- Whether the runner is in the configuration and whether the case name is in the `files` of the runner are checked only for the cases in the F files. A runner without `files` is not checked, as now. The cases of a target are not looked at.
- The cases in the F files pass. A case on the exception list must be a case in the F files, must really fail and must be within its expiry date.

### When Fs have to be promoted together

Targets that move cases between Fs sometimes cannot be promoted separately. If A has x and B has y, and the targets are y for A and x for B, then promoting only one of them makes x or y belong to two Fs, and the tool fails. Such targets are promoted together in one implementation change. When A is retired and a new B takes over the cases of A, the retirement cleanup and the promotion are also done together. The current scheme could not express such a move.

The same goes for a move in only one direction. If A has x and a, and B has b, and the target of A has a while the target of B has x and b, then promoting only A first causes no duplicate case, and the tool passes. But until B is promoted, x is in no applied contract and does not run. That is why there is a rule. If a case moves from its current F to the target of another F, the promotion or retirement cleanup of the F that gives it up and the promotion of the F that receives it happen in the same implementation change. This can only be seen by looking at the state before and after the change, so implementation review checks it.

### Baselines of parallel RFCs

An RFC states a baseline for each affected F. The baseline is the applied F hash and the status of that ID in the pending list (the F hash of the target, no target, or awaiting retirement). The reviewer of the spec change compares it with the current values on the target branch before merging. If two RFCs put a target on the list for the same ID and both go in, the ID is repeated within `features` and the tool fails.

### What is lost

In the current scheme, when an implementation change deleted an entry from the pending list, the target of that F at once became the cases that must pass. Deleting an entry was the same as asking for verification. In the new scheme, if only the target is removed, it no longer matches the placeholder in the F file, and the tool fails. Removal by mistake is caught here. Deleting the target together with the placeholder is deliberately removing something approved, and the tool does not prevent it. Review and the repository's protection rules deal with such a change.

### Commands

- `cycles hash` prints the IDs and F hashes of the Fs in the F files that have a contract. If an ID is given, it prints only that F. If that ID has no applied contract, the exit code is 2.
- `cycles hash --pending` prints the IDs and F hashes of the targets, and prints the IDs to retire together with the word `retire`. With `--format json` it is a document that has `features` (`id` and `hash` for each target) and `retire` (a list of IDs). If an ID is given, it prints only that one. If that ID is not on the pending list, the exit code is 2.
- `cycles test` reports a state for each ID. If the ID of an F that is only a placeholder is given, it reports that state and runs no cases. In JSON, the keys `hash` and `target` are always there for each ID. `hash` is the applied F hash, and it is `null` if there is no applied contract. `target` is the F hash of the target, and it is `null` if there is no target.
- `cycles guard` is removed. There is no guard to copy any more. If that command is given, it is treated as a command that does not exist.

## RFC 19. An F may state related Fs

### Affected Fs and baselines

F-RELATED-001 is a new F. The contracts of other Fs do not change.

### Why add it

Behavior in which several features are intertwined is written as one F of its own. A case belongs to only one F, so the cases do not show which Fs that F is intertwined with. `scope` answers "for edits to which code does this F have to be looked at?", but it does not answer "which Fs have to be looked at together when this F is changed?".

### What is added

- An F has a free field `related`. It is a list of the IDs of related Fs. It may be omitted, and it may be an empty list.
- It is not part of the contract. It does not go into the F hash.
- The direction is one-way. That A states B does not mean that B has to state A.
- An F that is only a placeholder has only `id` and `pending: true`, so `related` is not written on it.

### What the tool checks at a single point in time

- Format: `related` is a list of values that have the form of an F ID. An F does not state its own ID. It does not state the same ID twice. This is checked for both the Fs in the F files and the targets on the pending list.
- Whether the ID exists: an ID stated by an F in an F file must be in the F files. Both an F that has a contract and an F that is only a placeholder will do.
- Whether an ID stated by a target on the pending list is in the F files is not checked. A target is a contract that is not applied yet, and it is checked from the time it enters the F file through promotion.

The tool does not give notice when a related F has changed.

### Who edits it

- The `related` written on an F in an F file may be edited directly in any change, like the other free fields.
- The `related` written in a target on the pending list is part of the target. Editing a target is a spec change (RFC 18).
- At promotion, the `related` of the applied F and that of the target may differ. This happens when the `related` of the applied F was edited directly after the target was put on the list. The change that promotes decides the `related` of the promoted F. It starts from what is written in the target and adds the references that were only in the applied F if they are still right. `related` does not go into the F hash, so this does not conflict with the rule that the hash of the promoted F is the same as the hash of the target. Implementation review looks at whether any reference was left out.
- When a retirement cleanup deletes an F, or a spec change withdraws the target and the placeholder of a new F, any `related` in the F files that states that ID becomes a structure error. The change that deletes it also fixes that `related`. It is a free field, so it can be edited in an implementation change as well as in a spec change. The tool does not look at references written in a target, so they are not caught, and they are put in order when that target is promoted.
- An ID cannot be changed (RFC 18). If an F is retired and a new F is created in order to change the name, any `related` that states the old ID is fixed by hand too.

## RFC 20. Split Fs that hold several behaviors into one F per behavior

### Affected Fs and baselines

| F             | Applied F hash that is the baseline                                          | Status in the pending list |
| ------------- | ---------------------------------------------------------------------------- | -------------------------- |
| F-CLI-001     | `c1:sha256:b14aa0c9b5d0b153130d7b3e76879461562375930aec4fe4109dcb101056c9cd` | No target                  |
| F-FEATURE-003 | `c1:sha256:756c9f83c64a5ab8f622e70366f2b1b8dee3aca560afc8768e15a1d515262f1f` | No target                  |
| F-HASH-001    | `c1:sha256:bf77492063c7bd14691aac1fcaa6e1606443a7c5fa0799122cc398523b83d1b6` | No target                  |
| F-RELATED-001 | `c1:sha256:b8e3b51d0c8c18e3e8f15f2d948cc8550d13a7e6b3a5e1900b67dd3f990efe6f` | No target                  |
| F-RUN-001     | `c1:sha256:3fd6b884c51c4f922b624919feaa038c774281a33a7d29d79897a6d48368019d` | No target                  |
| F-RUN-002     | `c1:sha256:d5707eb0ff69a38747e6e1e4a1c8cc6320c4e6ce87007ad290df22fa8d39f63c` | No target                  |

F-FEATURE-004, F-HASH-002, F-HASH-003, F-RELATED-002 and F-RUN-003 are new Fs. The behavior of the tool does not change. Cases are moved between Fs, and the description and the area of responsibility of each F are fitted to the cases of that F.

### Why split

The repository maintainer asked for it. Large Fs are split for the sake of project management, and if a scenario in which several Fs interlock is needed, it is taken out into a separate F.

If one F holds several behaviors, then changing just one of them opens a gap for the whole F, and tickets and review deal with unrelated cases as well. The description also ends up mixing several behaviors in one paragraph.

### Criteria for splitting

- One F looks at one behavior of its own. Behaviors that can change separately get separate Fs.
- A scenario that holds only when the behaviors of several Fs interlock is written separately as one F, and `related` states the Fs it spans.
- Several instances of one rule are not split.

### What is split

| Current F     | Behavior that stays                                                                    | Cases that move and the F that receives them                                                                                                 |
| ------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| F-HASH-001    | Computing the F hash                                                                   | Selecting IDs in `cycles hash` and its output go to the new F-HASH-002, `cycles hash --pending` to the new F-HASH-003                        |
| F-RELATED-001 | The format of `related`, and that it does not go into the F hash                       | Whether the IDs stated in `related` are in the F files goes to the new F-RELATED-002                                                         |
| F-FEATURE-003 | The runner name of an expectation and the runners in the configuration                 | Whether the case name is in the test files of the runner goes to the new F-FEATURE-004                                                       |
| F-RUN-001     | Running cases grouped by runner, and running them again one at a time to find failures | The classifier goes to the new F-RUN-003                                                                                                     |
| F-CLI-001     | Exit codes and output format                                                           | The case that gives `cycles test` the ID of an F that is only a placeholder goes to F-RUN-002, which is about running what is selected by ID |

F-HASH-003 is behavior in which computing the hash, the output of `cycles hash` and the format of the pending list interlock, so its `related` states F-HASH-001, F-HASH-002 and F-PENDING-002. F-RUN-003 holds the relation between `--each` and the classifier, so it states F-RUN-001 and F-RUN-002.

### What is not split

- F-MODEL-002 and F-MODEL-004 are instances of one behavior: "if one rule is left out, the property that the rule kept breaks".
- F-PENDING-004 is one rule: a case belongs to only one F, both now and after the whole pending list has been applied.
- F-FEATURE-001 and F-EXCEPT-001 also look at one behavior each.

### Promotion

Cases move from current Fs to the targets of other Fs, so the 6 affected Fs and the 5 new Fs are promoted together in one implementation change. The test code and the case names do not change.

The verification criteria are as follows. For all expectations, paired by case name before and after the split, `input`, `output`, `case` and `runner` are each the same. The number of cases is the same, and no case has disappeared or belongs to two Fs. The F hashes of the 11 promoted Fs are the same as the F hashes of their targets before promotion.

## RFC 21. If the F directory is missing, give no verdict

### Affected Fs and baselines

| F         | Applied F hash that is the baseline                                          | Status in the pending list |
| --------- | ---------------------------------------------------------------------------- | -------------------------- |
| F-CLI-001 | `c1:sha256:af64d735ea2595526f7e6806a99a012f7d0f595e8e5f7d678e936516a214c5bc` | No target                  |

### Why change

This was found while the mutation tests were being strengthened. If the directory that `paths.features` points to does not exist, the tool treats it as having read 0 Fs and ends `check`, `test` and `hash` all with exit code 0. If a path is written wrongly in the configuration, not a single case runs and it looks like a pass. For the pending list and the exception list it was decided that a missing file is an empty list, but it was not decided what happens when the F directory is missing.

### What changes

- If the directory that `paths.features` points to does not exist, the tool gives no verdict and ends with exit code 2. It reports the missing path. This is the same as when the path is a file. It is also the same when there is no configuration file and the default (`spec/features`) is used.
- If the directory exists, it is read as 0 Fs even if there is not a single `*.yaml` in it. A repository that is adopting Cycles for the first time is like that.
- For the pending list and the exception list, a missing file is an empty list, as now.

- A symbolic link that points to a directory is read as a directory. A broken link is the same as a missing directory. A directory without read permission is an unreadable input, as now, so the exit code is 2.

F-CLI-001 gets an expectation for this situation, and the missing F directory is added to "no verdict can be given" in its description. The same content goes into the description of `paths.features` and the description of exit code 2 in `docs/schema.md`. The rules that the model looks at (section 7 of `docs/schema.md`) do not change.

### Options not chosen

- Read it as 0 Fs, as now. A repository with a wrongly written path looks like a pass.
- Report the missing directory as a structure problem and end with exit code 1. A structure problem means that the content of the Fs and lists that were read is wrong, while having nowhere to read from means that no verdict can be given. When the path is a file the tool already ends with 2, so this is made to match.
- Give no verdict for an empty directory either. A repository adopting Cycles for the first time could then not put in the configuration and the gate before it writes Fs.

### Verification criteria

In a repository without a pending list and an exception list, when `paths.features` in the configuration points to a directory that does not exist, and when there is no configuration file and `spec/features` does not exist, `check`, `test` and `hash` all end with exit code 2, standard output is empty, and the path appears on standard error. If the directory exists and there is no `*.yaml`, all three commands end with 0 and `check` reports that it read 0 Fs. The F hash of the promoted F-CLI-001 is the same as the F hash of the target.

## RFC 22. See how Fs are related with `cycles relate`

### Affected Fs and baselines

F-RELATED-003 is a new F. The contracts of other Fs do not change.

### Why add it

The repository maintainer asked for it. `related` is scattered over the F files, so to see what one F references and what references it, one has to search through all the files. This is needed to find the Fs to look at together when changing an F, and to know in advance, when retiring or deleting an F, how many `related` have to be fixed along with it.

### What is added

- There is a command `cycles relate <F-ID>`. It takes one ID.
- It prints the F itself, the Fs that this F states in `related`, and the Fs that state this F in `related`, together with their states.
- It looks only at the Fs in the F files. It does not look at the `related` stated by targets on the pending list. This is the same as S11, which does not look at references before promotion.
- It shows only one step. It does not follow the Fs that a referenced F references in turn. That is why the result comes to an end even if there is a cycle in `related`.
- An F that is only a placeholder and an F that is awaiting retirement can be selected too. An F that is only a placeholder has no `related` written on it, so there is no F that it references, but there may be Fs that reference it. An F that is awaiting retirement keeps its contract and its `related` as they are until the retirement cleanup.
- If there are structure problems, it does not print relations. Like `test` and `hash`, it reports the problems in the same format as `cycles check` and ends with exit code 1. This judgement is made before the ID is selected.
- If there are no structure problems but an ID that is not in the F files is given, or no ID or two or more IDs are given, it gives no verdict and ends with exit code 2.
- With `--format json`, it outputs a single document.

The tool only reads. It does not judge whether a relation is right, and it does not edit files.

### Options not chosen

- Show only the direction in which the F references others. The `related` to fix along with a retirement are on the side that references the F, so this could not be used for that purpose.
- Follow the referenced Fs all the way and show them. A relation is only a one-way hint, and following it across several steps only makes the result larger.

### Verification criteria

In a repository where A states B, C states A and B states D, `cycles relate A` prints A, B, which A references, and C, which references A, and does not print D. An F that is only a placeholder and an F that is awaiting retirement can also be selected, with their states. The `related` stated by targets on the pending list are not in the result. If there are structure problems, the exit code is 1, and after that, an ID that does not exist gives exit code 2. The JSON has the ID and the state, the list of the Fs it references and the list of the Fs that reference it, and if there are no relations, both lists are empty.

## RFC 23. Put the structure check that commands have in common into one F

### Affected Fs and baselines

F-CLI-002 is a new F. F-RELATED-003 was approved with RFC 22 and is not applied yet. It has no applied contract, so there is no baseline hash, and the F hash of the target is `c1:sha256:ae372947f9a55485ca41c00c017c769b8a78c5dd480c03de36adde42fc704e38`.

### Why change

The repository maintainer asked for it. F-RELATED-003 has grown to 7 cases. One of them, "if there are structure problems, it reports the problems before the ID is selected and ends with exit code 1", is behavior that `cycles test` and `cycles hash` have in exactly the same way. If it is written separately in an F for each command, the same case is attached to another F every time a command is added. At present there is no case in any F that looks at this behavior of `test` and `hash`.

### What changes

- The new F-CLI-002 states this behavior. One case looks at `cycles test`, `cycles hash` and `cycles relate`. When a command is added, the command is added to the input of that expectation.
- `relate_reports_structure_problems` is removed from the target of F-RELATED-003. What relate shows and the check of the arguments of relate stay.
- The expectation that the exit code is 2 when an ID that does not exist is given stays in F-RELATED-003. `test` and `hash` also have that expectation in their own Fs (F-RUN-002, F-HASH-002). That only one ID is accepted is a rule of relate alone.
- F-CLI-002 is promoted together with F-RELATED-003 when `relate` is implemented. Until then it is approved, not applied.

### Options not chosen

- Leave it as it is. The same case is attached for every command.
- Move the expectation for an ID that does not exist into the common F as well. That would change the contracts of F-RUN-002 and F-HASH-002, which are already applied, and open a gap for those Fs. It goes beyond the scope of this work.

### Verification criteria

In the target of F-RELATED-003, the contract fields (description, expectations, scope) are the same as in the target of RFC 22 except that one case is gone, and 23 is added to `rfc`. The case of F-CLI-002 looks at a repository in which Fs with the same ID are in two files, and checks that `test`, `hash` and `relate` end with exit code 1 and report the problems in the same format as `check` in all of these situations: an ID that exists, an ID that does not exist, and `--format json`.

## RFC 24. Call `pending: true` in F files the pending marker

### Affected Fs and baselines

| F             | Applied F hash that is the baseline                                          | Status in the pending list |
| ------------- | ---------------------------------------------------------------------------- | -------------------------- |
| F-HASH-002    | `c1:sha256:c9aeca3b17b55be2b729d3473f354d0fe9b9f6b097a47157f46fe4d5426faa9a` | No target                  |
| F-MODEL-001   | `c1:sha256:cd32d043d4d553a1ad5a37236ac7f046a2c10cef21d6db7342da0ad7991ba4f8` | No target                  |
| F-MODEL-002   | `c1:sha256:2eac0f67d4aa6f0242ab1504b307e3004ab078fc2442f61ea156c52a8004c3ed` | No target                  |
| F-PENDING-002 | `c1:sha256:3b40dd27f0ecf16fece388e9c9296bd753e83318c5f96bb9f65a74345a816b57` | No target                  |
| F-PENDING-003 | `c1:sha256:ad55f99298558a3ddaa27ad1e0fe09f38cdc919072a4a768a29136d0885b448b` | No target                  |
| F-RELATED-002 | `c1:sha256:97647caf3ea7ab5ae233f1bb547914ef7aae7ad4b5304de57ca84890124b026c` | No target                  |
| F-RELATED-003 | `c1:sha256:d5868b8dee09520c64443e1bb35f236f22d3a4ac83eb595c730bd8af24ac8778` | No target                  |
| F-RUN-002     | `c1:sha256:16f7337f834eea8d483d14116893dcf29aa6fde6ccc1a5332ddbf6665a73abf4` | No target                  |

The behavior of the tool does not change. Only words in the contract fields change.

### Why change

The repository maintainer asked for it. Until now, the `pending: true` written in F files has been called "자리" ("placeholder"). In uses such as "자리만 잡은 F" ("an F that is only a placeholder") and "자리를 표시한다" ("marks the placeholder"), it is hard for a first-time reader to tell what it refers to, and it also gets mixed up with "자리" ("place") used in its ordinary sense, as in "명령의 `{cases}` 자리" ("the place of `{cases}` in the command"). What this marker does is tell in the F file that the ID is on the pending list, so the name is made to say that.

### What changes

- The `pending: true` in F files is called **"전환 표시"** ("pending marker"). The file format and the key name (`pending`) stay as they are.
- "자리만 잡은 F" ("an F that is only a placeholder") is written as "전환 표시만 있는 F" ("an F that has only the pending marker"), "F 파일의 자리" ("the placeholder in the F file") as "F 파일의 전환 표시" ("the pending marker in the F file"), and "자리를 더한다·남긴다·지운다" ("adds, leaves, deletes the placeholder") as "전환 표시를 더한다·남긴다·지운다" ("adds, leaves, deletes the pending marker").
- The 8 Fs in the table above have this word in their contract fields (description, expectations), so targets are put on the pending list for them. For F-PENDING-003 the title changes too. The other fields and the case names stay as they are.
- "자리" ("place") used in its ordinary sense, as in "명령의 `{cases}` 자리" ("the place of `{cases}` in the command"), does not change. This applies to such wording in F-RUN-001 and F-RUN-002.
- The text of approved RFCs is not edited. "자리" ("placeholder") left in the RFCs before this one is the wording of that time.
- The implementation change also changes the same word in the protocol document, the schema document, the model checking document, the code comments and the names of unit tests. The same goes for the guide site.

### Options not chosen

- Change the key name (`pending` to another name). The F files of every repository and the tool would have to change, while what is hard to read is not the key but the Korean word that it is called by.
- Use a different word only on the guide site. It would differ from the word in the documents and the Fs, and people who come from the site to the repository would meet the same thing under two names.
- Use another word such as "예약" ("reservation") or "보류 표시" ("on-hold marker"). This marker does not postpone or hold back anything. It tells that the ID is on the pending list, and the choice went to the word that belongs to the same family as "전환 목록" ("pending list") and "전환 중" ("pending").

### Verification criteria

Compared with the applied Fs, the only things that changed in the 8 targets are the words that this RFC names. The other characters of the contract fields, the number and order of the expectations, the case names, the runners and the scope are the same. The F hash of a promoted F is the same as the F hash of the target before promotion. After the promotion, no "자리" ("placeholder") in this sense remains in `docs/protocol.md`, `docs/schema.md`, `docs/verification.md` and `src` (the text of earlier RFCs is left out).

## RFC 25. Fix translated-sounding and unfamiliar wording in contract fields

### Affected Fs and baselines

| F             | Applied F hash that is the baseline                                          | Pending list entry |
| ------------- | ---------------------------------------------------------------------------- | ------------------ |
| F-FEATURE-003 | `c1:sha256:ac9b4430f585dd05581409db534c7dfc1a732e1bc30bcec8eed446a8d7a2cad3` | No target          |
| F-FEATURE-004 | `c1:sha256:466c96fb6999d9475047ea6a77a736eed149ec29fe984c09e5ac535722876264` | No target          |
| F-MODEL-001   | `c1:sha256:9f72a15b4ca089d10627d4e6f3460f52fbb13a229f102452fd599b094554f6ff` | No target          |
| F-MODEL-003   | `c1:sha256:7be067922a14e206eaa8c4c517b29201b6d370cf1549359f8a76427058477667` | No target          |
| F-PENDING-001 | `c1:sha256:aa34c6523512e5c7c3435c269e8397b59d7531940a6d231b5e2495dc026aab1e` | No target          |
| F-RELATED-002 | `c1:sha256:0c2a800fbdda99633509dede4b98c8637587f3c71d8778524ba2734e96bf91b7` | No target          |
| F-RELATED-003 | `c1:sha256:1e131b2d4e9a6996631356f37a854f2029dfe0879842a6262509cd0a91834550` | No target          |
| F-RUN-001     | `c1:sha256:4a480cb19200b2e468d60d1f038d96c0f972ba4072332fd61558b71c8137e0fc` | No target          |

The behavior of the tool does not change. Only the wording of the contract fields changes. For F-RELATED-002 and F-MODEL-003 the title changes too.

### Why change

The wording was reviewed while these documents were being moved to another repository. Two kinds of wording appeared in several documents. One is expressions that carry over the sentence structure of English: "적은" ("that wrote") with an inanimate subject, the passive "가리켜지는" ("that is pointed to"), and "~한다고 하자" ("suppose that"). The other is unfamiliar words made up in an attempt to avoid common ones: "잇는 글자" ("joining character"), "닿다" ("touch") and "빠져나갈 길" ("a way to get out"). The documents, the comments and the output wording were fixed in an implementation change. The same words are in contract fields too, and if they were left there, the documents and the Fs would call the same thing by different words.

### What changes

- "적은" ("that wrote") with an inanimate subject is written as "~에 적힌" ("written in"). "목표가 적은 케이스" ("cases that the target wrote") becomes "목표에 적힌 케이스" ("cases written in the target"), and "F가 적은 케이스" ("cases that the F wrote") becomes "F에 적힌 케이스" ("cases written in the F"). For an F that states another F through `related`, the wording is "`related`로 가리키는" ("that it references through `related`").
- The passives "가리켜지는 쪽" ("the side that is pointed to") and "가리켜지는 F의 목록" ("the list of Fs that are pointed to") are written as "A를 가리키는 쪽" ("the side that references A") and "이 F를 가리키는 F의 목록" ("the list of Fs that reference this F"). The text output of `cycles relate` already prints "이 F가 가리키는 F" ("Fs this F references") and "이 F를 가리키는 F" ("Fs that reference this F").
- "잇는 글자" ("joining character"), which refers to the `join` of a runner, is written as "구분자" ("separator").
- In model checking, "닿다" ("touch") is written as "도달하다" ("reach"), and "빠져나갈 길" ("a way to get out") as "탈출 경로" ("escape path"). The output of `scripts/escape.ts` and `docs/verification.md` use the same words.
- In the description of F-MODEL-001, the supposition that starts with "~한다고 하자" ("suppose that") is changed to "다음 두 규칙을 지키면 …" ("if the following two rules are kept, …"). The content of the rules and the properties stays as it is.
- The other fields, the case names, the runners and the scope stay as they are.
- The text of approved RFCs is not edited. The words left in the RFCs before this one are the wording of that time.

### Alternatives considered

- Leave the contract fields as they are and fix only the documents. The documents and the Fs would then call the same thing by two words. This was not chosen for the same reason for which RFC 24 changed "자리" ("placeholder") to "전환 표시" ("pending marker").
- Split this into one RFC per F. The reason for the change and the verification criteria are the same, so it was combined into one.

### Verification criteria

Compared with the applied Fs, the only things that changed in the 8 targets are the wording that this RFC names, `rfc` and the titles. The number and order of the expectations, the case names, the runners and the scope are the same. The F hash of a promoted F is the same as the F hash of the target before promotion. After the promotion, "잇는 글자" ("joining character"), "가리켜지는" ("that is pointed to"), "닿을" ("that will touch") and "빠져나갈 길" ("a way to get out") do not remain in `spec/features`.
