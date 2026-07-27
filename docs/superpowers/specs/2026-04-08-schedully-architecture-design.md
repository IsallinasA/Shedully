# Schedully — Architecture & System Design Spec
**Date:** 2026-04-08  
**Stack:** React Router v7 (SSR) · TypeScript · Tailwind CSS v4 · Vite  
**Programs modeled:** CS + Inteligencia Artificial (9 sem, 155cr) · Matemáticas (8 sem, 127cr)

---

## 1. Architecture Pattern

**Domain Core + Feature Shells**

One React Router v7 app, three clear layers:

```
app/
├── domain/                     ← business logic core (no React, no I/O)
│   ├── types.ts                ← all shared TypeScript interfaces
│   ├── engine/                 ← pure functions, fully unit-testable
│   │   ├── academic-resolver.ts
│   │   ├── course-filter.ts
│   │   ├── sequence-manager.ts
│   │   └── schedule-optimizer.ts
│   └── data/
│       ├── adapter.ts          ← SAPAdapter interface (the contract)
│       ├── index.ts            ← exports active adapter (one-line swap)
│       ├── session.server.ts   ← cookie session (server-only)
│       └── mock/
│           ├── adapter.ts      ← MockSAPAdapter implements SAPAdapter
│           ├── students.ts
│           ├── groups.ts
│           └── programs/
│               ├── cs-ai.ts
│               └── matematicas.ts
├── routes/                     ← UI shells, call engine via loaders
│   ├── _index.tsx
│   ├── login.tsx
│   ├── $programId/
│   │   ├── _layout.tsx
│   │   ├── index.tsx
│   │   ├── schedule.tsx
│   │   ├── history.tsx
│   │   └── suggestion.tsx
│   └── admin/
│       ├── _layout.tsx
│       ├── index.tsx
│       ├── programs/index.tsx · $id.tsx
│       ├── lines/index.tsx · $id.tsx
│       ├── courses/index.tsx · $id.tsx
│       ├── groups/index.tsx · $id.tsx
│       └── students/index.tsx
└── components/
    ├── enrollment/
    ├── admin/
    └── ui/                     ← shared primitives
```

**Rule:** Components receive already-computed data as props. They render, never compute. All business logic lives in `domain/engine/`.

---

## 2. Routing

**Config-based** — all routes explicitly registered in `routes.ts` with `route()` and `layout()` calls. File structure is for organization only; folder names carry no routing meaning.

### URL Map

| URL | File | Purpose |
|---|---|---|
| `/` | `routes/_index.tsx` | Landing — program selector |
| `/login` | `routes/login.tsx` | Mock student ID login |
| `/:programId` | `$programId/index.tsx` | Enrollment dashboard |
| `/:programId/schedule` | `$programId/schedule.tsx` | Schedule builder |
| `/:programId/history` | `$programId/history.tsx` | Academic history |
| `/:programId/suggestion` | `$programId/suggestion.tsx` | Optimal route |
| `/admin` | `admin/index.tsx` | Admin dashboard |
| `/admin/programs` | `admin/programs/index.tsx` | Programs list |
| `/admin/programs/:id` | `admin/programs/$id.tsx` | Edit program |
| `/admin/lines` | `admin/lines/index.tsx` | Lines list |
| `/admin/lines/:id` | `admin/lines/$id.tsx` | Edit line + its courses |
| `/admin/courses` | `admin/courses/index.tsx` | Course catalog |
| `/admin/courses/:id` | `admin/courses/$id.tsx` | Edit course |
| `/admin/groups` | `admin/groups/index.tsx` | Groups list |
| `/admin/groups/:id` | `admin/groups/$id.tsx` | Edit group + time slots |
| `/admin/students` | `admin/students/index.tsx` | Enrollment snapshots |

---

## 3. Layout & Loader Hierarchy

Loaders run outermost-first. A layout that throws `redirect()` prevents all child loaders from running.

