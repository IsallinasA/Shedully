# Domain Engine + Enrollment Dashboard — Design Spec
**Date:** 2026-04-10
**Stack:** React Router v7 SSR · TypeScript · Tailwind CSS v4 · DaisyUI 5 · Vitest
**Approach:** Vertical slices — each engine module immediately wired to visible UI

---

## 1. Scope

This slice implements the core intelligence of Schedully: a domain engine that reads a student's academic history and computes a personalized, filtered, sequenced list of courses for the current semester. It wires that engine into the enrollment dashboard (`/:programId`).

**In scope:**
- Data model expansion (`types.ts`, mock programs, mock students)
- `academic-resolver.ts` — real semester computation, approved/failed sets
- `course-filter.ts` — per-course status computation, dashboard section assembly
- `sequence-manager.ts` — Humanidades and Optativas sequential logic
- `$programId/_layout.tsx` — semester badge wired to resolver
- `$programId/index.tsx` — full enrollment dashboard with 4 stacked sections

**Out of scope:**
- Enrollment action (belongs in `/:programId/schedule`)
- Schedule builder, history view, suggestion route
- Admin CRUD
- Real SAP integration

---

## 2. Data Model

All changes in `app/domain/types.ts`.

### New types

```ts
interface Course {
  id: string
  name: string
  credits: number
  semester: number           // curriculum position (1–9)
  prerequisites: string[]    // course IDs that must be approved first
  lineId: string             // which CurriculumLine this belongs to
  sequenceOrder?: number     // sequential lines only: H-I=1, H-II=2; Opt-I=1, II=2, III=3
}

interface AcademicRecord {
  courseId: string
  status: 'approved' | 'failed' | 'in-progress'
}

type CourseStatus =
  | 'available'          // student can enroll
  | 'pending-retry'      // failed in a prior semester, must retake (highest priority)
  | 'blocked-prereq'     // prerequisites not yet met
  | 'blocked-approved'   // already passed, cannot re-enroll
  | 'blocked-sequence'   // sequential line: prior level not yet approved

interface CourseWithStatus {
  course: Course
  status: CourseStatus
  blockReason?: string   // e.g. "Requiere: Programación I, Cálculo Diferencial"
}

interface DashboardSection {
  section: CurriculumSection
  courses: CourseWithStatus[]  // sorted: pending-retry → available → blocked-*
}
```

### Expanded existing types

```ts
// Student gains:
academicHistory: AcademicRecord[]
humanidadesChoice?: string   // courseId of the H-I elective taken; determines H-II continuation

// CurriculumLine gains:
courses: Course[]
isSequential: boolean        // true for Humanidades and Optativas lines

// Program gains:
creditsBySemester: number[]  // e.g. [17, 16, 17, 18, 17, 16, 18, 16, 16] for CS-AI (155 cr, 9 sem)

// DataAdapter gains:
getCourses(programId: string): Promise<Course[]>
```

---

## 3. Mock Student Profiles

Four students covering all business rules. All accessible via the login form.

| studentId | Name | Program | Real Semester | Key scenarios exercised |
|---|---|---|---|---|
| `20201234` | Sofia Ramirez | CS-AI | 2 | Basic availability, prereq blocking, H-I shown (no choice yet) |
| `20205678` | Carlos Mendez | CS-AI | 5 | `pending-retry`, H-II unlocked (philosophy branch), Optativa II unlocked |
| `20204567` | Juan Martinez | Matemáticas | 4 | Different program curriculum, partial prereq chain |
| `20209999` | Laura Torres | CS-AI | 8 | Near-graduation: mostly `blocked-approved`, few remaining |

---

## 4. Engine Architecture

All engine files live in `app/domain/engine/`. All functions are **pure** — no async, no I/O, no React. They receive data as parameters and return computed values. Fully unit-testable in isolation.

### 4.1 `academic-resolver.ts`

```ts
// Walks creditsBySemester cumulatively until approvedCredits are exhausted.
// [17, 16, 17, ...] with 52 approved → semester 4
computeRealSemester(student: Student, program: Program): number

// Returns Set of courseIds with status 'approved'
getApprovedCourseIds(student: Student): Set<string>

// Returns Set of courseIds with status 'failed'
getFailedCourseIds(student: Student): Set<string>
```

**Wired to:** `$programId/_layout.tsx` loader — adds `realSemester` to loader return. Layout shell shows "Semestre X" badge next to student name.

### 4.2 `course-filter.ts`

