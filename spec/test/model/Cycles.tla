------------------------------- MODULE Cycles -------------------------------
(***************************************************************************)
(* State machine model of the Cycles protocol.                             *)
(*                                                                         *)
(* Subject: the rules in docs/protocol.md section 5.4, section 9 and       *)
(* section 10, and in docs/schema.md section 7.                            *)
(* One step is either the merge of one change request or a change that     *)
(* happens outside the repository.                                         *)
(* A change request proposes an arbitrary change, and only one that keeps  *)
(* the rules changes the state.                                            *)
(* The rules include both what the tool checks at one point in time        *)
(* (Checks) and what review upholds by comparing before and after the      *)
(* change (the conditions of SpecChange and ImplChange).                   *)
(*                                                                         *)
(* Scope and assumptions                                                   *)
(*  - One F, 3 contract revisions (h1, h2, h3), 3 cases (a, b, c).         *)
(*    The cases of h1 and h3 are {a, b}, those of h2 are {a, c}.           *)
(*    h3 stands for a change that keeps the case names and changes only    *)
(*    the content of the contract.                                         *)
(*  - There is only one F, so targets that move a case between Fs, and the *)
(*    rule that promotes them together, are outside the model.             *)
(*  - One branch. Propagation between branches and changes to the          *)
(*    configuration are left out.                                          *)
(*  - world is the run result of each case. The model assumes that the     *)
(*    runner really ran the case. It assumes that a spec change does not   *)
(*    change run results, and results that differ from run to run are      *)
(*    expressed only by Break and Recover.                                 *)
(*  - The expiry date of an exception is reduced to two values, "ok" and   *)
(*    "expired".                                                           *)
(*  - A case that has not been run is kept apart as "absent".              *)
(***************************************************************************)
EXTENDS FiniteSets

CONSTANTS
    None,       \* the value that stands for none
    Variant,    \* "spec": the rules of the documents. Any other value removes one rule on purpose
    InitMode,   \* "empty": an empty repository. "applied": a repository with h1 applied
    NoPass      \* cases that cannot be made to pass again (the behavior was removed on purpose)

Hashes   == {"h1", "h2", "h3"}
AllCases == {"a", "b", "c"}
CasesOf(h) == IF h = "h2" THEN {"a", "c"} ELSE {"a", "b"}
Retire   == "retire"

VARIABLES
    applied,    \* contract in the F file: the applied F hash. None if there is none
    target,     \* pending list: the F hash of the target, a retirement request (Retire), None if neither
    mark,       \* whether the F file has the pending marker (pending: true)
    exc,        \* exception list: "none", "ok" or "expired" for each case
    world,      \* run result of each case: "absent" (not run), "fail", "pass"
    by,         \* previous step: "spec", "impl" (merge of a change request), "env" (outside the repository)
    verified,   \* record for verification: the contract really verified. Computed apart from the verdict of the rules
    retired     \* whether retirement cleanup is finished

vars == <<applied, target, mark, exc, world, by, verified, retired>>

TargetDomain == Hashes \cup {None, Retire}
ExcDomain    == [AllCases -> {"none", "ok", "expired"}]
WorldDomain  == [AllCases -> {"absent", "fail", "pass"}]

