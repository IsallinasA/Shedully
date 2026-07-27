# History View Design

**Date:** 2026-04-14
**Branch:** foundation
**Feature:** Academic History View (`/cs-ai/history`)

---

## Goal

Replace the stub `history.tsx` with a fully functional view that shows two things in one page:

1. **Progress summary** — total approved credits vs. program total, with a progress bar, and semesters completed vs. program length.
2. **Full course record** — every course the student has attempted, grouped chronologically by semester, with a pass/fail status badge on each entry.

---

## Data Model

Four new types added to `app/domain/types.ts`:

```ts
export interface HistoryCourseEntry {
  course: Course;
  status: "approved" | "failed";
}

export interface HistorySemester {
  semesterNumber: number;        // curriculum position (1–9)
  approvedCredits: number;       // credits earned this semester
  failedCourses: number;         // count of failed attempts this semester
  courses: HistoryCourseEntry[]; // all entries for this semester
}

export interface HistorySummary {
  approvedCredits: number;       // total approved credits (from student.approvedCredits)
  totalCredits: number;          // sum of all program.creditsBySemester entries
  completedSemesters: number;    // semesters where failedCourses === 0
  totalSemesters: number;        // program.creditsBySemester.length
}

export interface HistoryView {
  summary: HistorySummary;
  semesters: HistorySemester[];  // sorted ascending by semesterNumber
}
```

---

## Engine Function

**New file:** `app/domain/engine/history-resolver.ts`

```ts
export function buildHistoryView(
  student: Student,
  program: Program,
  courses: Course[],
): HistoryView
```

### Logic

1. Build a `courseById: Map<string, Course>` from the `courses` array.
2. Iterate `student.academicHistory`:
   - Skip entries with `status === "in-progress"` (not relevant to history).
   - Skip entries whose `courseId` is not in `courseById` (graceful unknown-course handling).
3. Group `HistoryCourseEntry` objects by `course.semester` into a `Map<number, HistoryCourseEntry[]>`.
4. For each semester group, compute:
   - `approvedCredits`: sum of `course.credits` for entries with `status === "approved"`.
   - `failedCourses`: count of entries with `status === "failed"`.
5. Sort semester groups ascending by `semesterNumber`.
6. Compute `HistorySummary`:
   - `approvedCredits`: use `student.approvedCredits` (authoritative source, not re-computed).
   - `totalCredits`: `program.creditsBySemester.reduce((a, b) => a + b, 0)`.
   - `completedSemesters`: count of semester groups where `failedCourses === 0`.
   - `totalSemesters`: `program.creditsBySemester.length`.

---

## Route: `app/routes/$programId/history.tsx`

Full rewrite of the current stub. Follows the same loader pattern as `index.tsx`.

### Loader

Fetches student + program + courses in parallel (`Promise.all`), then calls `buildHistoryView`. Returns the `HistoryView` directly (no extra fields needed).

```ts
export async function loader({ params }: Route.LoaderArgs) {
  const [student, program, courses] = await Promise.all([...]);
  return buildHistoryView(student, program, courses);
}
```

### Component Layout

```
┌─────────────────────────────────────────────────────┐
│  Historial Académico                                │
│                                                     │
│  ┌──────────────────┐  ┌──────────────────────┐    │
│  │ 75 / 159 cr      │  │ 4 de 9 semestres     │    │
│  │ ████████░░░░ 47% │  │ completados          │    │
│  └──────────────────┘  └──────────────────────┘    │
│                                                     │
│  ── Semestre 1 · 18 cr aprobados ─────────────────│
│  │ Fundamentos de Programacion          Aprobado ✓ │
│  │ Calculo Diferencial                  Aprobado ✓ │
│  │ ...                                             │
│                                                     │
│  ── Semestre 5 · 0 cr aprobados · 1 reprobado ───│
│  │ Inteligencia Artificial I            Reprobado ✗│
└─────────────────────────────────────────────────────┘
```

**Summary cards** (DaisyUI `stats`): two side-by-side — credits with progress bar, semesters completed.

**Semester sections**: one per `HistorySemester`, with a section header showing:
- Semester number
- Approved credits for that semester
- Failed count badge (only shown if `failedCourses > 0`)

**Course rows**: name on the left, status badge on the right.
- Approved → green badge
- Failed → red badge

**Empty state**: if `semesters.length === 0`, render a friendly message: _"Aún no tienes cursos cursados."_

---

## Tests: `app/domain/engine/history-resolver.test.ts`

Three scenarios using existing mock data:

| Student | Expected output |
|---------|----------------|
| Sofia (18 cr, sem 1 only) | 1 semester block · summary `18 / 159 cr` · `1 completedSemester` |
| Carlos (75 cr, sems 1–4 + extras + PCIA5001 failed) | 5 semester blocks · sem 5 has `failedCourses: 1` · `completedSemesters: 4` |
| Laura (135 cr, sems 1–7 full) | 7 semester blocks · all `failedCourses: 0` · `completedSemesters: 7` |

---

## Files Changed

| File | Action |
|------|--------|
| `app/domain/types.ts` | Add `HistoryCourseEntry`, `HistorySemester`, `HistorySummary`, `HistoryView` |
| `app/domain/engine/history-resolver.ts` | New — `buildHistoryView` function |
| `app/domain/engine/history-resolver.test.ts` | New — 3 test scenarios |
| `app/routes/$programId/history.tsx` | Full rewrite — loader + component |

No other files are modified.