```
root.tsx loader
  → reads session cookie
  → returns { studentId, programId, isAdmin }
  → NEVER redirects (would break public routes)
  → available everywhere via useRouteLoaderData("root")

  $programId/_layout.tsx loader          (wraps all student routes)
    → throws redirect("/login")           if no session
    → throws redirect(`/${programId}`)    if URL program ≠ session program
    → loads student + program + lines
    → returns { student, program, lines, realSemester, approvedCredits }
    → renders: TopNav, EnrollmentSidebar, SemesterBadge
    → REVALIDATES after any child action → credit bars update automatically

    /:programId           → loader: engine.getSections(student, program, lines, groups)
    /:programId/schedule  → loader: groups+slots · action: enroll → revalidates layout
    /:programId/history   → loader: resolver.getRecord(student) · read-only
    /:programId/suggestion→ loader: optimizer.suggestOptimal(...)

  admin/_layout.tsx loader               (wraps all /admin/* routes)
    → throws redirect("/login")           if no session
    → throws redirect(`/${programId}`)    if isAdmin === false
    → loads allPrograms + activePeriod
    → available via useRouteLoaderData("admin-layout")

    /admin, /admin/programs/:id, etc.
```

---

## 4. Auth & Route Protection

**Session:** `createCookieSessionStorage` in `domain/data/session.server.ts`  
Fields: `studentId`, `programId`, `isAdmin`  
Set on `/login` action · destroyed on logout action · httpOnly · sameSite: lax · secure in prod

| User state | Hits `/` or `/login` | Hits `/:programId/*` | Hits `/admin/*` |
|---|---|---|---|
| Logged out | ✓ shown | → `/login` | → `/login` |
| Student (non-admin) | → `/:programId` | ✓ own program only | → `/:programId` |
| Admin | → `/admin` | ✓ can browse | ✓ shown |

**Program guard:** `$programId/_layout.tsx` compares `params.programId` against `session.programId`. URL-guessing another student's program redirects to the session's own program.

---

## 5. SAP Integration — Hybrid Adapter Pattern

```typescript
// domain/data/adapter.ts — the contract
interface SAPAdapter {
  getStudent(id: string): Promise<Student | null>
  getProgram(id: string): Promise<Program | null>
  getPrograms(): Promise<Program[]>
  getLines(programId: string): Promise<CourseLine[]>
  getGroups(programId: string, period: string): Promise<CourseGroup[]>
  enrollStudent(studentId: string, groupIds: string[]): Promise<void>
  // Admin mutations
  createProgram(data: Omit<Program, 'id'>): Promise<Program>
  updateProgram(id: string, data: Partial<Program>): Promise<Program>
  deleteProgram(id: string): Promise<void>
  publishProgram(id: string): Promise<Program>
  unpublishProgram(id: string): Promise<Program>
  createLine(data: Omit<CourseLine, 'id'>): Promise<CourseLine>
  updateLine(id: string, data: Partial<CourseLine>): Promise<CourseLine>
  deleteLine(id: string): Promise<void>
  createCourse(data: Omit<Course, 'id'>): Promise<Course>
  updateCourse(id: string, data: Partial<Course>): Promise<Course>
  deleteCourse(id: string): Promise<void>
  createGroup(data: Omit<CourseGroup, 'id'>): Promise<CourseGroup>
  updateGroup(id: string, data: Partial<CourseGroup>): Promise<CourseGroup>
  deleteGroup(id: string): Promise<void>
}

// domain/data/index.ts — swap here to go live
export const db: SAPAdapter = new MockSAPAdapter()
// future: export const db: SAPAdapter = new RealSAPAdapter()
```

---

## 6. Data Model

