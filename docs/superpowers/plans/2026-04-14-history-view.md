# History View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the stub `history.tsx` with a loader-driven page that shows a credits/semesters summary and a full course record grouped by semester.

**Architecture:** New pure engine function `buildHistoryView` in `history-resolver.ts` receives student + program + courses and returns a `HistoryView` value object. The route loader calls it and returns the result; the component only renders. Types are added to the shared `types.ts`.

**Tech Stack:** React Router v7 SSR (loaders), TypeScript, Tailwind CSS v4, DaisyUI 5, Vitest

---

## File Map

| File | Action |
|------|--------|
| `app/domain/types.ts` | Add `HistoryCourseEntry`, `HistorySemester`, `HistorySummary`, `HistoryView` |
| `app/domain/engine/history-resolver.ts` | Create — `buildHistoryView` function |
| `app/domain/engine/history-resolver.test.ts` | Create — engine unit tests |
| `app/routes/$programId/history.tsx` | Full rewrite — loader + component |

---

## Task 1: Add history types to `app/domain/types.ts`

**Files:**
- Modify: `app/domain/types.ts`

- [ ] **Step 1: Append the four new interfaces to the bottom of `app/domain/types.ts`**

Open the file and add the following block after the last existing interface (`Program`):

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
  approvedCredits: number;       // from student.approvedCredits (authoritative)
  totalCredits: number;          // sum of program.creditsBySemester entries
  completedSemesters: number;    // count of semesters where failedCourses === 0
  totalSemesters: number;        // program.creditsBySemester.length
}

