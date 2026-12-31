------------------------------- MODULE Cycles -------------------------------
(***************************************************************************)
(* Cycles 프로토콜의 상태 기계 모델.                                        *)
(*                                                                         *)
(* 대상: docs/protocol.md 5.4, 9장, 10장과 docs/schema.md 7장의 규칙.       *)
(* 한 단계는 변경 요청 하나의 머지이거나 저장소 밖에서 일어나는 변화다.      *)
(* 변경 요청은 임의의 변경을 제안하고, 규칙을 지킨 것만 상태를 바꾼다.       *)
(* 규칙에는 도구가 한 시점에서 확인하는 것(Checks)과 리뷰가 변경의 앞뒤를    *)
(* 비교해 지키는 것(SpecChange와 ImplChange의 조건)이 함께 들어 있다.        *)
(*                                                                         *)
(* 범위와 가정                                                              *)
(*  - F 하나, 계약 리비전 3개(h1, h2, h3), 케이스 3개(a, b, c).             *)
(*    h1과 h3의 케이스는 {a, b}, h2는 {a, c}.                               *)
(*    h3은 케이스 이름은 그대로 두고 계약의 내용만 바꾼 경우다.              *)
(*  - F가 하나라서 케이스를 F 사이에서 옮기는 목표와, 그것을 함께 승격하는   *)
(*    규칙은 모델 밖이다.                                                   *)
(*  - 브랜치 하나. 브랜치 사이의 반영과 설정 변경은 뺐다.                    *)
(*  - world는 케이스마다의 실행 결과다. 실행기가 케이스를 실제로 돌렸다고    *)
(*    가정한다. 스펙 변경은 실행 결과를 바꾸지 않는다고 가정하고, 실행마다   *)
(*    결과가 달라지는 것은 Break와 Recover로만 나타낸다.                     *)
(*  - 예외의 기한은 "ok"와 "expired" 두 값으로 줄였다.                      *)
(*  - 돌리지 않은 케이스는 "absent"로 따로 둔다.                            *)
(***************************************************************************)
EXTENDS FiniteSets

CONSTANTS
    None,       \* 없음을 나타내는 값
    Variant,    \* "spec": 문서의 규칙. 그 밖은 규칙 하나를 일부러 뺀 것
    InitMode,   \* "empty": 빈 저장소. "applied": h1이 적용된 저장소
    NoPass      \* 다시 통과시킬 수 없는 케이스 (동작을 일부러 없앤 경우)

Hashes   == {"h1", "h2", "h3"}
AllCases == {"a", "b", "c"}
CasesOf(h) == IF h = "h2" THEN {"a", "c"} ELSE {"a", "b"}
Retire   == "retire"

VARIABLES
    applied,    \* F 파일의 계약: 적용된 F 해시. 없으면 None
    target,     \* 전환 목록: 목표의 F 해시, 종료 요청(Retire), 없으면 None
    mark,       \* F 파일의 전환 표시(pending: true)가 있는가
    exc,        \* 예외 목록: 케이스마다 "none", "ok", "expired"
    world,      \* 케이스의 실행 결과: "absent"(돌리지 않음), "fail", "pass"
    by,         \* 직전 단계: "spec", "impl"(변경 요청의 머지), "env"(저장소 밖)
    verified,   \* 검증용 기록: 실제로 검증된 계약. 규칙의 판정과 따로 계산한다
    retired     \* 종료 정리가 끝났는가

vars == <<applied, target, mark, exc, world, by, verified, retired>>

TargetDomain == Hashes \cup {None, Retire}
ExcDomain    == [AllCases -> {"none", "ok", "expired"}]
WorldDomain  == [AllCases -> {"absent", "fail", "pass"}]