```typescript
// ── Programs & Courses ──────────────────────────────────────

interface Program {
  id: string                    // "cs-ai" | "matematicas"
  name: string
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  totalCredits: number
  totalSemesters: number
  creditsBySemester: number[]   // [17, 16, 17, ...]
  courses: Course[]
}

interface Course {
  id: string                    // "PCIA5000"
  name: string
  credits: number
  hoursPresential: number
  hoursIndependent: number
  lineId: string                // foreign key → CourseLine
  semester: number              // 1–9, position in pensum
  prerequisites: string[]       // course IDs
  area: string
  sequenceOrder?: number        // only for SEQUENTIAL lines
  programId: string
}

// ── Lines (enrollment categories) ───────────────────────────

type SequenceType = 'SEQUENTIAL' | 'FREE'

interface CourseLine {
  id: string
  name: string                  // "Obligatorias" | "Humanidades" | "Optativas" | ...
  programId: string
  sequenceType: SequenceType
  continuationPropagates: boolean  // true = Humanidades: choice at level 1 locks level 2
  minCredits?: number           // FREE lines only — student must reach this to fill the line
  displayOrder: number          // section position in enrollment dashboard
  description?: string
}

// For SEQUENTIAL lines, required credits = auto-computed by engine (sum of credits per level).
// For FREE lines, required credits = line.minCredits (declared by admin).

// ── Schedule ────────────────────────────────────────────────

type Weekday = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT'

interface TimeSlot {
  day: Weekday
  startTime: string             // "08:00"
  endTime: string               // "10:00"
  room?: string
}

interface CourseGroup {
  id: string
  courseId: string
  programId: string
  period: string                // "2026-1"
  professor?: string
  slots: TimeSlot[]
  capacity: number
  enrolled: number
}

// ── Student ──────────────────────────────────────────────────

interface Student {
  id: string
  name: string
  programId: string
  academicRecord: CourseAttempt[]
}

type AttemptStatus = 'APPROVED' | 'FAILED' | 'IN_PROGRESS' | 'WITHDRAWN'

interface CourseAttempt {
  courseId: string
  period: string                // "2025-1"
  grade?: number
  status: AttemptStatus
  groupId?: string
}

// ── Engine output types ──────────────────────────────────────

type CourseStatus =
  | 'AVAILABLE'       // can enroll
  | 'BLOCKED'         // prereq not met or sequence locked
  | 'ENROLLED'        // selected this session (not yet confirmed)
  | 'APPROVED'        // passed — excluded from main sections, shown in CompletedAccordion
  | 'FAILED'          // failed, eligible to retry
  | 'IN_PROGRESS'     // currently enrolled this period

interface EligibleCourse extends Course {
  status: CourseStatus
  blockedReason?: string        // e.g. "Prerequisite: Ingeniería de Software not approved"
  availableGroups: CourseGroup[]
}

interface EnrollmentSections {
  obligatorias: EligibleCourse[]
  humanidades: EligibleCourse[]
  optativas: EligibleCourse[]
  electivas: EligibleCourse[]
  externas: EligibleCourse[]
  completedByLine: Record<string, EligibleCourse[]>  // for CompletedAccordion per section
}

interface LineProgress {
  line: CourseLine
  creditsApproved: number       // capped at required credits — excess not counted
  creditsRequired: number       // computed (SEQUENTIAL) or declared (FREE)
  isFilled: boolean
  excessCredits: number         // approved beyond cap (not counted in total)
}

interface ScheduleConflict {
  groupA: CourseGroup
  groupB: CourseGroup
  conflictingSlot: TimeSlot
}

interface OptimalSchedule {
  groups: CourseGroup[]
  totalCredits: number
  conflicts: ScheduleConflict[] // empty if truly optimal
}
```

---

## 7. Domain Engine

All functions are pure (no async, no side effects). The adapter is the only async boundary.

### `academic-resolver.ts`
```
getApprovedCourseIds(student)                → string[]
getPendingCourses(student, program)          → Course[]      // failed or never taken, in prior semesters
getRealSemester(student, program)            → number        // derived from credits + pending, not calendar
getLineProgress(student, line, program)      → LineProgress  // capped at required credits
getTotalProgress(student, program, lines)    → { approved: number, total: number }
getLineRequiredCredits(line, courses)        → number        // sum per level (SEQ) or minCredits (FREE)
```

### `sequence-manager.ts`
```
getAvailableInLine(student, line, program)   → Course[]
  // SEQUENTIAL: returns only the next unfinished level
  // SEQUENTIAL + continuationPropagates: filters level 2+ by the course chosen at level 1
  // FREE: returns all unapproved courses in the line

getChosenContinuation(student, line)         → string | null
  // returns courseId of the level-1 choice (for Humanidades-style lines)

isSequenceUnlocked(student, line, order)     → boolean
```

### `course-filter.ts`
```
getCourseStatus(course, student, line)       → { status: CourseStatus, reason?: string }
getEligibleCourses(student, program, lines, groups) → EligibleCourse[]
getSections(eligible, lines)                 → EnrollmentSections
  // APPROVED courses excluded from main arrays, placed in completedByLine
```

### `schedule-optimizer.ts`
```
hasTimeConflict(groupA, groupB)              → boolean
detectConflicts(groups)                      → ScheduleConflict[]
suggestOptimal(eligible, targetCredits?)     → OptimalSchedule
  // objective-based search: maximize priority + credits with zero conflicts (deterministic tie-breakers)
```

---

## 8. Component Hierarchy

### Student-facing — `components/enrollment/`