export interface HistoryView {
  summary: HistorySummary;
  semesters: HistorySemester[];  // sorted ascending by semesterNumber
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd /c/Users/frank/Desktop/schedully && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add app/domain/types.ts
git commit -m "feat: add HistoryView types to domain"
```

---

## Task 2: Write failing tests for `buildHistoryView`

**Files:**
- Create: `app/domain/engine/history-resolver.test.ts`

- [ ] **Step 1: Create the test file**

```ts
// app/domain/engine/history-resolver.test.ts
import { describe, expect, it } from "vitest";
import { buildHistoryView } from "./history-resolver";
import { mockStudents } from "~/domain/data/mock/students";
import { csAiProgram } from "~/domain/data/mock/programs/cs-ai";
import type { Program, Student } from "~/domain/types";

// Flatten all courses from all curriculum lines
const csAiCourses = csAiProgram.curriculumLines.flatMap((l) => l.courses);

const sofia  = mockStudents.find((s) => s.id === "20201234")!; // 18 cr, sem 1 only
const carlos = mockStudents.find((s) => s.id === "20205678")!; // 75 cr, sem 1-4 + H-I + Opt-I + PCIA5001 failed
const laura  = mockStudents.find((s) => s.id === "20209999")!; // 135 cr, sems 1-7 full

describe("buildHistoryView — summary", () => {
  it("Sofia: approvedCredits matches student.approvedCredits", () => {
    const view = buildHistoryView(sofia, csAiProgram, csAiCourses);
    expect(view.summary.approvedCredits).toBe(18);
  });

  it("Sofia: totalCredits is sum of creditsBySemester", () => {
    const view = buildHistoryView(sofia, csAiProgram, csAiCourses);
    expect(view.summary.totalCredits).toBe(155); // 18+17+17+18+17+17+18+16+17
  });

  it("Sofia: totalSemesters is program length", () => {
    const view = buildHistoryView(sofia, csAiProgram, csAiCourses);
    expect(view.summary.totalSemesters).toBe(9);
  });

  it("Sofia: completedSemesters is 1 (sem 1 has no failures)", () => {
    const view = buildHistoryView(sofia, csAiProgram, csAiCourses);
    expect(view.summary.completedSemesters).toBe(1);
  });

  it("Carlos: completedSemesters is 4 (sem 5 has a failure)", () => {
    const view = buildHistoryView(carlos, csAiProgram, csAiCourses);
    expect(view.summary.completedSemesters).toBe(4);
  });

  it("Laura: completedSemesters is 7 (all sems 1-7, no failures)", () => {
    const view = buildHistoryView(laura, csAiProgram, csAiCourses);
    expect(view.summary.completedSemesters).toBe(7);
  });
});

describe("buildHistoryView — semester grouping", () => {
  it("Sofia: produces exactly 1 semester block", () => {
    const view = buildHistoryView(sofia, csAiProgram, csAiCourses);
    expect(view.semesters).toHaveLength(1);
  });

  it("Sofia: semester 1 has 5 approved courses and 0 failed", () => {
    const view = buildHistoryView(sofia, csAiProgram, csAiCourses);
    const sem1 = view.semesters[0];
    expect(sem1.semesterNumber).toBe(1);
    expect(sem1.courses).toHaveLength(5);
    expect(sem1.failedCourses).toBe(0);
    expect(sem1.approvedCredits).toBe(18); // 4+4+4+3+3
  });

  it("Carlos: produces exactly 5 semester blocks (sems 1-5)", () => {
    const view = buildHistoryView(carlos, csAiProgram, csAiCourses);
    expect(view.semesters).toHaveLength(5);
  });

  it("Carlos: semester 5 has 1 failed course and 0 approved credits", () => {
    const view = buildHistoryView(carlos, csAiProgram, csAiCourses);
    const sem5 = view.semesters.find((s) => s.semesterNumber === 5)!;
    expect(sem5).toBeDefined();
    expect(sem5.failedCourses).toBe(1);
    expect(sem5.approvedCredits).toBe(0);
  });

  it("Carlos: semester 2 includes H-I (Humanidades, sequenceOrder 1, semester field 2)", () => {
    const view = buildHistoryView(carlos, csAiProgram, csAiCourses);
    const sem2 = view.semesters.find((s) => s.semesterNumber === 2)!;
    expect(sem2).toBeDefined();
    expect(sem2.courses.some((e) => e.course.id === "PCIA-H101")).toBe(true);
  });

  it("Carlos: semester 4 includes Opt-I (sequenceOrder 1, semester field 4)", () => {
    const view = buildHistoryView(carlos, csAiProgram, csAiCourses);
    const sem4 = view.semesters.find((s) => s.semesterNumber === 4)!;
    expect(sem4).toBeDefined();
    expect(sem4.courses.some((e) => e.course.id === "PCIA-O1")).toBe(true);
  });

  it("Laura: produces exactly 7 semester blocks", () => {
    const view = buildHistoryView(laura, csAiProgram, csAiCourses);
    expect(view.semesters).toHaveLength(7);
  });

  it("Laura: all semester blocks have failedCourses === 0", () => {
    const view = buildHistoryView(laura, csAiProgram, csAiCourses);
    expect(view.semesters.every((s) => s.failedCourses === 0)).toBe(true);
  });

  it("semesters are sorted ascending by semesterNumber", () => {
    const view = buildHistoryView(carlos, csAiProgram, csAiCourses);
    const nums = view.semesters.map((s) => s.semesterNumber);
    expect(nums).toEqual([...nums].sort((a, b) => a - b));
  });
});

describe("buildHistoryView — edge cases", () => {
  it("student with no history returns empty semesters and completedSemesters 0", () => {
    const empty: Student = {
      id: "test",
      fullName: "Empty",
      programId: "cs-ai",
      approvedCredits: 0,
      academicHistory: [],
    };
    const view = buildHistoryView(empty, csAiProgram, csAiCourses);
    expect(view.semesters).toHaveLength(0);
    expect(view.summary.completedSemesters).toBe(0);
    expect(view.summary.approvedCredits).toBe(0);
  });

  it("history entries for unknown courseIds are silently skipped", () => {
    const withUnknown: Student = {
      id: "test",
      fullName: "Test",
      programId: "cs-ai",
      approvedCredits: 4,
      academicHistory: [
        { courseId: "PCIA1001", status: "approved" },
        { courseId: "UNKNOWN-999", status: "approved" }, // not in courses array
      ],
    };
    const view = buildHistoryView(withUnknown, csAiProgram, csAiCourses);
    expect(view.semesters).toHaveLength(1);
    expect(view.semesters[0].courses).toHaveLength(1);
    expect(view.semesters[0].courses[0].course.id).toBe("PCIA1001");
  });

  it("in-progress entries are excluded from the history", () => {
    const withInProgress: Student = {
      id: "test",
      fullName: "Test",
      programId: "cs-ai",
      approvedCredits: 4,
      academicHistory: [
        { courseId: "PCIA1001", status: "approved" },
        { courseId: "PCIA1002", status: "in-progress" },
      ],
    };
    const view = buildHistoryView(withInProgress, csAiProgram, csAiCourses);
    expect(view.semesters[0].courses).toHaveLength(1);
    expect(view.semesters[0].courses[0].course.id).toBe("PCIA1001");
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
cd /c/Users/frank/Desktop/schedully && npx vitest run app/domain/engine/history-resolver.test.ts
```

Expected: all tests FAIL with `Cannot find module './history-resolver'`.

- [ ] **Step 3: Commit**

```bash
git add app/domain/engine/history-resolver.test.ts
git commit -m "test: add failing tests for buildHistoryView"
```

---

## Task 3: Implement `buildHistoryView`

**Files:**
- Create: `app/domain/engine/history-resolver.ts`

- [ ] **Step 1: Create the engine file**

```ts
// app/domain/engine/history-resolver.ts
import type {
  Course,
  HistoryCourseEntry,
  HistorySemester,
  HistorySummary,
  HistoryView,
  Program,
  Student,
} from "~/domain/types";

/**
 * Builds the academic history view for a student.
 *
 * - Groups approved/failed history entries by course.semester
 * - Skips in-progress entries and any courseId not found in the courses array
 * - Semesters sorted ascending by semesterNumber
 * - summary.approvedCredits uses student.approvedCredits (authoritative)
 */
export function buildHistoryView(
  student: Student,
  program: Program,
  courses: Course[],
): HistoryView {
  const courseById = new Map(courses.map((c) => [c.id, c]));

  // Group entries by semester number
  const bySemester = new Map<number, HistoryCourseEntry[]>();

  for (const record of student.academicHistory) {
    if (record.status === "in-progress") continue;

    const course = courseById.get(record.courseId);
    if (!course) continue;

    const existing = bySemester.get(course.semester) ?? [];
    existing.push({ course, status: record.status });
    bySemester.set(course.semester, existing);
  }

  // Build sorted semester list
  const semesters: HistorySemester[] = Array.from(bySemester.entries())
    .sort(([a], [b]) => a - b)
    .map(([semesterNumber, entries]) => {
      const approvedCredits = entries
        .filter((e) => e.status === "approved")
        .reduce((sum, e) => sum + e.course.credits, 0);
      const failedCourses = entries.filter((e) => e.status === "failed").length;
      return { semesterNumber, approvedCredits, failedCourses, courses: entries };
    });

  const totalCredits = program.creditsBySemester.reduce((a, b) => a + b, 0);

  const summary: HistorySummary = {
    approvedCredits: student.approvedCredits,
    totalCredits,
    completedSemesters: semesters.filter((s) => s.failedCourses === 0).length,
    totalSemesters: program.creditsBySemester.length,
  };

  return { summary, semesters };
}
```

- [ ] **Step 2: Run tests to confirm they all pass**

```bash
cd /c/Users/frank/Desktop/schedully && npx vitest run app/domain/engine/history-resolver.test.ts
```

Expected: all tests PASS.

- [ ] **Step 3: Run the full test suite to check for regressions**

```bash
cd /c/Users/frank/Desktop/schedully && npx vitest run
```

Expected: all tests PASS.

- [ ] **Step 4: Commit**

```bash
git add app/domain/engine/history-resolver.ts
git commit -m "feat: add buildHistoryView engine function"
```

---

## Task 4: Rewrite `app/routes/$programId/history.tsx`

**Files:**
- Modify: `app/routes/$programId/history.tsx`

- [ ] **Step 1: Replace the file contents entirely**

```tsx
// app/routes/$programId/history.tsx
import { redirect } from "react-router";
import type { Route } from "./+types/history";
import { getDataAdapter } from "~/domain/data";
import { getSessionUser } from "~/domain/data/session.server";
import { buildHistoryView } from "~/domain/engine/history-resolver";
import type { HistorySemester } from "~/domain/types";

export async function loader({ request, params }: Route.LoaderArgs) {
  const sessionUser = await getSessionUser(request);
  if (!sessionUser) return redirect("/login");

  const adapter = getDataAdapter();
  const [student, program, courses] = await Promise.all([
    adapter.getStudent(sessionUser.studentId),
    adapter.getProgram(params.programId!),
    adapter.getCourses(params.programId!),
  ]);

  if (!student || !program) {
    throw new Response("No encontrado", { status: 404 });
  }

  return buildHistoryView(student, program, courses);
}

function SemesterBlock({ sem }: { sem: HistorySemester }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <span className="font-semibold text-sm">
          Semestre {sem.semesterNumber}
        </span>
        <span className="text-xs text-base-content/60">
          {sem.approvedCredits} cr aprobados
        </span>
        {sem.failedCourses > 0 && (
          <span className="badge badge-sm badge-error">
            {sem.failedCourses} reprobado{sem.failedCourses > 1 ? "s" : ""}
          </span>
        )}
      </div>
      <div className="space-y-1">
        {sem.courses.map(({ course, status }) => (
          <div
            key={course.id}
            className="flex items-center justify-between bg-base-100 border border-base-content/10 rounded-lg px-3 py-2"
          >
            <span className="text-sm font-medium">{course.name}</span>
            {status === "approved" ? (
              <span className="badge badge-sm badge-success badge-soft">
                Aprobado
              </span>
            ) : (
              <span className="badge badge-sm badge-error badge-soft">
                Reprobado
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ProgramHistory({ loaderData }: Route.ComponentProps) {
  const { summary, semesters } = loaderData;
  const pct = Math.min(
    100,
    Math.round((summary.approvedCredits / summary.totalCredits) * 100),
  );

  return (
    <section className="space-y-6 max-w-4xl">
      <h1 className="text-2xl font-bold">Historial Academico</h1>

      {/* Summary cards */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="card bg-base-100 border border-base-content/20">
          <div className="card-body p-4 gap-3">
            <p className="text-xs uppercase tracking-wide text-base-content/60 font-semibold">
              Creditos aprobados
            </p>
            <p className="text-2xl font-bold">
              {summary.approvedCredits}{" "}
              <span className="text-base font-normal text-base-content/60">
                / {summary.totalCredits} cr
              </span>
            </p>
            <div className="w-full h-2 rounded-full bg-base-300 overflow-hidden">
              <div
                className="h-full bg-success rounded-full transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-xs text-base-content/60">{pct}% completado</p>
          </div>
        </div>

        <div className="card bg-base-100 border border-base-content/20">
          <div className="card-body p-4 gap-3">
            <p className="text-xs uppercase tracking-wide text-base-content/60 font-semibold">
              Semestres completados
            </p>
            <p className="text-2xl font-bold">
              {summary.completedSemesters}{" "}
              <span className="text-base font-normal text-base-content/60">
                de {summary.totalSemesters}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Semester list */}
      {semesters.length === 0 ? (
        <p className="text-sm text-base-content/60">
          Aun no tienes cursos cursados.
        </p>
      ) : (
        <div className="space-y-4">
          {semesters.map((sem) => (
            <SemesterBlock key={sem.semesterNumber} sem={sem} />
          ))}
        </div>
      )}
    </section>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd /c/Users/frank/Desktop/schedully && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Run the full test suite one final time**

```bash
cd /c/Users/frank/Desktop/schedully && npx vitest run
```

Expected: all tests PASS.

- [ ] **Step 4: Commit**

```bash
git add app/routes/'$programId'/history.tsx
git commit -m "feat: implement history view with loader and semester grouping"
```
