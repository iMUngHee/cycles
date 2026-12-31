# The Cycles Protocol

Status: draft. The exact file formats are in the [schema document](schema.md), the precedents for each rule in [prior art](prior-art.md), and the way the combination of rules was checked in [model checking](verification.md).

Cycles is a development methodology for teams whose code is written by agents. Instead of lines of code, people review the behavior that the system will keep, and tests check that it is kept. The name is plural because there are two review cycles.

- **Spec review cycle**: approves what to guarantee.
- **Implementation review cycle**: verifies that the guarantee was kept.

This document covers only the rules that must be the same in every repository. What may differ from one repository to another is listed separately in [section 12](#12-what-repository-policy-decides). How to use the CLI that checks the rules is covered in a separate document.

## 1. Principles

1. Approval comes before implementation. Implement after the expected behavior is agreed on.
2. Spec and implementation do not change together in the same change request.
3. The tests of an applied contract do not break. If they have to break, that fact is approved and recorded.
4. The remaining work is derived from the contents of the repository, not from a status value that people update.
5. Contracts cover only behavior at the level that people need to know. Ordinary unit tests and E2E tests take care of all other behavior.

## 2. Terms

| Term                  | Meaning                                                                                                                                                                            |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Original request      | The request that says a change is needed, with its first context: a meeting, an issue, an inquiry, an incident report and so on                                                    |
| RFC                   | A proposal that says which policy changes and why                                                                                                                                  |
| F                     | A feature contract: one behavior that the system has committed to keep. It is written in a YAML file in the repository                                                             |
| Contract fields       | The fields that make up the content of the contract in an F: description, expected input and output, names of required cases, scope                                                |
| F hash                | A hash computed from the content of the contract fields. It is used to compare whether two Fs are the same contract, and to point to a revision of an F from an RFC or a ticket    |
| Required case         | A test, one for each expected input and output of an F. Its name is written in the F                                                                                               |
| Target                | A contract that is approved but not yet implemented. It is in the pending list                                                                                                     |
| Pending list          | The file that holds the targets and the IDs of the Fs to retire. An ID on this list has a pending marker in the F file                                                             |
| Pending marker        | The `pending: true` written on an F in an F file. It says that the ID is on the pending list                                                                                       |
| Pending               | The ID is on the pending list. This covers a newly approved F, an F whose contract is changing, and an F awaiting retirement                                                       |
| Gap                   | For a pending F, the difference between the target and the applied contract. This is what tickets close                                                                            |
| Applied               | The contract is in the F file and the F is not on the pending list. A case may have broken since then and be covered by an exception                                               |
| Promotion             | All cases of the target pass, so the target is moved to the F file and taken off the pending list                                                                                  |
| Ticket                | A unit of work that closes a gap                                                                                                                                                   |
| Change request        | A unit of change that is merged into a branch after review: a pull request on GitHub, a merge request on GitLab, a change in Gerrit                                                |
| Spec change           | A change request that changes an F. It goes through spec review                                                                                                                    |
| Implementation change | A change request that changes product code and tests. It goes through implementation review. It includes both the implementation of a ticket and small changes within the contract |
| Target branch         | The branch that a change request is aimed at                                                                                                                                       |
| Integration branch    | The branch that spec changes and implementation changes are normally aimed at. The repository's configuration sets it                                                              |
| Merge candidate       | The result of combining the latest state of the target branch with the change request. Verification happens here                                                                   |

## 3. Records and where they live

| Record           | Location                                            | Role                                                                                                                        |
| ---------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Original request | Anywhere                                            | The RFC links to it as its source. It does not have to be updated with every later change                                   |
| RFC              | Up to the repository (for example an issue tracker) | Discusses the existing contract, the alternatives, the new expected behavior and the verification criteria                  |
| Ticket           | Up to the repository (for example an issue tracker) | States the F concerned and its F hash, the scope and the acceptance criteria. The assignee and the status are kept here too |
| F                | Git                                                 | The approved contract. It points to the RFCs it is based on by number                                                       |
| Required case    | Git                                                 | An executable test. The F points to it by case name and runner name                                                         |
| Pending list     | Git                                                 | The targets that are approved but not yet implemented, and the IDs of the Fs to retire                                      |
| Exception list   | Git                                                 | The required cases that are left broken with approval                                                                       |

They are written in the order **original request → RFC → F → ticket**. The grounds for an implementation are traced the other way, **implementation change → ticket → F → RFC → original request**. One RFC can change several Fs, and one F changes through several RFCs.

The tool judges only from the Fs checked out in the repository and the results of running the tests bound to them. It does not compare branches, and it does not read RFCs or tickets. That is why the protocol does not say where RFCs and tickets are kept. A repository may keep its RFCs as files in Git. Such a file is not an F file, so it cannot go into the same change request as the spec change that changes the F ([7.1](#71-kinds-of-change-and-what-each-may-touch)).

## 4. The two review cycles

```mermaid
flowchart TD
    Raw["Original request"] --> Proposal

    subgraph Spec["Spec review cycle"]
        Proposal["RFC · names the affected Fs and their baseline F hashes"] --> SpecChange["Spec change · puts targets on the pending list"]
        SpecChange --> Policy{"Policy and expected behavior approved?"}
        Policy -->|baseline changed or policies conflict| Proposal
        Policy -->|merge| Target["Target updated · gap opens"]
    end

    Target --> Gap["Gap split into tickets"]
    Gap --> Code

    subgraph Implementation["Implementation review cycle"]
        Code["Ticket implemented · implementation change"] --> Gate{"Contracts verified on the merge candidate"}
        Gate -->|a case that must pass fails| Code
        Gate -->|passes · part of the work done| Partial["Partial merge · pending list unchanged"]
        Partial -->|work on the remaining tickets| Code
        Gate -->|the cases of the target pass too| Applied["Merge · promotion"]
    end

    Code -. policy has to change .-> Proposal
```

| Stage        | Spec review cycle                                                                    | Implementation review cycle                                                                              |
| ------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Start        | Turn the original request into an RFC and find the affected Fs                       | Create tickets from the approved F and the gap                                                           |
| Under review | The policy, its exceptions, how it combines with existing Fs, the expected behavior  | Whether the ticket was carried out, the new required cases, evidence from running it                     |
| Sent back    | When the baseline changes or policies conflict, revise the proposal and review again | When the contract is not kept, fix and verify again. When the policy has to change, go to an RFC         |
| Done         | Merging the spec change puts the target on the pending list                          | When the merge candidate passes verification, the target moves to the F file and leaves the pending list |

## 5. Specifying an F

### 5.1 What to write as an F

Each F states one guarantee that users observe or that other modules depend on. It must meet all of these conditions.

- It is behavior at a level that people need to know.
- The same input and state always give the same result.
- It has a boundary that a test can check.

What not to write as an F:

- The quality of output that differs from run to run. Example: the content of an answer produced by a generative model
- Details that can be chosen freely within the contract. Example: the shadow values of a button's hover state
- Procedures for deployment or rollout. Example: a schema migration with ordered steps
- Implementation details: function structure, internal helpers

Behavior that is not written as an F does not go unverified. Unit tests, E2E tests and structural checks must continue to exist, independently of Cycles.

### 5.2 Fields

The fields of an F fall into three groups.

| Group           | Fields                                                                         | Part of the contract? | Changes that may touch them                                                             |
| --------------- | ------------------------------------------------------------------------------ | --------------------- | --------------------------------------------------------------------------------------- |
| Contract fields | Description, expected input and output, names of required cases, scope         | Yes                   | For a target, a spec change. For a contract in an F file, promotion                     |
| Identity fields | ID, title, numbers of the RFCs it is based on                                  | No                    | The ID never changes. The title and the RFC numbers: spec change, implementation change |
| Free fields     | Usage examples, implementation notes, reference links, related Fs, runner name | No                    | Spec change, implementation change                                                      |

An F is written in YAML. The repository decides how Fs are divided among files. Each F may have its own file, or Fs may be grouped by layer or area. The following example shows the shape of a single F.

```yaml
id: F-ORDER-001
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
```

Every expectation states a case name and a runner name. The runner is the name of the command that runs the case, and the command itself is in the repository's configuration ([8.3](#83-running-cases)). The runner name is not part of the contract. Switching test tools does not change the behavior to keep.

A required case belongs to exactly one F. Several Fs do not share a case. Behavior in which several features are entangled is written as an F of its own, and the IDs of the entangled Fs are listed as its related Fs. Related Fs are not part of the contract. They only tell which Fs to look at when this F changes. The bodies of tests may share common code. To move ownership of a case to another F, add a target for the F that receives it and a target or a retirement request for the F that gives it up, and carry out both in one implementation change ([7.4](#74-partial-merges)). The case keeps its name.

### 5.3 The F hash

The F hash is computed from the content of the contract fields. It is used to compare two Fs or to point to a revision of an F.

- It compares whether two Fs are the same contract. Review uses it to check whether a change request changed a contract. The tool prints the hash of each F.
- It points to a revision of an F from an RFC or a ticket, as in "this proposal is based on the F with this hash".

The hash is not stored in any file of the repository. It is computed from the F when needed.

- It does not depend on Git history or file layout. Squash merges, cherry-picks, differences between branches, moving an F to another file and shallow clones do not affect it.
- Editing a field that is not a contract field does not change the hash. Polishing a title or an implementation note is not a change of contract.
- Changing the indentation or the order of keys gives the same hash. Expected input and output go in letter for letter, while in the description consecutive whitespace is collapsed into one space. This is because the number of spaces in an output can be part of the contract.

The details are in section 3 of the [schema document](schema.md).

### 5.4 States of an F

An F has no stored status value. Its state is derived from the F file and the pending list.

The F file holds the contract that the code keeps now. All cases written there must pass. A contract that is approved but not yet implemented is called a target and is written in the pending list. An ID on the pending list has a pending marker (`pending: true`) in the F file.

| F file                              | Pending list             | State                 |
| ----------------------------------- | ------------------------ | --------------------- |
| Has a contract                      | Not there                | Applied               |
| Has only a pending marker           | Has a target             | Approved, not applied |
| Has a contract and a pending marker | Has a target             | Gap open              |
| Has a contract and a pending marker | Has a retirement request | Awaiting retirement   |

The cases that must pass are the cases written in the contract in the F file, whatever the state. While a contract is being changed, the F file still holds the old contract, and its cases must keep passing until promotion. The cases of the target do not have to exist yet.

A newly created F starts as "approved, not applied". The F file has only its ID and the pending marker, and the contract is written as a target in the pending list. Do not write Fs for all existing code retroactively in one go. Introduce them one at a time, starting where they are needed. If the code already behaves that way, the only work left for the ticket is to add the required cases.

## 6. RFCs

### 6.1 Changes that need an RFC

- Creating a new F.
- Changing a decision held in the contract fields of an F.
- Retiring an F. The procedure is in [6.6](#66-retiring-an-f).

A change that does not alter behavior and only strengthens verification also goes through an RFC. An example is raising a promise that was already kept implicitly (a supported environment, a supported version) to an F. This is because it creates a new F.

Changes that proceed without an RFC:

- Changes to behavior that is not written in any F
- Bug fixes, refactoring and performance improvements that do not affect public behavior
- Adding internal helpers

A person decides whether a change is at "the level that people need to know". Making the criteria for that decision concrete is repository policy.

### 6.2 What an RFC contains

- The source of the original request
- The affected Fs, and the F hashes that the proposal takes as its baseline
- The existing contract, the alternatives, the new expected behavior, the verification criteria
- If it changes a decision of another RFC, which F or clause of which RFC it replaces

### 6.3 Grounds for changing an F

A spec change that changes the contract fields of an F points to the RFC it is based on.

| Case                                                                                 | What to do                          |
| ------------------------------------------------------------------------------------ | ----------------------------------- |
| Correcting the scope or adding a missing case within the decision of an approved RFC | A spec change based on the same RFC |
| The decision itself changes                                                          | A follow-up RFC and a spec change   |

The test is: "Can you point to the RFC clause that justifies this change to the F?" A person applies it in spec review.

If one RFC changes several Fs, one spec change holds all of those changes. If only some were merged first, nobody could tell whether the remaining decisions are approved. If the changes can be approved separately, split the RFC as well.

When the implementation runs into another area, handle it as follows. Suppose the RFC for A is approved and C turns out to be affected during implementation.

| Situation of C                                                  | What to do                                                            |
| --------------------------------------------------------------- | --------------------------------------------------------------------- |
| Only the code of C changes and the behavior of C stays the same | No paperwork. Just widen the scope of the ticket                      |
| C has no F yet                                                  | No contract breaks, so carry on                                       |
| An applied F of C has to change                                 | Open a follow-up RFC for C. Do not append C to the approved RFC for A |

A follow-up RFC may be short. The RFC it builds on, the affected Fs and the behavior that changes are enough.

### 6.4 Lifecycle

An RFC has a **review status of the proposal** and, separately, a **current effect of the approved decision**.

```mermaid
flowchart TD
    Draft["Draft"] --> Review["In review"]
    Review -->|baseline F or premise changed| Stale["Needs another look"]
    Stale -->|proposal revised to the new baseline| Review
    Draft -->|proposal withdrawn| Withdrawn["Withdrawn"]
    Review -->|proposal withdrawn| Withdrawn
    Review -->|no agreement possible| Rejected["Rejected"]
    Review -->|spec change merged| Accepted["Approved"]

    subgraph Effect["Current effect of the approved decision"]
        Active["In force"] -->|a follow-up RFC replaces some decisions| Partial["Partly replaced"]
        Active -->|a follow-up RFC replaces all decisions| Replaced["Fully replaced"]
        Partial -->|the remaining decisions are replaced too| Replaced
    end

    Accepted --> Active
```

- An RFC is approved at the moment the spec change based on it is merged.
- The text of an approved RFC is not edited. What has to change goes into a follow-up RFC.
- The current effect is derived from the replacements that follow-up RFCs state. The status of the earlier RFC is not updated separately.
- The fact that the content of an F changed does not by itself mean that the whole earlier RFC was replaced.

Review status and effect are labels for people to read. The tool does not compute them. How to show them is repository policy.

### 6.5 Parallel RFCs

Two RFCs that change the same F may be reviewed at the same time. If the one merged first put a target on the pending list, the later one is reviewed again against that target. Even if they edit different fields, the meaning of the policies can conflict.

The reviewer of the spec change makes this check. An RFC states a baseline for each affected F. The baseline is the applied F hash and the entry of that ID on the pending list (the F hash of the target, no target, or awaiting retirement). The reviewer compares it with the current values on the target branch when the spec review starts. Looking only at the hash of the F in the F file would miss that the spec change overwrites a target that another RFC put on the pending list first. If the targets of both RFCs end up in the pending list, there are 2 targets for the same ID and the tool fails.

This comparison belongs to writing and reviewing the RFC. At the moment of merging, a different check applies. A spec change goes in as a fast-forward on top of the target branch commit that the spec review saw. If an F file or the pending list changed on the target branch after the review, the spec change does not go in. It is rebuilt on top of the latest commit and gets a new spec review ([P5 in schema 7.3](schema.md#73-rules-that-review-upholds)). This holds even when Git merged without a conflict. Git merges line by line, so it can produce a target that no review has seen. If the target branch moved but the F files and the pending list are unchanged, rebase onto the latest commit and fast-forward without another review. The F files and the pending list of the rebased candidate must then be the same as those of the reviewed candidate. A rebase can discard what was resolved by a merge before the review. Rather than relying on people to remember this check, we recommend enforcing it with the protection rules of the code host (the setting that requires a branch to be up to date before merging, the setting that dismisses existing approvals when a new commit arrives) or with the script used for merging. Those settings also ask for a new approval after changes to files that are not spec files, but that does not violate P5. Since the candidate has changed, the tool's checks are run again.

### 6.6 Retiring an F

1. An RFC approves the scope and the responsibility of the retirement.
2. A spec change puts the ID into the retirement requests of the pending list and adds a pending marker to the F file. The F becomes "awaiting retirement".
3. A following implementation change deletes the F from the F file and deletes the retirement request and any exception entries for that F. This releases the cases from the contract.

While retirement is awaited, the contract stays in the F file and its cases must keep passing. A spec change does not touch the contract in the F file, so a spec change alone never reduces the cases that must pass.

Test code released from a contract may be deleted or kept as an ordinary test. The tool does not check whether the test code was deleted.

For an F that was never applied, it is enough for a spec change to remove the target together with the pending marker. The ID of a retired F is not used again.

## 7. Boundaries of a change

The rules in this section can only be checked by comparing the state before and after a change request. The tool does not compare branches, so spec review and implementation review uphold them.

### 7.1 Kinds of change and what each may touch

|                                                                            | Spec change                                 | Implementation change                            |
| -------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------ |
| Add or edit a target or retirement request on the pending list             | Allowed                                     | Not allowed                                      |
| Remove a target or retirement request from the pending list                | Withdrawal and cancellation                 | Only as part of promotion and retirement cleanup |
| Pending marker in the F file (`id` and `pending: true`)                    | Added and removed to match the pending list | Deleted in promotion and retirement cleanup      |
| Contract fields in the F file. Adding or deleting an F that has a contract | Not allowed                                 | Only promotion and retirement cleanup            |
| Title, RFC numbers and free fields in the F file                           | Allowed                                     | Allowed                                          |
| All files other than F files and the pending list                          | Not allowed                                 | Allowed                                          |
| Adding required cases                                                      | Not allowed                                 | Allowed                                          |
| Editing or deleting required cases of an applied contract                  | Not allowed                                 | Follows [8.2](#82-protecting-required-cases)     |
| Exception list                                                             | Not allowed                                 | Allowed ([section 10](#10-recording-exceptions)) |

The kind of a change is determined by what changed, not by a label that a person attaches. A change request that adds or edits a target or a retirement request on the pending list, or removes one without promotion or retirement cleanup, is a spec change. A spec change may change only the pending list and, in the F files, the pending markers, the titles, the RFC numbers and the free fields. Every other change request is an implementation change. The only ways for an implementation change to change a contract in an F file are promotion and retirement cleanup, and the hash of a promoted F must equal the hash of the target before the move. The comparison uses the normalized content. Editing only the order of keys or the line breaks of a description does not change the contract. The exact rules for the pending list are in [9.2](#92-when-the-pending-list-changes).

IDs never change.

There is only one kind of implementation change. The protocol does not distinguish those with a ticket from those without. This is because what justifies a promotion is that the required cases pass, not that there is a ticket. Whether an implementation change must link to a ticket is repository policy.

### 7.2 Why they are separate

If spec and implementation are in one change request, the two cycles become one.

- When the implementation arrives together with the spec, the spec turns into a description of that code, and the review goes back to looking at code.
- A change that edits the contract to fit the implementation can no longer be told apart from a legitimate one. If an agent changes the rule and the test together, the checks pass and the change in behavior stays hidden.
- The spec has to stand without an implementation so that anyone can pick up the ticket.

### 7.3 What the separation still allows

What is separated is approval and merging. Exploration is not restricted.

- An implementation tried out in advance may stay on a branch and be linked from the RFC as supporting evidence. After approval, the implementation change is made from that branch.
- An implementation change may be opened before the spec change is merged. It may be merged only after the spec change is merged.
- If it turns out during implementation that the contract has to change, leave the implementation on its branch and go back to the RFC.

### 7.4 Partial merges

An implementation change that finishes only some of the tickets may be merged. The condition is that it keeps the behavior of the applied contract. The pending list stays as it is.

The tool checks only part of this: whether all cases that must pass do pass. Whether behavior has already changed for inputs that no case covers is looked at in implementation review. If a transition spans several change requests, either switch on the new behavior in the change that promotes it, or group the work into units that keep the existing contract.

If a case moves from its current F to the target of another F, the promotion or retirement cleanup of the F that gives it up and the promotion of the F that receives it happen in the same implementation change. If they were done separately, there would be a period in which the case is in no applied contract and does not run.

If one RFC changed several Fs together, the order of promotion has to be decided as well. Each F can be promoted on its own, but that creates an intermediate state in which one side has the new contract and the other the old one. An example is two modules changing the unit of an amount together. Fs for which that intermediate state does not hold up are promoted together in one implementation change. People decide which case applies, in the RFC and in implementation review.

### 7.5 Changes to the configuration

The repository's configuration determines where Fs are read from and which commands run the cases. Changing the configuration changes what the checks see, so a change request that changes it is checked for the following in implementation review.

- If a path changed, the same Fs, pending list and exception list are read before and after. Do not mix moving a path and changing content in one change request. If they are mixed, changing only a path could take existing Fs out of the checks or make the tool read a different pending list.
- If a runner's command changed, the same tests run. If the command is changed so that it ignores the case names or always succeeds, the check no longer proves anything.

A repository without a configuration file is read with the defaults. There is no separate procedure for first adoption. The spec change that adds the first F is the adoption.

### 7.6 Propagation between branches

The boundaries in [7.1](#71-kinds-of-change-and-what-each-may-touch) apply to every change request, and the comparison is with the Fs of the target branch. The only exception is a change request that brings the current state of the integration branch, unmodified, to another branch. Bringing a development branch to a production branch is such a case.

The exception applies only when all of these conditions hold.

- The content of the merge candidate is the same as the content of the latest commit of the integration branch.
- The target branch is not the integration branch.

The latest commit of the integration branch is the result of every change request into that branch having been checked. A change request that brings exactly that content has nothing left to question. The condition is limited to the latest commit because Git history alone cannot tell which of the older commits of the integration branch were merge results that had been checked. When work branches are merged by appending their commits as they are, the commits made during the work also stay in the history of the integration branch. That is why picking an older point and bringing that over is not part of this exception.

For a change request that meets the conditions, review does not look again at the following.

- The boundaries of the change. The F changes and code changes in it were already reviewed separately when they entered the integration branch.
- The check of changes to the pending list. Seen from the target branch, the result of several spec changes and promotions on the integration branch cannot be explained as a single change. For the same reason, promotions are not inferred from the difference between before and after.
- The check that the configuration stays continuous. The target branch receives the result of a configuration move made on the integration branch.
- The check that cases are protected.

What still applies:

- On the merge candidate, every case that must pass still has to pass. The checks of the exception list also stay the same.
- If the exception list or the configuration changed, that is checked, because from the target branch's point of view it has changed.

The boundaries apply as usual where the conditions are not met.

- If a change went directly into the target branch (such as an urgent fix on the production branch) and is not in the integration branch, the combined result is not the same as the tip of the integration branch. Bring that change into the integration branch first.
- A change request that brings an older point of the integration branch, or brings only part of it by cherry-pick.
- A change request that goes directly into another branch without passing through the integration branch.
- A change request that takes the integration branch itself back to an older state. To remove an F, go through the retirement procedure.

## 8. Checking contracts with cases

### 8.1 Linking cases to Fs

- For each expectation, an F states the name of the required case and the name of the runner that runs it.
- A case belongs to exactly one F.

The body of a required case is added in an implementation change. A spec change approves only the expected input and output in natural language and the case name. The expected values of the case come from the expected input and output of the F, and a person checks in implementation review that the two agree.

When the link is checked depends on the state of the F.

| Case                                                              | What is required                                                                                                                                 |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| A case written in a target on the pending list (not yet promoted) | Nothing. The case does not have to exist yet. The tool does not run it                                                                           |
| A case that must pass (table in [5.4](#54-states-of-an-f))        | The tool runs it and it passes. A case on the exception list follows the conditions in [section 10](#10-recording-exceptions) instead of passing |
| A required case of an F being promoted                            | After promotion, the cases written in that F are the cases that must pass. All of them must pass                                                 |

### 8.2 Protecting required cases

A required case is less a way to check that the F was implemented the first time than a device that holds the specification and the implementation together when other features are added or changed later. So a change that loosens a case has to come to light.

A file that contains a case that must pass may be changed in the following cases.

| Case                                                             | What to do                                                              |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------- |
| An implementation change that promotes the F                     | The cases of that F may be edited or deleted, to match the new contract |
| An implementation change that cleans up an F awaiting retirement | The cases of that F are deleted or kept as ordinary tests               |
| Any other case                                                   | Checked in implementation review                                        |

This is judged for each F, not for the change request as a whole. If one implementation change promotes A and also changes the file that contains cases of B, then B has to be checked.

The changes to check fall into two groups, and a person decides which one applies.

- If the edit changes the expected behavior, the contract changes. It goes through an RFC and a spec change first.
- If the edit changes only the implementation of the test, check it and merge. Replacing the test framework or tidying up shared code belongs here.

The tool does not find these changes. Looking at the file of the case does not catch loosening shared code that the case calls, or product code that treats the input of a case specially to make it pass (ImpossibleBench in [section 15](#15-references)). For high-risk Fs, add the checks in [13.1](#131-optional-checks).

Who has to check such a change request before it can be merged is repository policy. The protocol does not define the role of the approver, because the same rules have to work in a repository used by a single person.

### 8.3 Running cases

The tool runs the cases that must pass through runners. A runner is a named command in the repository's configuration that takes case names and runs those tests. The tool does not know which test framework is behind it and looks only at the exit code of the command. That keeps it independent of languages and test tools. A unit test framework and an experiment that starts containers are bound in the same way.

- The tool groups the cases by runner and calls each runner once. If the command fails, it looks for the failed cases. If a classifier is attached to the runner, the classifier names the failed cases. If not, the cases of that runner are run again one at a time. Reading the result format of the test framework is the classifier's job, not the tool's.
- Results are reported by F and by case. They show which expectation of which F broke.
- A case that could not be run has not passed.

What the tool guarantees goes only as far as "the runner's command succeeded for that case name". The rest are preconditions that the project has to keep.

- The case name matches a real test. When cases run as a group, a name that matches no test does not show, and some test frameworks end in success even when no test matched. If the runner lists the paths of its test files, the tool checks that the case name is in those files. It cannot check that a test really runs under that name.
- Test names are unique within the repository.
- The runner's command really verifies the case. A change to the command is checked in implementation review ([7.5](#75-changes-to-the-configuration)).
- The same content can give different results from run to run because of external dependencies. Required cases must be deterministic.

### 8.4 When and in what order to verify

Verification happens on the merge candidate. The result of the change request's branch alone does not count as evidence. If the candidate changes, verify again. The tool only checks what is checked out, so checking out the merge candidate and running the tool there is the job of CI.

The tool judges in this order.

1. It checks that the configuration, the Fs, the pending list and the exception list are well formed.
2. For each F, it determines the list of cases that must pass (table in [5.4](#54-states-of-an-f)).
3. It runs the cases.
4. It judges the results of the cases and the exception list.

In step 2 the list of cases is determined from the checked-out state. When a promoting implementation change moves the target to the F file, the F is "applied" in that candidate, and the cases that must pass are the required cases of the new contract. The verdict stays consistent even when the cases of the old and the new contract cannot pass at the same time (a response that changes from 409 to 200).

## 9. Gaps and transitions

Whether the pending list changed correctly is checked by review. The tool runs the cases in the F files and checks that the pending markers in the F files and the pending list match.

### 9.1 The pending list

The pending list is the file that collects what is approved but not yet implemented. A target is written out in full, in the same form as an F. For an F to retire, only the ID is written.

```yaml
features:
  - id: F-ORDER-001
    title: Orders with the same retry key are created only once
    rfc: [14, 21, 30]
    scope: [order, payment]
    description: Orders with the same retry key are created only once. A key past its retention period makes a new order
    expectations:
      - input: Send an order request 2 times with the same retry key
        output: 1 order, 1 payment
        case: test_retry_creates_one_order
        runner: unit
      - input: Send a request with a retry key that is past its retention period
        output: Handled as a new order
        case: test_expired_key_creates_new_order
        runner: unit
retire:
  - F-ORDER-002
```

In this example the contract of `F-ORDER-001` is being changed. The F file still has the contract that is kept now, and this file has the contract to come. Both can be read as they are, down to input and output. `F-ORDER-002` is awaiting retirement.

This file is itself the list of gaps. It shows directly what is in progress now, and an F that is not here is applied exactly as written in the F file. That all tickets are closed is not evidence that something is applied. The target moves to the F file only when its cases pass on the merge candidate.

An ID on the pending list has a pending marker in the F file. For a new F, the F file has only the ID and `pending: true`. For an F to change or to retire, `pending: true` is added and the contract stays as it is. Reading the F files alone shows every approved ID, and the number of a new F is reserved in advance. The tool checks that the pending markers and the pending list match. It fails if an approved target is dropped by mistake or if a pending marker is left behind after promotion.

Every branch has its own pending list. That an F is not on the pending list of a branch means "verified on this branch" and no more. It does not mean that deployment is finished. For the state of a deployment, look at the deployment system.

### 9.2 When the pending list changes

Spec changes put entries on the pending list, and implementation changes take them off by promotion or retirement cleanup.

**A spec change changes only the pending list and, in the F files, the pending markers, the titles, the RFC numbers and the free fields.** It does not change a contract written in an F file.

| Current state         | What a spec change can do                                     | State afterwards      |
| --------------------- | ------------------------------------------------------------- | --------------------- |
| None                  | Add a target and a pending marker for a new F                 | Approved, not applied |
| Approved, not applied | Edit the target                                               | Approved, not applied |
| Approved, not applied | Remove the target and the pending marker (withdraw)           | None                  |
| Applied               | Add a target and a pending marker                             | Gap open              |
| Applied               | Add a retirement request and a pending marker                 | Awaiting retirement   |
| Gap open              | Edit the target                                               | Gap open              |
| Gap open              | Remove the target and the pending marker (withdraw)           | Applied               |
| Gap open              | Remove the target and add a retirement request                | Awaiting retirement   |
| Awaiting retirement   | Remove the retirement request and the pending marker (cancel) | Applied               |
| Awaiting retirement   | Remove the retirement request and add a target                | Gap open              |

- A spec change does not change the cases that must pass for any F, because it does not touch the contracts in the F files.
- To change a contract, add a target. This holds even if the case names stay the same. Think of changing only the expected output from 409 to 200. If a spec change edited the contract in the F file directly, that contract would at once read as "applied", while the old test, which expects 409, passes and the implementation still returns 409. The tool does not catch this. Spec review checks that the F hashes before and after are the same.
- A target that equals the applied contract may not be added. To edit only the title or the RFC numbers, edit them directly in the F file.

**There are only two ways for an implementation change to change a contract in an F file or the pending list.**

| Current state         | Name               | What it does                                                                                                | Condition                                                                        |
| --------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Approved, not applied | Promotion          | Replace the F in the F file that has only a pending marker with the target and take it off the pending list | All cases of the target pass on the merge candidate. There is no exception entry |
| Gap open              | Promotion          | Replace that F in the F file with the target and take it off the pending list                               | Same as above                                                                    |
| Awaiting retirement   | Retirement cleanup | Delete that F from the F file and take it off the retirement requests                                       | There is no exception entry for that F                                           |

- The F hash of a promoted F is the same as the F hash of the target before the move.
- An implementation change does not add or edit a target or a retirement request, and does not remove one without promotion or retirement cleanup. It also does not touch the targets and retirement requests of any F that it does not promote or clean up.

Taken together, the two rules mean that the cases that must pass change only through promotion and retirement cleanup. Promotion is possible only when all cases of the target pass, and retirement cleanup only after a spec change has added a retirement request.

Written out, an F changes like this. The required cases of h1 are a and b, and those of h2 are a and c.

| Point in time                                                     | F file         | Pending list | State                 | Cases that must pass |
| ----------------------------------------------------------------- | -------------- | ------------ | --------------------- | -------------------- |
| Spec change for a new F merged                                    | Pending marker | Target h1    | Approved, not applied | None                 |
| Implementation change promotes                                    | h1             | None         | Applied               | a, b                 |
| Spec change that changes the F merged                             | h1             | Target h2    | Gap open              | a, b                 |
| Implementation change for the first ticket merged (partial merge) | h1             | Target h2    | Gap open              | a, b                 |
| Implementation change promotes                                    | h2             | None         | Applied               | a, c                 |

A case that disappears or changes its meaning in h2 is edited or deleted in the promoting implementation change. The cases and the F file change in the same change request, so there is no period in which no case protects the contract.

**When reviewing a promotion, compare it with the target.** The target of a pending F can change again before promotion. Suppose a change that implements h2 is merged after the target has meanwhile become h3, and it moves h3. The hash is right, but the implementation and the tests are those of h2. If the case names are the same, the tests pass and the tool does not notice. So the person who reviews a promoting implementation change checks that the moved contract is the current target, and that the implementation and the tests were made for that contract. The tool prints the hash of the applied contract and the hash of the target separately to help with the comparison.

If an implementation change deletes an approved target together with its pending marker, the tool passes. That is deliberately removing something approved, and review and the repository's protection rules deal with it.

The rules in this section do not apply to change requests that count as propagation between branches ([7.6](#76-propagation-between-branches)).

### 9.3 Tickets

A ticket is a piece of a gap as people have divided it. Tickets can be added or split during implementation, and that needs no spec change. A ticket states the F concerned and the F hash at the time the ticket was created.

A person checks whether that hash still equals the F hash on the target branch. The tool does not read tickets, so it cannot report this. A difference is not in itself a reason to stop work in progress. A person decides whether to edit the ticket or close it.

## 10. Recording exceptions

Normally the spec comes first and the implementation after it. When that order cannot be kept, as in a production incident, the order is not reversed. Instead, the fact that something is broken is recorded.

```yaml
- feature: F-ORDER-001
  cases: [test_expired_key_creates_new_order]
  issue: 131
  until: 2027-01-15
  why: Retention check switched off for now because of an outage at the payment provider
```

- Do not delete or edit a required case that breaks. Put it on the exception list.
- Entries match by case name. Neither a pattern nor the wording of the reason can widen their reach.
- The cases of an entry must be cases that must pass for that F (table in [5.4](#54-states-of-an-f)). An exception is about an applied contract.
- The tool also runs the cases on the exception list. If they fail, the check does not fail because of them.
- If a case on the exception list passes, the check fails. Only what is really broken now stays on the list.
- If there is an expired entry, the check fails.
- An F with an exception entry cannot be promoted. The promoting implementation change deletes the entry as well.
- An exception can be put on an F in any of the states applied, gap open and awaiting retirement. The tool reports cases with an exception separately in its results.

The rule "fails if it passes" assumes that required cases are deterministic. A required case whose result differs from run to run is not handled with an exception but fixed. This is because an F only states behavior that always gives the same result for the same input ([5.1](#51-what-to-write-as-an-f)).

An exception is resolved by fixing the code or changing the F.

- Fix the code so that the case passes again. Delete the entry in that implementation change.
- Change the F with an RFC after the fact. The spec change puts a new target on the pending list. It does not touch the exception list. The case under exception is still in the contract in the F file, so the exception remains valid. A following implementation change deletes the exception entry when it promotes.

Principle 3 means: "A required case of an applied contract either passes, or the fact that it is broken is approved and recorded." The exception entry goes into the same implementation change that breaks the case. For a change request that changes the exception list, implementation review checks the reason and the expiry date. The same goes for extending an expiry date. Who approves that change request and how far away an expiry date may be are repository policy.

## 11. Roles of people and agents

| Work                   | People                                                                                                                                                                                                                                                                  | Agents                                                                               |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Writing RFCs           | Are responsible. They may use an agent to draft                                                                                                                                                                                                                         | Draft                                                                                |
| Spec review            | Approve what to guarantee. Check the grounds for changing an F and the baselines of parallel RFCs                                                                                                                                                                       | Look for conflicts with existing Fs                                                  |
| Implementing tickets   |                                                                                                                                                                                                                                                                         | Implement                                                                            |
| Implementation review  | Check whether new required cases match the expected input and output of the F, whether the contract being promoted is the current target, whether there is evidence from running UI changes, and what the changes to cases, the exception list or the configuration are | Do the core of the review: the scope of the ticket, the tests, the module boundaries |
| Finding new guarantees | Decide whether an RFC is needed                                                                                                                                                                                                                                         | Report changes in an implementation change that look like a new guarantee            |
| Merging                | Approve                                                                                                                                                                                                                                                                 |                                                                                      |

A machine cannot find on its own a new guarantee that appears while routes, commands and public types stay the same. The public-surface comparison in [13.1](#131-optional-checks) also catches only changes to those lists. That judgment is left to review.

## 12. What repository policy decides

These are the things that the protocol does not define and the repository does. They are kept in a configuration file (such as `cycles.yaml`) or as team conventions.

- The integration branch, and whether there are other branches that the content of the integration branch is brought to
- Where RFCs and tickets are kept, the number format of tickets, the branch name format
- How the review status of an RFC is shown, and whether approved RFCs are locked
- How many people approve a spec change, and who
- The concrete criteria for changes that need an RFC
- Who checks change requests that change cases, the exception list or the configuration
- How far away the expiry date of an exception may be
- Whether an implementation change must link to a ticket
- The paths of the Fs, the pending list and the exception list, how Fs are divided among files, and the commands of the runners
- The CI platform and the test environment
- The details of what people check in implementation review

## 13. Automated checks

What the tool does is read the Fs and run the tests bound to them. It looks only at the content that is checked out now. The exact rules are in section 7 of the [schema document](schema.md).

| Check      | Verdict                                                                                                                                                                                                                                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Structure  | The Fs, the pending list and the exception list are well formed. IDs are unique. Case names are unique within an F. A case belongs to exactly one F. The pending markers in the F files and the pending list match. A target differs from the applied contract. The runners that the cases in the F files refer to are in the configuration |
| Regression | The cases in the F files pass, except those on the exception list                                                                                                                                                                                                                                                                           |
| Exceptions | An entry refers to cases that must pass, those cases really fail, and the entry has not expired                                                                                                                                                                                                                                             |

The following rules need a comparison of the state before and after a change request, so the tool does not look at them and review upholds them. The properties that hold when these rules are kept are checked with a model ([model checking](verification.md)).

| Rule                          | Content                                                                                                                                                                                               | Review         |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| Boundaries of a change        | A spec change changes only the pending list and, in the F files, the pending markers, the titles, the RFC numbers and the free fields. It does not change a contract in an F file ([section 7](#7-boundaries-of-a-change)) | Spec           |
| Changes to the pending list   | What spec changes and implementation changes do to the pending list is in the tables of [9.2](#92-when-the-pending-list-changes)                                                                      | Both           |
| Promotion                     | The moved contract equals the target. No exception is on the F being promoted. The implementation and the tests were made for that target. If a case moves between Fs, those Fs are promoted together | Implementation |
| Protection of cases           | If the test code of a case that must pass changed and its F is neither promoted nor cleaned up, check that the case was not loosened                                                                  | Implementation |
| Changes to the exception list | Check the reason and the expiry date                                                                                                                                                                  | Implementation |
| Changes to the configuration  | Check that the same Fs and lists are read and the same tests run ([7.5](#75-changes-to-the-configuration))                                                                                            | Implementation |
| The spec after review         | A spec change goes in only if the F files and the pending list have not changed since the commit that the spec review saw ([6.5](#65-parallel-rfcs))                                                  | Spec           |

The tool assumes the following. If an assumption does not hold, the verdict cannot be trusted, and the tool does not notice.

- The runners and the tests keep the preconditions in [8.3](#83-running-cases).
- It was run on a checkout of the merge candidate.
- The date of the check is right.

Besides the review rules above, the tool does not judge the following.

- Whether the policy is right, and whether the change to the F is within the decision of the RFC
- Whether the baselines of parallel RFCs are right (when the review starts)
- Whether new required cases match the meaning of the F
- Whether a change is a new guarantee
- Whether a ticket is based on the current F
- Whether several Fs changed together may be promoted separately
- Whether the test code of a retired F was deleted
- Whether deployment is finished

### 13.1 Optional checks

There are cases that the checks above alone do not prevent. The checks below are not required. Add them selectively to high-risk Fs or high-value surfaces.

| Check                                      | What it is meant to prevent                             | Method                                                                                                                                                                                                                                                        |
| ------------------------------------------ | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public-surface comparison                  | Public behavior that grows without an F                 | Get the list of routes or commands that are really registered and of public request and response types from the code, and compare it with the Fs. Check a chosen surface completely                                                                           |
| Checking the discriminating power of cases | Weak cases that let a wrong implementation pass         | Put a representative violation or a past defect into the product code and see whether the required cases of that F fail. When a new required case is created or its meaning changes, targeted mutation can be used on the implementation that the F refers to |
| Re-running the cases of the target branch  | Changes that loosen a case or shared code that it calls | Take the required cases as they were on the target branch and run them against the product code of the merge candidate. Judge by the results of the run, not by paths                                                                                         |

A difference found by the public-surface comparison only asks for a review. The behavior of existing code is not turned into Fs as it is. Incremental mutation that looks only at the code diff misses changes that touch only tests, so choose the range based on the Fs.

These checks do not fully prevent product code that treats particular inputs specially either. Checking the discriminating power of cases catches some of it, and the rest is left to implementation review.

## 14. Mapping to the schema document

This document sets the rules, and the [schema document](schema.md) sets the exact file formats.

| Item                               | Protocol     | Schema document |
| ---------------------------------- | ------------ | --------------- |
| Repository configuration file      | 7.5, 12      | Section 1       |
| Fields of an F                     | 5.2          | Section 2       |
| Computing the F hash               | 5.3          | Section 3       |
| Runners                            | 8.3          | Section 4       |
| Pending list                       | 9.1          | Section 5       |
| Exception list                     | 10           | Section 6       |
| Check rules and order of judgement | 8.4, 9.2, 13 | Section 7       |

## 15. References

- The feature registry and verification scripts of A2UI: https://github.com/a2ui-project/a2ui/tree/main/conformance
- The spec-driven development proposal of A2UI: https://github.com/a2ui-project/a2ui/blob/main/docs/proposals/spec_driven_development.md
- ImpossibleBench. It divides the tricks that agents use to make tests pass into modifying tests, overriding comparison operators, secretly recording state and special-casing particular inputs, and reports that all but the first remain even when the tests are read-only: https://arxiv.org/html/2510.20270v1

Taken from A2UI are the feature IDs, the link between cases and features, and the rules of the allowlist. The pending list is also the same idea as A2UI's allowlist: the default is "everything is kept", and only what is not goes on the list. The differences from A2UI are the separation of spec and implementation, the RFC cycle, tickets that come out of gaps, and promotion on the condition that all required cases pass.