```
StudentLayout                 ← rendered by $programId/_layout.tsx
├── TopNav                    ← program name, student name, nav links, logout
├── SemesterBadge             ← "Semester 4 of 9"
└── EnrollmentSidebar
    ├── LineProgressBar[]     ← one per line, capped credits
    ├── SelectedCoursesList   ← courses picked this session
    ├── CreditCounter         ← selected credits / typical semester load
    └── GoToScheduleButton    ← primary CTA → /schedule

EnrollmentDashboard           ← rendered by $programId/index.tsx
└── CourseSection[]           ← one per line, ordered by displayOrder
    ├── SectionHeader         ← line name + mini progress + available badge
    ├── CourseCard[]          ← AVAILABLE | BLOCKED | IN_PROGRESS
    │   ├── CourseStatusBadge
    │   ├── CreditChip        ← "3cr · 4H · 5Ti"
    │   ├── PrerequisiteTooltip ← shown on BLOCKED
    │   └── GroupSelector     ← dropdown on AVAILABLE
    └── CompletedAccordion    ← collapsed by default; APPROVED courses, read-only

Default expand state:
  - Obligatorias → always expanded
  - Humanidades  → always expanded (if line exists in program)
  - Optativas    → collapsed
  - Electivas    → collapsed
  - Externas     → collapsed

ScheduleBuilder               ← rendered by $programId/schedule.tsx
├── WeeklyGrid
│   ├── TimeColumn            ← 07:00–21:00
│   ├── DayColumn[] (MON–SAT)
│   │   └── TimeBlock[]       ← course chip, colored by line
│   └── ConflictOverlay       ← red highlight on overlapping blocks
└── ConflictAlert[]           ← list of conflicting pairs with resolution hint

AcademicHistory               ← rendered by $programId/history.tsx
├── StatusFilter              ← ALL | APPROVED | FAILED | IN_PROGRESS
└── PeriodGroup[]             ← grouped by "2024-1", "2024-2" ...
    └── HistoryCourseRow[]    ← course name, grade, status, period
```

### Admin-facing — `components/admin/`

```
AdminLayout
├── AdminSidebar              ← Programs | Lines | Courses | Groups | Students
└── AdminTopBar               ← breadcrumb + admin name

ProgramEditor                 ← /admin/programs/:id
├── ProgramForm               ← name, semester plan, total credits, status
└── PublishChecklist          ← computed blockers + "Publish program" action

LineEditor                    ← /admin/lines/:id
├── LineForm                  ← name, sequenceType toggle, continuationPropagates toggle,
│                                minCredits (shown only if FREE), displayOrder
└── LineCoursesTable          ← courses in this line
    ├── CourseRow             ← id, name, credits, sequenceOrder (if SEQUENTIAL)
    └── AddCourseButton       ← search existing courses and assign to line

CourseEditor                  ← /admin/courses/:id
└── CourseForm
    ├── PrerequisiteSelector  ← multi-select from same program's courses
    └── LineSelector          ← assigns course to a line (updates lineId + sequenceOrder)

GroupEditor                   ← /admin/groups/:id
└── GroupForm
    ├── TimeSlotEditor        ← add/remove rows: day + startTime + endTime + room
    └── MiniWeeklyPreview     ← live 5-column grid preview of entered slots
```

### Shared primitives — `components/ui/`

`StatusBadge` · `CreditChip` · `ProgressBar` · `Tooltip` · `EmptyState` · `ConfirmDialog` · `SectionAccordion`

---

## 9. Key UI Behaviors

### Enrollment dashboard defaults
- Sections ordered by `CourseLine.displayOrder`
- Obligatorias and Humanidades expanded on load
- Optativas, Electivas, Externas collapsed — show available count + mini progress bar in header
- APPROVED courses hidden in `CompletedAccordion` (collapsed, per section)

### Completed courses & progress
- Sidebar shows per-line progress bars capped at required credits
- Extra credits beyond the cap shown as `+Xcr excess` — not counted in total
- Total progress = sum of capped credits across all lines / program.totalCredits
- History page (`/history`) is the full audit trail: all attempts, all periods, filterable by status

### Humanidades continuation
- When `line.continuationPropagates = true`: the course chosen at `sequenceOrder: 1` is stored in `CourseAttempt`. At `sequenceOrder: 2`, `sequence-manager` filters the catalog to only show continuations of that specific choice.
- Label shown on card: "Continuation of [H-I course name] ✓"