Excepted(e) == {c \in AllCases : e[c] # "none"}
AfterMerge  == by # "env"

\* Cases that must pass: the cases written in the contract in the F file. Cases of the target are
\* not included.
Required(a) == IF a = None THEN {} ELSE CasesOf(a)

\* The pending marker and the pending list match. A retirement request is made only for an F that
\* has a contract.
PlaceholderOk(a, t, m) ==
    /\ m = (t # None)
    /\ (t = Retire => a # None)

\* A target differs from the applied contract.
TargetDiffersOk(a, t) == t \in Hashes => t # a

\* Cases that an exception can point to
ExcScope(a, t) ==
    IF Variant = "excOffApplied"
    THEN Required(a) \cup (IF t \in Hashes THEN CasesOf(t) ELSE {})  \* in place of the removed rule: cases of the target too
    ELSE Required(a)

(***************************************************************************)
(* What is looked at in the state after the merge. promoted says whether   *)
(* this change is a promotion. Whether it is a promotion can be known only *)
(* by looking at before and after the change, so the last line is a rule   *)
(* of review.                                                              *)
(***************************************************************************)
Checks(a2, t2, m2, e2, w2, promoted) ==
    LET ex == Excepted(e2)
    IN  /\ (Variant # "noPlaceholderCheck" => PlaceholderOk(a2, t2, m2))
        /\ (Variant # "targetEqualsApplied" => TargetDiffersOk(a2, t2))
        /\ (Variant # "expiredAllowed" => \A c \in ex : e2[c] = "ok")
        /\ ex \subseteq ExcScope(a2, t2)
        /\ CASE Variant = "excAllowsPass" -> \A c \in ex : w2[c] # "absent"
             [] Variant = "excNotRun"     -> \A c \in ex : w2[c] # "pass"
             [] OTHER                     -> \A c \in ex : w2[c] = "fail"
        /\ (Variant # "appliedMayFail"
               => \A c \in Required(a2) \ ex : w2[c] = "pass")
        /\ ((promoted /\ Variant # "excOnPromotion") => ex = {})

Init ==
    /\ exc = [c \in AllCases |-> "none"]
    /\ by = "impl"
    /\ retired = FALSE
    /\ target = None
    /\ mark = FALSE
    /\ IF InitMode = "applied"
       THEN /\ applied = "h1"
            /\ world = [c \in AllCases |-> IF c \in CasesOf("h1") THEN "pass" ELSE "absent"]
            /\ verified = "h1"
       ELSE /\ applied = None
            /\ world = [c \in AllCases |-> "absent"]
            /\ verified = None

(***************************************************************************)
(* Spec change: changes only the pending list and the pending marker in    *)
(* the F file. It can add, edit and remove a target, and swap it with a    *)
(* retirement request. It does not change the contract in the F file.      *)
(***************************************************************************)
SpecChange ==
    \E a2 \in Hashes \cup {None}, t2 \in TargetDomain, m2 \in BOOLEAN :
        /\ (Variant # "retiredReuse" => ~retired)
        /\ <<a2, t2, m2>> # <<applied, target, mark>>
        /\ \/ a2 = applied
           \/ /\ Variant = "specEditsApplied"
              /\ applied # None /\ a2 # None
              /\ CasesOf(a2) = CasesOf(applied)      \* same case names, only the content differs
        /\ Checks(a2, t2, m2, exc, world, FALSE)
        /\ applied' = a2
        /\ target' = t2
        /\ mark' = m2
        /\ by' = "spec"
        /\ UNCHANGED <<exc, world, verified, retired>>

\* What an implementation change can do to the contract in the F file and to the pending list
ImplMoves(a2, t2, m2) ==
    \/ <<a2, t2, m2>> = <<applied, target, mark>>                 \* leaves them alone
    \/ /\ target \in Hashes                                       \* promotion
       /\ t2 = None /\ m2 = FALSE
       /\ IF Variant = "promotionDiffers" THEN a2 \in Hashes \ {applied} ELSE a2 = target
    \/ /\ target = Retire                                         \* retirement cleanup
       /\ a2 = None /\ t2 = None /\ m2 = FALSE
    \/ /\ Variant = "implEditsApplied"                            \* deletes the contract without promotion
       /\ target = None /\ applied # None
       /\ a2 = None /\ t2 = None /\ m2 = FALSE
    \/ /\ Variant = "implEditsTarget"                             \* adds or edits a target
       /\ target # Retire
       /\ a2 = applied /\ t2 \in Hashes /\ t2 # target /\ m2 = TRUE
    \/ /\ Variant = "implDropsTarget"                             \* removes the target without promotion
       /\ target \in Hashes
       /\ a2 = applied /\ t2 = None /\ m2 = FALSE
    \/ /\ Variant = "implEditsRetire"                             \* adds or removes a retirement request
       /\ a2 = applied
       /\ \/ (target = None /\ t2 = Retire /\ m2 = TRUE)
          \/ (target = Retire /\ t2 = None /\ m2 = FALSE)

ImplChange ==
    \E a2 \in Hashes \cup {None}, t2 \in TargetDomain, m2 \in BOOLEAN,
       e2 \in ExcDomain, w2 \in WorldDomain :
        /\ <<a2, t2, m2, e2, w2>> # <<applied, target, mark, exc, world>>
        /\ ImplMoves(a2, t2, m2)
        /\ \A c \in AllCases : e2[c] = "expired" => exc[c] = "expired"
        /\ \A c \in NoPass : w2[c] = "pass" => world[c] = "pass"
        /\ Checks(a2, t2, m2, e2, w2, a2 # applied /\ a2 # None)
        /\ applied' = a2
        /\ target' = t2
        /\ mark' = m2
        /\ exc' = e2
        /\ world' = w2
        /\ by' = "impl"
        \* verified is derived directly from the facts, without using the verdict of the rules.
        /\ verified' =
              IF a2 = applied THEN verified
              ELSE IF a2 = None THEN None
              ELSE IF /\ \A c \in CasesOf(a2) : w2[c] = "pass"
                      /\ Excepted(e2) = {}
                   THEN a2
              ELSE "unverified"
        /\ retired' = (retired \/ (target = Retire /\ applied # None /\ a2 = None))

\* A change outside the repository: a case that was passing breaks (external dependency,
\* environment)
Break ==
    \E c \in AllCases :
        /\ world[c] = "pass"
        /\ world' = [world EXCEPT ![c] = "fail"]
        /\ by' = "env"
        /\ UNCHANGED <<applied, target, mark, exc, verified, retired>>

\* A change outside the repository: a broken case recovers by itself
Recover ==
    \E c \in AllCases \ NoPass :
        /\ world[c] = "fail"
        /\ world' = [world EXCEPT ![c] = "pass"]
        /\ by' = "env"
        /\ UNCHANGED <<applied, target, mark, exc, verified, retired>>

\* Time passes and an exception expires
Expire ==
    \E c \in AllCases :
        /\ exc[c] = "ok"
        /\ exc' = [exc EXCEPT ![c] = "expired"]
        /\ by' = "env"
        /\ UNCHANGED <<applied, target, mark, world, verified, retired>>

Next == SpecChange \/ ImplChange \/ Break \/ Recover \/ Expire

Spec == Init /\ [][Next]_vars

(***************************************************************************)
(* Properties to check                                                     *)
(***************************************************************************)
TypeOK ==
    /\ applied \in Hashes \cup {None}
    /\ target \in TargetDomain
    /\ mark \in BOOLEAN
    /\ exc \in ExcDomain
    /\ world \in WorldDomain
    /\ by \in {"spec", "impl", "env"}
    /\ verified \in Hashes \cup {None, "unverified"}
    /\ retired \in BOOLEAN

\* The pending marker in the F file and the pending list match.
PlaceholderMatches == PlaceholderOk(applied, target, mark)

\* A target differs from the applied contract.
TargetDiffers == TargetDiffersOk(applied, target)

\* A retired ID is not used again.
RetiredStaysGone == retired => (applied = None /\ target = None)

\* Right after a change request is merged, the exceptions are within their expiry dates.
ExceptionsInDate == AfterMerge => \A c \in Excepted(exc) : exc[c] = "ok"

\* Core promise: right after a change request is merged, every case of the verified contract has
\* been run and has either passed, or is really broken and recorded with a valid exception.
Guarded ==
    AfterMerge /\ verified \in Hashes
        => \A c \in CasesOf(verified) :
              world[c] = "pass" \/ (exc[c] = "ok" /\ world[c] = "fail")

\* An applied contract was applied after its cases were confirmed to pass.
AppliedIsVerified == applied # None => verified = applied

\* Right after a change request is merged, the cases on the exception list are really broken.
ExceptionsFail == AfterMerge => \A c \in Excepted(exc) : world[c] = "fail"

\* An exception points only to cases of the applied contract.
ExcRefsApplied == Excepted(exc) \subseteq Required(applied)

\* When an implementation change puts a new contract into the F file, it is the approved target
\* moved as it is.
PromotionMovesTarget ==
    [][(by' = "impl" /\ applied' # applied /\ applied' # None)
          => applied' = target]_vars

\* The only ways for an implementation change to change the contract in the F file are promotion and
\* retirement cleanup.
AppliedOnlyByPromotion ==
    [][(by' = "impl" /\ applied' # applied)
          => (target # None /\ target' = None)]_vars

\* A target is created and changed only by a spec change.
TargetOnlyBySpec ==
    [][(target' # target /\ target' \in Hashes) => by' = "spec"]_vars

\* In an implementation change, a target disappears only when it is promoted.
TargetLeavesByPromotion ==
    [][(by' = "impl" /\ target \in Hashes /\ target' = None)
          => applied' = target]_vars

\* A retirement request is created only by a spec change, and in an implementation change it
\* disappears only through retirement cleanup.
RetireOnlyBySpec ==
    [][/\ (target' = Retire /\ target # Retire) => by' = "spec"
       /\ (by' = "impl" /\ target = Retire /\ target' # Retire)
             => applied' = None]_vars
=============================================================================