```ts
// Applies rules in strict priority order (called only for non-sequential lines):
//   1. courseId in approvedIds → 'blocked-approved'
//   2. courseId in failedIds → 'pending-retry'
//   3. any prerequisite not in approvedIds → 'blocked-prereq' + blockReason
//   4. otherwise → 'available'
// Note: semester-range filtering happens upstream in buildDashboardSections,
// so this function only sees courses within realSemester + 1.
getCourseStatus(
  course: Course,
  approvedIds: Set<string>,
  failedIds: Set<string>
): { status: CourseStatus; blockReason?: string }

// Iterates all lines in program:
//   - Excludes courses where course.semester > realSemester + 1 (not yet in range)
//   - Non-sequential lines: calls getCourseStatus per course
//   - Sequential lines (isSequential === true): delegates to sequence-manager
// Returns sections sorted in display priority order:
//   obligatorias → optativas → electivas → externas
// Within each section, courses sorted: pending-retry → available → blocked-*
buildDashboardSections(
  student: Student,
  program: Program,
  courses: Course[],
  realSemester: number
): DashboardSection[]
```

**Wired to:** `$programId/index.tsx` loader — renders Obligatorias, Electivas, Externas sections immediately. Optativas section completes after sequence-manager slice.

### 4.3 `sequence-manager.ts`

```ts
// For a sequential line (Humanidades or Optativas):
//   - Find the lowest sequenceOrder not yet in approvedIds
//   - If sequenceOrder=1 not approved → return only sequenceOrder=1 courses ('available')
//   - If sequenceOrder=1 approved → return only the sequenceOrder=2 course that matches
//     student.humanidadesChoice (or all sequenceOrder=2 if no choice recorded)
//   - Courses at higher levels remain 'blocked-sequence' until prior level approved
//   - If all levels approved → return all as 'blocked-approved'
getNextInSequence(
  line: CurriculumLine,
  approvedIds: Set<string>,
  humanidadesChoice?: string
): CourseWithStatus[]
```

**Plugged into:** `buildDashboardSections` when `line.isSequential === true`. Completes the Optativas section on the dashboard.

---

## 5. Loader Orchestration

### `$programId/_layout.tsx` loader (extended)
```ts
// Already fetches: student, program, lines
// Adds:
const realSemester = computeRealSemester(student, program)
// Returns: { student, program, lines, realSemester, approvedCredits }
```

### `$programId/index.tsx` loader (new)
```ts
// Index loaders run in parallel with the layout loader — they cannot depend on
// the layout's computed values at the server level. Re-fetch independently.
const session = await getSessionUser(request)
const [student, program, courses] = await Promise.all([
  db.getStudent(session.studentId),
  db.getProgram(params.programId),
  db.getCourses(params.programId),
])
const realSemester = computeRealSemester(student, program)
const sections = buildDashboardSections(student, program, courses, realSemester)
return { sections, realSemester }
```

---

## 6. Dashboard UI

### Layout
Stacked sections, top-to-bottom priority order. All rendered server-side via the loader. Component receives `DashboardSection[]` and renders — no business logic inside components.

### Section block structure
Each section has:
- Colored left accent bar + uppercase section label + course count badge
- Accent colors: Obligatorias=red, Optativas=purple, Electivas=cyan, Externas=green

### Course card
- Course name (full) + credits + "Sem. X" position tag
- Status badge (pill):
  - `pending-retry` → red "Pendiente" (full opacity, red border)
  - `available` → green "Disponible" (full opacity, green border)
  - `blocked-prereq` → gray "Bloqueado" + inline reason (dimmed, gray border)
  - `blocked-approved` → gray strikethrough name + "Aprobado" (heavily dimmed)
  - `blocked-sequence` → gray "Bloqueado" + "Secuencia no desbloqueada" (dimmed)
- Blocked cards: `opacity-50`, no hover state
- Available/pending cards: full opacity, subtle hover lift

### Layout shell additions
`_layout.tsx` navbar: student name + "Semestre X" badge. Badge computed from `realSemester`, not hardcoded.

---

## 7. Vertical Slice Order

| Slice | Engine | UI wired |
|---|---|---|
| 1 | Types + mock data enrichment | — |
| 2 | `academic-resolver.ts` (TDD) | `_layout.tsx` semester badge |
| 3 | `course-filter.ts` (TDD) | `index.tsx` Obligatorias + Electivas + Externas |
| 4 | `sequence-manager.ts` (TDD) | `index.tsx` Optativas section complete |

Each slice: write failing test → implement → pass → wire UI → typecheck + build.

---

## 8. Testing Strategy

- **Engine tests:** pure unit tests, no jsdom, no React. Fast. Cover all `CourseStatus` transitions and edge cases for each function.
- **Key test cases:**
  - `computeRealSemester` with students at various credit totals
  - `getCourseStatus` for each of the 5 statuses
  - `getNextInSequence` with no H choice, H-I approved, H-II partially matching
  - `buildDashboardSections` integration: verifies section ordering and within-section sort
- **No UI tests in this slice** — engine is the focus; component rendering is verified by typecheck + build + manual dev server check.