### Schedule builder (separate page)
- Students arrive here after selecting courses on the dashboard
- Pick a group for each selected course
- WeeklyGrid updates in real time — conflicts highlighted in red
- ConflictAlert lists each conflicting pair with which time slot overlaps
- "Suggest optimal" button runs `optimizer.suggestOptimal()` and fills the grid

### Admin line editor
- `sequenceType` toggle: switching FREE → SEQUENTIAL shows `sequenceOrder` column in course table; switching SEQUENTIAL → FREE hides it and shows `minCredits` field
- `continuationPropagates` toggle only visible when `sequenceType = SEQUENTIAL`
- Deleting a line requires confirmation and warns if courses are still assigned to it

---

## 10. Admin Route Additions (vs. initial map)

Two new route pairs added: `/admin/lines` and `/admin/lines/:id`

```typescript
// routes.ts additions
layout("routes/admin/_layout.tsx", [
  index("routes/admin/index.tsx"),
  route("programs",      "routes/admin/programs/index.tsx"),
  route("programs/:id",  "routes/admin/programs/$id.tsx"),
  route("lines",         "routes/admin/lines/index.tsx"),       // NEW
  route("lines/:id",     "routes/admin/lines/$id.tsx"),         // NEW
  route("courses",       "routes/admin/courses/index.tsx"),
  route("courses/:id",   "routes/admin/courses/$id.tsx"),
  route("groups",        "routes/admin/groups/index.tsx"),
  route("groups/:id",    "routes/admin/groups/$id.tsx"),
  route("students",      "routes/admin/students/index.tsx"),
])
```

---

## 11. Open Questions (resolved)

| Question | Decision |
|---|---|
| SAP integration | Hybrid: typed mock adapter now, real adapter later — one-line swap |
| Authentication | Mock login: student ID form, session cookie |
| Program scope | Multi-program from start: `/:programId` dynamic segment |
| Admin panel | Full CRUD: programs, lines, courses, groups |
| Schedule | Full builder: group picker, weekly grid, conflict detection |
| Routing strategy | Config-based: explicit `routes.ts`, folder structure for org only |
| APPROVED visibility | Dashboard: CompletedAccordion (collapsed). Full record: `/history` |
| Electivas/Externas default | Collapsed — expand on demand |
| Schedule page | Separate route: `/:programId/schedule` |
| Progress capping | SEQUENTIAL: auto-computed from levels. FREE: admin-declared `minCredits` |
| Line type definition | `name` + `sequenceType` + `continuationPropagates` — no hardcoded type enum |
| Program publishing | Allowed only when mandatory checklist is fully satisfied |

---

## 12. Gap Closures for Implementation Readiness

This section formalizes previously underspecified areas so the spec is directly actionable for planning and implementation.

### 12.1 Elective Pre-enrollment Workflow

**Purpose:** Allow students to request faculty approval for electives before final enrollment.

**States:**
`DRAFT` → `SUBMITTED` → (`APPROVED` | `REJECTED` | `EXPIRED`)  
Only `APPROVED` requests unlock final enrollment for the associated elective group.

**Data model additions:**

```typescript
type PreEnrollmentStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'EXPIRED'

interface PreEnrollmentRequest {
  id: string
  studentId: string
  programId: string
  courseId: string
  preferredGroupIds: string[]
  rationale?: string
  status: PreEnrollmentStatus
  reviewerId?: string
  reviewerComment?: string
  submittedAt?: string
  decidedAt?: string
  expiresAt?: string
}
```

**Route + UX additions:**
- Student dashboard: "Request approval" action for electives requiring approval.
- New student page: `/:programId/pre-enrollment` to view request history and statuses.
- Admin queue: `/admin/students` includes "Pending pre-enrollment" tab with approve/reject actions.

**Rules:**
1. A student may have at most one active (`DRAFT` or `SUBMITTED`) request per course and period.
2. Rejected requests can be resubmitted only with edited rationale or different group preferences.
3. Requests auto-expire at period close; expired requests do not unlock enrollment.

### 12.2 Auditability and Data Privacy Controls

**Audit event model:**