Excepted(e) == {c \in AllCases : e[c] # "none"}
AfterMerge  == by # "env"

\* 통과해야 하는 케이스: F 파일의 계약에 적힌 케이스. 목표의 케이스는 들지 않는다.
Required(a) == IF a = None THEN {} ELSE CasesOf(a)

\* 전환 표시와 전환 목록이 서로 맞는다. 종료 요청은 계약이 있는 F에만 건다.
PlaceholderOk(a, t, m) ==
    /\ m = (t # None)
    /\ (t = Retire => a # None)

\* 목표는 적용된 계약과 다르다.
TargetDiffersOk(a, t) == t \in Hashes => t # a

\* 예외가 가리킬 수 있는 케이스
ExcScope(a, t) ==
    IF Variant = "excOffApplied"
    THEN Required(a) \cup (IF t \in Hashes THEN CasesOf(t) ELSE {})  \* 뺀 규칙 대신: 목표의 케이스도
    ELSE Required(a)

(***************************************************************************)
(* 머지한 뒤의 상태에서 보는 것. promoted는 이 변경이 승격인지다.            *)
(* 승격인지는 변경의 앞뒤를 봐야 알 수 있어서 마지막 줄은 리뷰의 규칙이다.   *)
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
(* 스펙 변경: 전환 목록과 F 파일의 전환 표시만 바꾼다. 목표를 더하고,      *)
(* 고치고, 빼고, 종료 요청과 맞바꿀 수 있다. F 파일의 계약은               *)
(* 바꾸지 않는다.                                                          *)
(***************************************************************************)
SpecChange ==
    \E a2 \in Hashes \cup {None}, t2 \in TargetDomain, m2 \in BOOLEAN :
        /\ (Variant # "retiredReuse" => ~retired)
        /\ <<a2, t2, m2>> # <<applied, target, mark>>
        /\ \/ a2 = applied
           \/ /\ Variant = "specEditsApplied"
              /\ applied # None /\ a2 # None
              /\ CasesOf(a2) = CasesOf(applied)      \* 케이스 이름은 같고 내용만 다르다
        /\ Checks(a2, t2, m2, exc, world, FALSE)
        /\ applied' = a2
        /\ target' = t2
        /\ mark' = m2
        /\ by' = "spec"
        /\ UNCHANGED <<exc, world, verified, retired>>

\* 구현 변경이 F 파일의 계약과 전환 목록에 할 수 있는 일
ImplMoves(a2, t2, m2) ==
    \/ <<a2, t2, m2>> = <<applied, target, mark>>                 \* 건드리지 않는다
    \/ /\ target \in Hashes                                       \* 승격
       /\ t2 = None /\ m2 = FALSE
       /\ IF Variant = "promotionDiffers" THEN a2 \in Hashes \ {applied} ELSE a2 = target
    \/ /\ target = Retire                                         \* 종료 정리
       /\ a2 = None /\ t2 = None /\ m2 = FALSE
    \/ /\ Variant = "implEditsApplied"                            \* 승격 없이 계약을 지운다
       /\ target = None /\ applied # None
       /\ a2 = None /\ t2 = None /\ m2 = FALSE
    \/ /\ Variant = "implEditsTarget"                             \* 목표를 더하거나 고친다
       /\ target # Retire
       /\ a2 = applied /\ t2 \in Hashes /\ t2 # target /\ m2 = TRUE
    \/ /\ Variant = "implDropsTarget"                             \* 승격 없이 목표를 뺀다
       /\ target \in Hashes
       /\ a2 = applied /\ t2 = None /\ m2 = FALSE
    \/ /\ Variant = "implEditsRetire"                             \* 종료 요청을 더하거나 뺀다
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
        \* verified는 규칙의 판정을 쓰지 않고 사실에서 직접 구한다.
        /\ verified' =
              IF a2 = applied THEN verified
              ELSE IF a2 = None THEN None
              ELSE IF /\ \A c \in CasesOf(a2) : w2[c] = "pass"
                      /\ Excepted(e2) = {}
                   THEN a2
              ELSE "unverified"
        /\ retired' = (retired \/ (target = Retire /\ applied # None /\ a2 = None))

\* 저장소 밖의 변화: 통과하던 케이스가 깨진다 (외부 의존성, 환경)
Break ==
    \E c \in AllCases :
        /\ world[c] = "pass"
        /\ world' = [world EXCEPT ![c] = "fail"]
        /\ by' = "env"
        /\ UNCHANGED <<applied, target, mark, exc, verified, retired>>

\* 저장소 밖의 변화: 깨졌던 케이스가 저절로 돌아온다
Recover ==
    \E c \in AllCases \ NoPass :
        /\ world[c] = "fail"
        /\ world' = [world EXCEPT ![c] = "pass"]
        /\ by' = "env"
        /\ UNCHANGED <<applied, target, mark, exc, verified, retired>>

\* 시간이 지나 예외의 기한이 끝난다
Expire ==
    \E c \in AllCases :
        /\ exc[c] = "ok"
        /\ exc' = [exc EXCEPT ![c] = "expired"]
        /\ by' = "env"
        /\ UNCHANGED <<applied, target, mark, world, verified, retired>>

Next == SpecChange \/ ImplChange \/ Break \/ Recover \/ Expire

Spec == Init /\ [][Next]_vars

(***************************************************************************)
(* 확인하는 성질                                                            *)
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

\* F 파일의 전환 표시와 전환 목록이 서로 맞는다.
PlaceholderMatches == PlaceholderOk(applied, target, mark)

\* 목표는 적용된 계약과 다르다.
TargetDiffers == TargetDiffersOk(applied, target)

\* 종료한 식별자는 다시 쓰이지 않는다.
RetiredStaysGone == retired => (applied = None /\ target = None)

\* 변경 요청이 머지된 직후의 예외는 기한 안이다.
ExceptionsInDate == AfterMerge => \A c \in Excepted(exc) : exc[c] = "ok"

\* 핵심 약속: 변경 요청이 머지된 직후에는, 검증된 계약의 모든 케이스가 돌려져
\* 통과했거나, 실제로 깨져 있고 유효한 예외로 기록돼 있다.
Guarded ==
    AfterMerge /\ verified \in Hashes
        => \A c \in CasesOf(verified) :
              world[c] = "pass" \/ (exc[c] = "ok" /\ world[c] = "fail")

\* 적용된 계약은 그 케이스가 통과하는 것을 확인받고 적용된 것이다.
AppliedIsVerified == applied # None => verified = applied

\* 변경 요청이 머지된 직후의 예외는 실제로 깨져 있다.
ExceptionsFail == AfterMerge => \A c \in Excepted(exc) : world[c] = "fail"

\* 예외는 적용된 계약의 케이스만 가리킨다.
ExcRefsApplied == Excepted(exc) \subseteq Required(applied)

\* 구현 변경이 새 계약을 F 파일에 넣을 때, 그것은 승인된 목표를 그대로 옮긴 것이다.
PromotionMovesTarget ==
    [][(by' = "impl" /\ applied' # applied /\ applied' # None)
          => applied' = target]_vars

\* 구현 변경이 F 파일의 계약을 바꾸는 길은 승격과 종료 정리뿐이다.
AppliedOnlyByPromotion ==
    [][(by' = "impl" /\ applied' # applied)
          => (target # None /\ target' = None)]_vars

\* 목표는 스펙 변경으로만 생기고 바뀐다.
TargetOnlyBySpec ==
    [][(target' # target /\ target' \in Hashes) => by' = "spec"]_vars

\* 구현 변경에서 목표가 사라지는 것은 승격될 때뿐이다.
TargetLeavesByPromotion ==
    [][(by' = "impl" /\ target \in Hashes /\ target' = None)
          => applied' = target]_vars

\* 종료 요청은 스펙 변경으로만 생기고, 구현 변경에서는 종료 정리로만 사라진다.
RetireOnlyBySpec ==
    [][/\ (target' = Retire /\ target # Retire) => by' = "spec"
       /\ (by' = "impl" /\ target = Retire /\ target' # Retire)
             => applied' = None]_vars
=============================================================================