```typescript
type AuditAction =
  | 'LOGIN'
  | 'LOGOUT'
  | 'PRE_ENROLLMENT_SUBMITTED'
  | 'PRE_ENROLLMENT_DECIDED'
  | 'COURSE_SELECTED'
  | 'COURSE_UNSELECTED'
  | 'ENROLLMENT_CONFIRMED'
  | 'ENROLLMENT_REJECTED'

interface AuditEvent {
  id: string
  timestamp: string
  actorId: string
  actorRole: 'STUDENT' | 'ADMIN' | 'SYSTEM'
  studentId: string
  programId: string
  action: AuditAction
  entityType: 'COURSE' | 'GROUP' | 'PRE_ENROLLMENT' | 'SESSION'
  entityId: string
  metadata: Record<string, string>
}
```

**Privacy controls:**
1. **Data minimization:** Store only fields required for enrollment, audit, and legal traceability.
2. **Role-based access:** Students can view only their own audit-relevant records; admins see scoped program data.
3. **Retention policy:** Enrollment/audit records retained for compliance window (institution-configured), then archived.
4. **Sensitive data handling:** Session identifiers and personal fields are never logged in plain text metadata.

### 12.3 SAP Failure and Degradation Strategy

**Failure classes:**
- `AUTH_FAILURE` (invalid SAP credentials/session)
- `UPSTREAM_TIMEOUT` (SAP does not respond in allowed time)
- `UPSTREAM_UNAVAILABLE` (service down)
- `PARTIAL_DATA` (history loaded but groups/prereqs unavailable)
- `DATA_CONFLICT` (SAP data violates local assumptions, e.g., missing course referenced by attempt)

**Behavior by class:**
1. `AUTH_FAILURE` → force re-login, preserve intended destination.
2. `UPSTREAM_TIMEOUT`/`UPSTREAM_UNAVAILABLE` → show non-blocking outage banner and retry CTA; disable final enrollment actions.
3. `PARTIAL_DATA` → render available sections; mark impacted courses as temporarily unavailable with explicit reason.
4. `DATA_CONFLICT` → block affected flow and show support escalation message with trace ID.

**Operational safeguards:**
- Idempotent enrollment confirmation key per student+period action.
- Correlation/trace ID attached to every adapter call and surfaced in user-safe error states.

### 12.4 Schedule Optimizer Definition of "Best"

To satisfy the requirement of proposing the **best** schedule, optimizer behavior is explicitly defined:

**Optimization objective (in order):**
1. Zero time conflicts (hard constraint).
2. Maximize weighted course priority:
   - pending mandatory from prior semesters (weight 5)
   - current-semester mandatory (4)
   - sequential optativas/humanidades unlocked next (3)
   - electivas (2)
   - externas (1)
3. Maximize credits up to target load.
4. Minimize intra-day gaps and late-evening slots (tie-breakers).

**Algorithm policy:**
- For up to 8 selected courses: bounded exhaustive search with branch-and-bound pruning.
- Above 8: deterministic heuristic seeded by course priority and smallest-domain-first group selection.
- Output includes `strategyUsed: 'EXACT' | 'HEURISTIC'` so UX can label recommendations accurately.

This removes ambiguity between "optimal" and "first valid" schedules.

### 12.5 Acceptance Criteria and Test Coverage

Implementation is complete only when all criteria below pass:

| Area | Acceptance criteria | Test level |
|---|---|---|
| Pre-enrollment | Student can submit request, admin can decide, status gates enrollment correctly | unit + integration + route action |
| Prerequisites | Course with unmet prereq is blocked with explicit reason text | unit + UI loader snapshot |
| Humanidades continuation | Only valid continuation after level-1 approval is shown | unit + integration |
| SAP degradation | Partial/outage states render explicit UX and block unsafe actions | integration + e2e |
| Schedule suggestion | Returned schedule is conflict-free and respects objective ordering | unit + property-based cases |
| Auditability | Critical actions emit immutable audit events with actor/action/entity | integration |
| Privacy | Logs and responses exclude sensitive raw session/personal identifiers | unit + integration |
| Program publishing | Admin cannot publish while checklist has blockers; publish succeeds once all mandatory requisites are satisfied | unit + integration + admin action |
| Program versioning | Published edits create new version; existing students stay pinned to assigned version unless migrated explicitly | unit + integration + migration test |
| Seat concurrency | Competing enrollments never exceed capacity; one winner, deterministic failure for others | integration + load/concurrency |
| Approval SLA | Requests receive due dates, reminders, and escalation when overdue | integration + admin action |
| Catalog audit | Program/line/course/prereq edits produce immutable audit trail with before/after diff | integration |
| Release safety | Schema/data migrations are backward-compatible and include rollback or compensating path | migration + e2e smoke |

No placeholder ("TBD/TODO") acceptance items are allowed for these areas in planning or implementation specs.

### 12.6 Program Publishing Gate (Mandatory Requisites)

Admins can CRUD programs in `DRAFT` status, but **publishing is gated** by a mandatory checklist.

**Publishing checklist (all required):**
1. Program has non-empty `name`, `totalSemesters`, and `creditsBySemester`.
2. `sum(creditsBySemester) === totalCredits`.
3. At least one `Obligatorias` line exists for the program.
4. Every semester from `1..totalSemesters` has at least one mandatory course assigned.
5. Every mandatory course has valid prerequisite references within the same program (no dangling IDs).
6. No prerequisite cycles exist in mandatory courses.
7. At least one active group exists for each mandatory course in the current enrollment period.

**Behavior:**
- If any checklist item fails, `publishProgram()` returns validation errors and program remains `DRAFT`.
- If all pass, status changes to `PUBLISHED` and an audit event is emitted.
- Any edit that invalidates a published program forces status back to `DRAFT` with explicit blockers shown in `PublishChecklist`.

### 12.7 Program Versioning and Cohort Pinning

To avoid breaking active students, published programs are immutable in-place.

**Rules:**
1. Any structural edit to a `PUBLISHED` program (credits, semesters, mandatory courses, prerequisites, line definitions) creates a new version in `DRAFT`.
2. Students are pinned to a `programVersionId` at first enrollment period entry.
3. Migration between versions is explicit, admin-triggered, and auditable with a dry-run preview.
4. Legacy versions can be `ARCHIVED` only when no active students are pinned.

### 12.8 Enrollment Concurrency and Capacity Integrity

Enrollment confirmation must be race-safe.

**Rules:**
1. Enrollment write path uses atomic capacity check + increment at storage boundary.
2. `enrollStudent()` is idempotent per `studentId + period + requestId`.
3. On contention for final seat, exactly one request succeeds; others receive `CAPACITY_EXCEEDED`.
4. Partial success is disallowed: batch enrollment either commits fully or returns conflict details.

### 12.9 Pre-enrollment SLA, Notifications, and Escalation

Pre-enrollment requires explicit operational timing.

**Rules:**
1. Every `SUBMITTED` request gets `dueAt` based on institution policy (e.g., N business days).
2. Notifications are emitted on submit, approve, reject, due-soon, overdue.
3. Overdue requests escalate to designated admin role and appear at top of queue.
4. Student UI always shows current SLA state and expected next action.

### 12.10 Academic Policy Edge Cases

To preserve correctness across real academic histories:

1. **Retakes:** highest approved attempt satisfies prerequisite; failed attempts remain in audit history.
2. **Homologations/equivalencies:** support mapping `externalCourseId -> internalCourseId` with approval proof.
3. **Withdrawals:** `WITHDRAWN` does not satisfy prerequisites and does not consume approved credits.
4. **Cross-program equivalencies:** only admin-approved equivalency tables can satisfy prerequisites across programs.

### 12.11 Observability and Support Runbook

Operational monitoring requirements:

1. Define SLOs for adapter availability, enrollment confirmation latency, and pre-enrollment decision latency.
2. Emit metrics by failure class (`AUTH_FAILURE`, `UPSTREAM_TIMEOUT`, `UPSTREAM_UNAVAILABLE`, `PARTIAL_DATA`, `DATA_CONFLICT`).
3. Alerts trigger runbook actions with owner assignment and escalation thresholds.
4. User-facing trace IDs must map to internal logs for support triage.

### 12.12 Immutable Catalog Change Audit

Admin catalog mutations require immutable change logs:

1. Every create/update/delete on program, line, course, group, and prerequisite relation emits audit event.
2. Event stores before/after snapshot hash and human-readable diff summary.
3. Audit timeline is filterable by actor, program, period, and entity.
4. Audit records are append-only; corrections are additive events, never in-place mutation.

### 12.13 Release Safety, Migration, and Backfill

Before deploying schema or rule changes:

1. Migration scripts must preserve compatibility with previous published versions.
2. Backfill jobs must be idempotent and resumable.
3. Rollout includes verification checks for prerequisite graph integrity and credit totals.
4. Failed rollout requires rollback or compensating migration path documented in release notes.
