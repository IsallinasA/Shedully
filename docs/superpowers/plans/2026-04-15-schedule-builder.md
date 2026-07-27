# Schedule Builder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add course selection toggling to the enrollment dashboard and a fully functional schedule page with a CSS Grid weekly view and real-time conflict detection.

**Architecture:** Domain-first — types and engine live in `app/domain/`, session state is stored in the existing cookie, the schedule page is a server-rendered React Router route that loads groups + session state and calls `detectConflicts` in the loader.

**Tech Stack:** React Router v7 (SSR), TypeScript, Tailwind CSS v4, DaisyUI 5, Vitest, `useFetcher` for non-navigating form submissions.

---

## File Structure

| File | Action | Responsibility |
|------|--------|---------------|
| `app/domain/types.ts` | Modify | Add `Weekday`, `TimeSlot`, `CourseGroup` |
| `app/domain/data/adapter.ts` | Modify | Add `getCourseGroups` to `DataAdapter` interface |
| `app/domain/data/mock/groups.ts` | Create | Mock groups (2 per course) for CS-AI |
| `app/domain/data/mock/adapter.ts` | Modify | Implement `getCourseGroups` |
| `app/domain/data/session.server.ts` | Modify | Add 4 selection session helpers |
| `app/domain/engine/schedule-optimizer.ts` | Create | `detectConflicts` pure function |
| `app/domain/engine/schedule-optimizer.test.ts` | Create | 6 test scenarios |
| `app/routes/$programId/index.tsx` | Modify | `action` + toggle button on cards + selection banner |
| `app/routes/$programId/schedule.tsx` | Rewrite | Loader + action + CSS Grid + group panel |

---

### Task 1: Domain types + adapter interface

**Files:**
- Modify: `app/domain/types.ts`
- Modify: `app/domain/data/adapter.ts`

- [ ] **Step 1: Add `Weekday`, `TimeSlot`, `CourseGroup` to `app/domain/types.ts`**

Append after the closing brace of `HistoryView` (line 92):

```ts
export type Weekday = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT";

export interface TimeSlot {
  day: Weekday;
  startHour: number; // 7 = 7:00, 9 = 9:00
  endHour: number;   // exclusive: 9 means ends at 9:00
  room?: string;
}

export interface CourseGroup {
  id: string;
  courseId: string;
  programId: string;
  period: string;       // e.g. "2026-1"
  professor?: string;
  slots: TimeSlot[];    // a course can meet on multiple days
  capacity: number;
  enrolled: number;
}
```

- [ ] **Step 2: Add `getCourseGroups` to `app/domain/data/adapter.ts`**

Replace the file content with:

```ts
import type { Course, CourseGroup, Program, Student } from "../types";

export interface DataAdapter {
  getStudent(studentId: string): Promise<Student | null>;
  getProgram(programId: string): Promise<Program | null>;
  getPrograms(): Promise<Program[]>;
  getCourses(programId: string): Promise<Course[]>;
  getCourseGroups(programId: string): Promise<CourseGroup[]>;
}
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx tsc --noEmit`

Expected: No errors (mock adapter will need updating in Task 2, but it won't cause a compile error yet since TypeScript will just flag the missing method on the object literal).

- [ ] **Step 4: Commit**

```bash
git add app/domain/types.ts app/domain/data/adapter.ts
git commit -m "feat: add Weekday, TimeSlot, CourseGroup types and getCourseGroups adapter method"
```

---

### Task 2: Mock groups data + adapter implementation

**Files:**
- Create: `app/domain/data/mock/groups.ts`
- Modify: `app/domain/data/mock/adapter.ts`

- [ ] **Step 1: Create `app/domain/data/mock/groups.ts`**

```ts
import type { CourseGroup } from "~/domain/types";

/**
 * Two groups per course for CS-AI courses reachable by mock students.
 *
 * Sofia (student 20201234) has completed semester 1 → her available courses
 * are semester 2: PCIA2001–PCIA2005.
 *
 * Carlos (student 20205678) has completed semesters 1-4 + failed PCIA5001 →
 * his available/pending-retry courses are PCIA5001–PCIA5004.
 *
 * Intentional cross-course conflict:
 *   PCIA5002-B (TUE/THU 9–11) and PCIA5003-A (TUE/THU 9–11) share the same
 *   time slot. Selecting both triggers two Conflict entries (one per shared day).
 */
export const mockCourseGroups: CourseGroup[] = [
  // ── Semester 2 — Sofia's available courses ──────────────────────────────

  // PCIA2001 – Programacion Orientada a Objetos
  {
    id: "GRP-PCIA2001-A",
    courseId: "PCIA2001",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dra. Torres",
    capacity: 30,
    enrolled: 22,
    slots: [
      { day: "MON", startHour: 7, endHour: 9, room: "Sal 201" },
      { day: "WED", startHour: 7, endHour: 9, room: "Sal 201" },
    ],
  },
  {
    id: "GRP-PCIA2001-B",
    courseId: "PCIA2001",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dra. Torres",
    capacity: 30,
    enrolled: 18,
    slots: [
      { day: "TUE", startHour: 7, endHour: 9, room: "Sal 202" },
      { day: "THU", startHour: 7, endHour: 9, room: "Sal 202" },
    ],
  },

  // PCIA2002 – Calculo Integral
  {
    id: "GRP-PCIA2002-A",
    courseId: "PCIA2002",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Pena",
    capacity: 35,
    enrolled: 30,
    slots: [
      { day: "MON", startHour: 9, endHour: 11, room: "Sal 105" },
      { day: "WED", startHour: 9, endHour: 11, room: "Sal 105" },
    ],
  },
  {
    id: "GRP-PCIA2002-B",
    courseId: "PCIA2002",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Pena",
    capacity: 35,
    enrolled: 25,
    slots: [
      { day: "TUE", startHour: 9, endHour: 11, room: "Sal 106" },
      { day: "THU", startHour: 9, endHour: 11, room: "Sal 106" },
    ],
  },

  // PCIA2003 – Probabilidad y Estadistica
  {
    id: "GRP-PCIA2003-A",
    courseId: "PCIA2003",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Vargas",
    capacity: 30,
    enrolled: 20,
    slots: [
      { day: "TUE", startHour: 11, endHour: 13, room: "Sal 301" },
      { day: "THU", startHour: 11, endHour: 13, room: "Sal 301" },
    ],
  },
  {
    id: "GRP-PCIA2003-B",
    courseId: "PCIA2003",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Vargas",
    capacity: 30,
    enrolled: 15,
    slots: [
      { day: "WED", startHour: 11, endHour: 13, room: "Sal 302" },
      { day: "FRI", startHour: 11, endHour: 13, room: "Sal 302" },
    ],
  },

  // PCIA2004 – Ingles II (2 cr — one slot each)
  {
    id: "GRP-PCIA2004-A",
    courseId: "PCIA2004",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Ms. Rivera",
    capacity: 25,
    enrolled: 20,
    slots: [{ day: "MON", startHour: 13, endHour: 15, room: "Sal 401" }],
  },
  {
    id: "GRP-PCIA2004-B",
    courseId: "PCIA2004",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Ms. Rivera",
    capacity: 25,
    enrolled: 18,
    slots: [{ day: "WED", startHour: 13, endHour: 15, room: "Sal 402" }],
  },

  // PCIA2005 – Logica Matematica
  {
    id: "GRP-PCIA2005-A",
    courseId: "PCIA2005",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Mora",
    capacity: 30,
    enrolled: 25,
    slots: [
      { day: "MON", startHour: 11, endHour: 13, room: "Sal 203" },
      { day: "FRI", startHour: 7, endHour: 9, room: "Sal 203" },
    ],
  },
  {
    id: "GRP-PCIA2005-B",
    courseId: "PCIA2005",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Mora",
    capacity: 30,
    enrolled: 10,
    slots: [
      { day: "TUE", startHour: 11, endHour: 13, room: "Sal 204" },
      { day: "FRI", startHour: 9, endHour: 11, room: "Sal 204" },
    ],
  },

  // ── Semester 5 — Carlos's available/pending-retry courses ────────────────

  // PCIA5001 – Inteligencia Artificial I (pending-retry for Carlos)
  {
    id: "GRP-PCIA5001-A",
    courseId: "PCIA5001",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Herrera",
    capacity: 30,
    enrolled: 18,
    slots: [
      { day: "MON", startHour: 7, endHour: 9, room: "Sal 301" },
      { day: "WED", startHour: 7, endHour: 9, room: "Sal 301" },
    ],
  },
  {
    id: "GRP-PCIA5001-B",
    courseId: "PCIA5001",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Herrera",
    capacity: 30,
    enrolled: 12,
    slots: [
      { day: "TUE", startHour: 7, endHour: 9, room: "Sal 302" },
      { day: "THU", startHour: 7, endHour: 9, room: "Sal 302" },
    ],
  },

  // PCIA5002 – Redes de Computadores
  {
    id: "GRP-PCIA5002-A",
    courseId: "PCIA5002",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dra. Castro",
    capacity: 28,
    enrolled: 20,
    slots: [
      { day: "MON", startHour: 9, endHour: 11, room: "Sal 401" },
      { day: "WED", startHour: 9, endHour: 11, room: "Sal 401" },
    ],
  },
  {
    // PCIA5002-B shares TUE/THU 9-11 with PCIA5003-A — intentional conflict
    id: "GRP-PCIA5002-B",
    courseId: "PCIA5002",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dra. Castro",
    capacity: 28,
    enrolled: 15,
    slots: [
      { day: "TUE", startHour: 9, endHour: 11, room: "Sal 402" },
      { day: "THU", startHour: 9, endHour: 11, room: "Sal 402" },
    ],
  },

  // PCIA5003 – Aprendizaje Automatico
  {
    // PCIA5003-A shares TUE/THU 9-11 with PCIA5002-B — intentional conflict
    id: "GRP-PCIA5003-A",
    courseId: "PCIA5003",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Reyes",
    capacity: 25,
    enrolled: 22,
    slots: [
      { day: "TUE", startHour: 9, endHour: 11, room: "Sal 501" },
      { day: "THU", startHour: 9, endHour: 11, room: "Sal 501" },
    ],
  },
  {
    id: "GRP-PCIA5003-B",
    courseId: "PCIA5003",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Reyes",
    capacity: 25,
    enrolled: 10,
    slots: [
      { day: "WED", startHour: 9, endHour: 11, room: "Sal 502" },
      { day: "FRI", startHour: 9, endHour: 11, room: "Sal 502" },
    ],
  },

  // PCIA5004 – Proyecto de Grado I
  {
    id: "GRP-PCIA5004-A",
    courseId: "PCIA5004",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dra. Lopez",
    capacity: 20,
    enrolled: 14,
    slots: [{ day: "FRI", startHour: 7, endHour: 10, room: "Sal 601" }],
  },
  {
    id: "GRP-PCIA5004-B",
    courseId: "PCIA5004",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dra. Lopez",
    capacity: 20,
    enrolled: 8,
    slots: [{ day: "FRI", startHour: 14, endHour: 17, room: "Sal 602" }],
  },
];
```

- [ ] **Step 2: Implement `getCourseGroups` in `app/domain/data/mock/adapter.ts`**

Replace the file content with:

```ts
import type { DataAdapter } from "../adapter";
import { csAiProgram } from "./programs/cs-ai";
import { matematicasProgram } from "./programs/matematicas";
import { mockCourseGroups } from "./groups";
import { mockStudents } from "./students";

const mockPrograms = [csAiProgram, matematicasProgram];
const studentsById = new Map(mockStudents.map((s) => [s.id, s]));
const programsById = new Map(mockPrograms.map((p) => [p.id, p]));

export const mockDataAdapter: DataAdapter = {
  async getStudent(studentId) {
    return studentsById.get(studentId) ?? null;
  },
  async getProgram(programId) {
    return programsById.get(programId) ?? null;
  },
  async getPrograms() {
    return mockPrograms;
  },
  async getCourses(programId) {
    const program = programsById.get(programId);
    if (!program) return [];
    return program.curriculumLines.flatMap((line) => line.courses);
  },
  async getCourseGroups(programId) {
    return mockCourseGroups.filter((g) => g.programId === programId);
  },
};
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx tsc --noEmit`

Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add app/domain/data/mock/groups.ts app/domain/data/mock/adapter.ts
git commit -m "feat: add mock course groups and implement getCourseGroups adapter"
```

---

### Task 3: Session helpers for course selection state

**Files:**
- Modify: `app/domain/data/session.server.ts`

- [ ] **Step 1: Add session helpers to `app/domain/data/session.server.ts`**

Add the following after the `export { sessionStorage };` line at the bottom of the file:

```ts
const SELECTED_COURSE_IDS_KEY = "selectedCourseIds";
const SELECTED_GROUP_IDS_KEY = "selectedGroupIds";

export function getSelectedCourseIds(session: Session): string[] {
  const value = session.get(SELECTED_COURSE_IDS_KEY);
  return Array.isArray(value) ? (value as string[]) : [];
}

export function setSelectedCourseIds(session: Session, ids: string[]): void {
  session.set(SELECTED_COURSE_IDS_KEY, ids);
}

export function getSelectedGroupIds(session: Session): Record<string, string> {
  const value = session.get(SELECTED_GROUP_IDS_KEY);
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, string>;
  }
  return {};
}

export function setSelectedGroupIds(
  session: Session,
  ids: Record<string, string>,
): void {
  session.set(SELECTED_GROUP_IDS_KEY, ids);
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add app/domain/data/session.server.ts
git commit -m "feat: add selectedCourseIds and selectedGroupIds session helpers"
```

---

### Task 4: `detectConflicts` engine — TDD

**Files:**
- Create: `app/domain/engine/schedule-optimizer.test.ts`
- Create: `app/domain/engine/schedule-optimizer.ts`

- [ ] **Step 1: Write the failing tests in `app/domain/engine/schedule-optimizer.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import type { CourseGroup } from "~/domain/types";
import { detectConflicts } from "./schedule-optimizer";

function makeGroup(
  id: string,
  courseId: string,
  slots: Array<{ day: "MON" | "TUE" | "WED" | "THU" | "FRI"; startHour: number; endHour: number }>,
): CourseGroup {
  return {
    id,
    courseId,
    programId: "cs-ai",
    period: "2026-1",
    capacity: 30,
    enrolled: 15,
    slots,
  };
}

describe("detectConflicts", () => {
  it("returns no conflicts for an empty array", () => {
    expect(detectConflicts([])).toEqual([]);
  });

  it("returns no conflicts when groups meet on different days", () => {
    const groupA = makeGroup("A", "C1", [{ day: "MON", startHour: 7, endHour: 9 }]);
    const groupB = makeGroup("B", "C2", [{ day: "TUE", startHour: 7, endHour: 9 }]);
    expect(detectConflicts([groupA, groupB])).toEqual([]);
  });

  it("returns no conflicts when groups are on the same day but non-overlapping", () => {
    const groupA = makeGroup("A", "C1", [{ day: "MON", startHour: 7, endHour: 9 }]);
    const groupB = makeGroup("B", "C2", [{ day: "MON", startHour: 10, endHour: 12 }]);
    expect(detectConflicts([groupA, groupB])).toEqual([]);
  });

  it("returns no conflicts for adjacent times (A ends at 9, B starts at 9)", () => {
    const groupA = makeGroup("A", "C1", [{ day: "MON", startHour: 7, endHour: 9 }]);
    const groupB = makeGroup("B", "C2", [{ day: "MON", startHour: 9, endHour: 11 }]);
    expect(detectConflicts([groupA, groupB])).toEqual([]);
  });

  it("detects a conflict when two groups overlap on the same day", () => {
    const groupA = makeGroup("A", "C1", [{ day: "TUE", startHour: 9, endHour: 11 }]);
    const groupB = makeGroup("B", "C2", [{ day: "TUE", startHour: 9, endHour: 11 }]);
    const conflicts = detectConflicts([groupA, groupB]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({
      groupA: { id: "A" },
      groupB: { id: "B" },
      day: "TUE",
      startHour: 9,
      endHour: 11,
    });
  });

  it("detects two conflicts when three groups have A↔B and B↔C overlaps", () => {
    // A and B conflict on MON; B and C conflict on WED
    const groupA = makeGroup("A", "C1", [{ day: "MON", startHour: 9, endHour: 11 }]);
    const groupB = makeGroup("B", "C2", [
      { day: "MON", startHour: 9, endHour: 11 },
      { day: "WED", startHour: 9, endHour: 11 },
    ]);
    const groupC = makeGroup("C", "C3", [{ day: "WED", startHour: 9, endHour: 11 }]);
    const conflicts = detectConflicts([groupA, groupB, groupC]);
    expect(conflicts).toHaveLength(2);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run app/domain/engine/schedule-optimizer.test.ts`

Expected: FAIL — `Cannot find module './schedule-optimizer'`

- [ ] **Step 3: Implement `app/domain/engine/schedule-optimizer.ts`**

```ts
import type { CourseGroup, TimeSlot, Weekday } from "~/domain/types";

export interface Conflict {
  groupA: CourseGroup;
  groupB: CourseGroup;
  day: Weekday;
  startHour: number;
  endHour: number;
}

/**
 * Detects time conflicts between a set of selected course groups.
 *
 * Two slots conflict when they share the same day AND their time ranges overlap:
 *   slotA.startHour < slotB.endHour && slotB.startHour < slotA.endHour
 *
 * Adjacent times (A ends at 9, B starts at 9) are NOT conflicts.
 *
 * Emits one Conflict per overlapping slot pair.
 */
export function detectConflicts(groups: CourseGroup[]): Conflict[] {
  const conflicts: Conflict[] = [];

  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      const a = groups[i];
      const b = groups[j];

      for (const slotA of a.slots) {
        for (const slotB of b.slots) {
          if (slotsOverlap(slotA, slotB)) {
            const overlapStart = Math.max(slotA.startHour, slotB.startHour);
            const overlapEnd = Math.min(slotA.endHour, slotB.endHour);
            conflicts.push({
              groupA: a,
              groupB: b,
              day: slotA.day,
              startHour: overlapStart,
              endHour: overlapEnd,
            });
          }
        }
      }
    }
  }

  return conflicts;
}

function slotsOverlap(a: TimeSlot, b: TimeSlot): boolean {
  return (
    a.day === b.day &&
    a.startHour < b.endHour &&
    b.startHour < a.endHour
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run app/domain/engine/schedule-optimizer.test.ts`

Expected: All 6 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add app/domain/engine/schedule-optimizer.ts app/domain/engine/schedule-optimizer.test.ts
git commit -m "feat: implement detectConflicts engine with TDD tests"
```

---

### Task 5: Dashboard — action + toggle button + selection banner

**Files:**
- Modify: `app/routes/$programId/index.tsx`

- [ ] **Step 1: Add imports for session helpers and `useFetcher`**

At the top of `app/routes/$programId/index.tsx`, update the imports:

```ts
// app/routes/$programId/index.tsx
import { Link, redirect, useFetcher, useOutletContext, useRouteLoaderData } from "react-router";
import type { Route } from "./+types/index";
import { getDataAdapter } from "~/domain/data";
import {
  commitSession,
  getSelectedCourseIds,
  getSession,
  getSessionUser,
  setSelectedCourseIds,
} from "~/domain/data/session.server";
import { computeRealSemester } from "~/domain/engine/academic-resolver";
import { buildDashboardSections } from "~/domain/engine/course-filter";
import type { CourseStatus, CurriculumSection, DashboardSection } from "~/domain/types";
import type { ProgramLayoutContext } from "./_layout";
```

- [ ] **Step 2: Update the loader to return `selectedCourseIds`**

Replace the entire `loader` function:

```ts
export async function loader({ request, params }: Route.LoaderArgs) {
  const sessionUser = await getSessionUser(request);
  if (!sessionUser) return redirect("/login");

  const session = await getSession(request);
  const selectedCourseIds = getSelectedCourseIds(session);

  const adapter = getDataAdapter();
  const [student, program, courses] = await Promise.all([
    adapter.getStudent(sessionUser.studentId),
    adapter.getProgram(params.programId!),
    adapter.getCourses(params.programId!),
  ]);

  if (!student || !program) {
    throw new Response("No encontrado", { status: 404 });
  }

  const realSemester = computeRealSemester(student, program);
  const sections = buildDashboardSections(student, program, courses, realSemester);

  return { sections, realSemester, approvedCredits: student.approvedCredits, selectedCourseIds };
}
```

- [ ] **Step 3: Add the `action` export after the loader**

Insert after the closing brace of `loader`:

```ts
export async function action({ request, params }: Route.ActionArgs) {
  const session = await getSession(request);
  const formData = await request.formData();
  if (formData.get("intent") === "toggle-course") {
    const courseId = String(formData.get("courseId"));
    const current = getSelectedCourseIds(session);
    const updated = current.includes(courseId)
      ? current.filter((id) => id !== courseId)
      : [...current, courseId];
    setSelectedCourseIds(session, updated);
  }
  const url = new URL(request.url);
  return redirect(url.pathname, {
    headers: { "Set-Cookie": await commitSession(session) },
  });
}
```

- [ ] **Step 4: Add the `ToggleButton` component and the selection banner**

Before the `SectionBlock` function, add:

```tsx
function ToggleButton({
  courseId,
  isSelected,
}: {
  courseId: string;
  isSelected: boolean;
}) {
  const fetcher = useFetcher();
  return (
    <fetcher.Form method="post">
      <input type="hidden" name="intent" value="toggle-course" />
      <input type="hidden" name="courseId" value={courseId} />
      <button
        type="submit"
        className={`btn btn-sm w-full mt-2 ${
          isSelected ? "btn-success" : "btn-outline"
        }`}
      >
        {isSelected ? "✓ Agregado" : "+ Agregar"}
      </button>
    </fetcher.Form>
  );
}
```

- [ ] **Step 5: Add the toggle button inside each course card and update `SectionBlock`**

In `SectionBlock`, the course card `<div className="card-body ...">` currently ends before the closing `</div>`. Add the toggle button inside the card body, after the `{blockReason && ...}` block.

The card body div inside the `section.courses.map` should become:

```tsx
<div className="card-body p-4 gap-2">
  <div className="flex justify-between items-start gap-2">
    <span className="font-mono text-xs text-base-content/60">
      {course.id}
    </span>
    <span className={`badge badge-sm shrink-0 ${badge.className}`}>
      {badge.label}
    </span>
  </div>
  <h3
    className={`font-semibold text-sm leading-snug ${
      status === "blocked-approved"
        ? "line-through text-base-content/40"
        : ""
    }`}
  >
    {course.name}
  </h3>
  <p className="text-xs text-base-content/70">
    {course.credits}cr · Sem. {course.semester}
  </p>
  {blockReason && (
    <p className="text-xs text-warning">{blockReason}</p>
  )}
  {(status === "available" || status === "pending-retry") && (
    <ToggleButton
      courseId={course.id}
      isSelected={selectedCourseIds.includes(course.id)}
    />
  )}
</div>
```

Note: `SectionBlock` also needs to receive `selectedCourseIds` as a prop. Update its signature and call site:

```tsx
function SectionBlock({
  section,
  isDark,
  selectedCourseIds,
}: {
  section: DashboardSection;
  isDark: boolean;
  selectedCourseIds: string[];
}) {
```

And in `ProgramDashboard`, pass it:
```tsx
const { sections, realSemester, approvedCredits, selectedCourseIds } = loaderData;
// ...
{sections.map((section) => (
  <SectionBlock
    key={section.section}
    section={section}
    isDark={isDark}
    selectedCourseIds={selectedCourseIds}
  />
))}
```

- [ ] **Step 6: Add the selection banner in `ProgramDashboard`**

In `ProgramDashboard`, before the `<div className="space-y-6 xl:pr-4">` block, add:

```tsx
{selectedCourseIds.length > 0 && (
  <div className="xl:col-span-2 flex items-center justify-between gap-4 px-4 py-3 bg-primary/10 border border-primary/30 rounded-lg">
    <span className="text-sm font-medium">
      {selectedCourseIds.length}{" "}
      {selectedCourseIds.length === 1 ? "curso seleccionado" : "cursos seleccionados"} para horario
    </span>
    <Link
      to={`/${program.id}/schedule`}
      className="btn btn-primary btn-sm"
    >
      Ver horario →
    </Link>
  </div>
)}
```

The outer `<section>` is a CSS grid, so the banner needs to span all columns. Apply `className="xl:col-span-2"` or wrap it before the grid. The simplest approach: wrap the banner + the grid content in a single `<div className="space-y-4">`:

```tsx
return (
  <div className="space-y-4">
    {selectedCourseIds.length > 0 && (
      <div className="flex items-center justify-between gap-4 px-4 py-3 bg-primary/10 border border-primary/30 rounded-lg">
        <span className="text-sm font-medium">
          {selectedCourseIds.length}{" "}
          {selectedCourseIds.length === 1
            ? "curso seleccionado"
            : "cursos seleccionados"}{" "}
          para horario
        </span>
        <Link
          to={`/${program.id}/schedule`}
          className="btn btn-primary btn-sm"
        >
          Ver horario →
        </Link>
      </div>
    )}
    <section className="grid xl:grid-cols-[1fr_260px] gap-4 xl:gap-0 xl:divide-x xl:divide-base-content/20">
      {/* Main content */}
      <div className="space-y-6 xl:pr-4">
        {sections.map((section) => (
          <SectionBlock
            key={section.section}
            section={section}
            isDark={isDark}
            selectedCourseIds={selectedCourseIds}
          />
        ))}
      </div>
      {/* Sidebar — unchanged */}
      ...
    </section>
  </div>
);
```

- [ ] **Step 7: Verify TypeScript compiles**

Run: `npx tsc --noEmit`

Expected: No errors.

- [ ] **Step 8: Commit**

```bash
git add app/routes/$programId/index.tsx
git commit -m "feat: add course selection toggle and banner to enrollment dashboard"
```

---

### Task 6: Schedule page — loader, action, CSS Grid, group panel

**Files:**
- Rewrite: `app/routes/$programId/schedule.tsx`

- [ ] **Step 1: Write `app/routes/$programId/schedule.tsx`**

Replace the entire file with:

```tsx
// app/routes/$programId/schedule.tsx
import { Link, redirect, useFetcher } from "react-router";
import type { Route } from "./+types/schedule";
import { getDataAdapter } from "~/domain/data";
import {
  commitSession,
  getSelectedCourseIds,
  getSelectedGroupIds,
  getSession,
  getSessionUser,
  setSelectedGroupIds,
} from "~/domain/data/session.server";
import { detectConflicts } from "~/domain/engine/schedule-optimizer";
import type { Conflict } from "~/domain/engine/schedule-optimizer";
import type { Course, CourseGroup, Weekday } from "~/domain/types";

// ── Loader ──────────────────────────────────────────────────────────────────

export async function loader({ request, params }: Route.LoaderArgs) {
  const sessionUser = await getSessionUser(request);
  if (!sessionUser) return redirect("/login");

  const session = await getSession(request);
  const selectedCourseIds = getSelectedCourseIds(session);
  const selectedGroupIds = getSelectedGroupIds(session);

  const adapter = getDataAdapter();
  const [allGroups, courses] = await Promise.all([
    adapter.getCourseGroups(params.programId!),
    adapter.getCourses(params.programId!),
  ]);

  // Courses the student has toggled on
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const selectedCourses = selectedCourseIds
    .map((id) => courseById.get(id))
    .filter((c): c is Course => c !== undefined);

  // Groups available per selected course
  const groupsByCourseId: Record<string, CourseGroup[]> = {};
  for (const courseId of selectedCourseIds) {
    groupsByCourseId[courseId] = allGroups.filter((g) => g.courseId === courseId);
  }

  // Currently picked group for each selected course (null if none chosen yet)
  const pickedGroups: CourseGroup[] = [];
  for (const courseId of selectedCourseIds) {
    const groupId = selectedGroupIds[courseId];
    if (groupId) {
      const group = allGroups.find((g) => g.id === groupId);
      if (group) pickedGroups.push(group);
    }
  }

  const conflicts = detectConflicts(pickedGroups);

  return {
    selectedCourses,
    groupsByCourseId,
    selectedGroupIds,
    pickedGroups,
    conflicts,
    programId: params.programId!,
  };
}

// ── Action ───────────────────────────────────────────────────────────────────

export async function action({ request }: Route.ActionArgs) {
  const session = await getSession(request);
  const formData = await request.formData();
  if (formData.get("intent") === "pick-group") {
    const courseId = String(formData.get("courseId"));
    const groupId = String(formData.get("groupId"));
    const current = getSelectedGroupIds(session);
    setSelectedGroupIds(session, { ...current, [courseId]: groupId });
  }
  const url = new URL(request.url);
  return redirect(url.pathname, {
    headers: { "Set-Cookie": await commitSession(session) },
  });
}

// ── Grid constants ───────────────────────────────────────────────────────────

const HOURS = Array.from({ length: 14 }, (_, i) => 7 + i); // [7, 8, ..., 20]
const DAY_LABELS = ["LUN", "MAR", "MIÉ", "JUE", "VIE"] as const;
const DAY_COL: Record<Weekday, number> = {
  MON: 2,
  TUE: 3,
  WED: 4,
  THU: 5,
  FRI: 6,
  SAT: 7, // not shown, present for type completeness
};

// One color per selected course (cycles if > 5)
const SLOT_COLORS = [
  { bg: "bg-blue-100 dark:bg-blue-900/40", text: "text-blue-800 dark:text-blue-200", border: "border-blue-300" },
  { bg: "bg-green-100 dark:bg-green-900/40", text: "text-green-800 dark:text-green-200", border: "border-green-300" },
  { bg: "bg-yellow-100 dark:bg-yellow-900/40", text: "text-yellow-800 dark:text-yellow-200", border: "border-yellow-300" },
  { bg: "bg-purple-100 dark:bg-purple-900/40", text: "text-purple-800 dark:text-purple-200", border: "border-purple-300" },
  { bg: "bg-orange-100 dark:bg-orange-900/40", text: "text-orange-800 dark:text-orange-200", border: "border-orange-300" },
];

// ── Helpers ──────────────────────────────────────────────────────────────────

function formatSlots(slots: CourseGroup["slots"]): string {
  return slots
    .map((s) => `${DAY_LABELS[DAY_COL[s.day] - 2]} ${s.startHour}–${s.endHour}h`)
    .join(", ");
}

function buildConflictingGroupIds(conflicts: Conflict[]): Set<string> {
  const ids = new Set<string>();
  for (const c of conflicts) {
    ids.add(c.groupA.id);
    ids.add(c.groupB.id);
  }
  return ids;
}

// ── Group picker component ───────────────────────────────────────────────────

function GroupPickerCard({
  course,
  groups,
  selectedGroupId,
  conflictingGroupIds,
}: {
  course: Course;
  groups: CourseGroup[];
  selectedGroupId: string | undefined;
  conflictingGroupIds: Set<string>;
}) {
  const fetcher = useFetcher();
  const isConflicting = selectedGroupId
    ? conflictingGroupIds.has(selectedGroupId)
    : false;

  return (
    <div
      className={`card bg-base-100 border ${
        isConflicting ? "border-error" : "border-base-content/20"
      }`}
    >
      <div className="card-body p-4 gap-3">
        <div className="flex items-center gap-2">
          {isConflicting && (
            <span className="text-error font-bold">⚡</span>
          )}
          <h3 className="font-semibold text-sm">{course.name}</h3>
          <span className="text-xs text-base-content/60 font-mono">{course.id}</span>
        </div>

        {groups.length === 0 ? (
          <p className="text-xs text-base-content/60">Sin grupos disponibles.</p>
        ) : (
          <fetcher.Form
            method="post"
            onChange={(e) => fetcher.submit(e.currentTarget)}
          >
            <input type="hidden" name="intent" value="pick-group" />
            <input type="hidden" name="courseId" value={course.id} />
            <select
              name="groupId"
              defaultValue={selectedGroupId ?? ""}
              className="select select-sm select-bordered w-full"
            >
              <option value="" disabled>
                — Seleccionar grupo —
              </option>
              {groups.map((g) => {
                const hasConflict = conflictingGroupIds.has(g.id);
                return (
                  <option key={g.id} value={g.id}>
                    {hasConflict ? "⚡ " : ""}
                    {g.id.replace(`GRP-${course.id}-`, "Grupo ")} · {formatSlots(g.slots)}
                    {g.professor ? ` · ${g.professor}` : ""}
                  </option>
                );
              })}
            </select>
          </fetcher.Form>
        )}

        {selectedGroupId && (
          <p className="text-xs text-base-content/60">
            {formatSlots(
              groups.find((g) => g.id === selectedGroupId)?.slots ?? [],
            )}
          </p>
        )}
      </div>
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

export default function ProgramSchedule({ loaderData }: Route.ComponentProps) {
  const {
    selectedCourses,
    groupsByCourseId,
    selectedGroupIds,
    pickedGroups,
    conflicts,
    programId,
  } = loaderData;

  const conflictingGroupIds = buildConflictingGroupIds(conflicts);
  const courseById = new Map(selectedCourses.map((c) => [c.id, c]));
  const colorByCourseId = new Map(
    selectedCourses.map((c, i) => [c.id, SLOT_COLORS[i % SLOT_COLORS.length]]),
  );

  // Empty state
  if (selectedCourses.length === 0) {
    return (
      <section className="space-y-4 max-w-5xl">
        <h1 className="text-2xl font-bold">Horario — 2026-1</h1>
        <div className="card bg-base-100 border border-base-content/20">
          <div className="card-body items-center text-center gap-3">
            <p className="text-base-content/60">
              No has seleccionado ningún curso para el horario.
            </p>
            <Link to={`/${programId}`} className="btn btn-primary btn-sm">
              ← Volver al panel
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6 max-w-5xl">
      <h1 className="text-2xl font-bold">Horario — 2026-1</h1>

      {/* Conflict banner */}
      {conflicts.length > 0 && (
        <div
          role="alert"
          className="alert alert-error alert-soft flex-col items-start gap-1"
        >
          <p className="font-semibold">
            ⚡ {conflicts.length}{" "}
            {conflicts.length === 1 ? "conflicto detectado" : "conflictos detectados"}
          </p>
          {conflicts.map((c, i) => (
            <p key={i} className="text-sm">
              {courseById.get(c.groupA.courseId)?.name ?? c.groupA.courseId} y{" "}
              {courseById.get(c.groupB.courseId)?.name ?? c.groupB.courseId} se
              superponen el {c.day} {c.startHour}–{c.endHour}h
            </p>
          ))}
        </div>
      )}

      {/* Weekly grid */}
      <div
        className="grid bg-base-300 rounded-lg overflow-hidden border border-base-content/20"
        style={{
          gridTemplateColumns: "48px repeat(5, 1fr)",
          gridTemplateRows: `32px repeat(14, minmax(40px, 1fr))`,
          gap: "1px",
        }}
      >
        {/* Header row — corner + 5 day labels */}
        <div className="bg-base-200" />
        {DAY_LABELS.map((d) => (
          <div
            key={d}
            className="bg-base-200 text-center text-xs font-bold text-base-content/60 flex items-center justify-center"
          >
            {d}
          </div>
        ))}

        {/* Background cells: time label + 5 empty cells per hour */}
        {HOURS.map((hour) => (
          <div
            key={`bg-${hour}`}
            style={{
              gridColumn: "1 / 7",
              gridRow: hour - 5,
              display: "contents",
            }}
          >
            <div
              style={{ gridColumn: 1, gridRow: hour - 5 }}
              className="bg-base-100 text-right text-xs text-base-content/40 pr-2 flex items-start justify-end pt-1"
            >
              {hour}:00
            </div>
            {[2, 3, 4, 5, 6].map((col) => (
              <div
                key={col}
                style={{ gridColumn: col, gridRow: hour - 5 }}
                className="bg-base-100"
              />
            ))}
          </div>
        ))}

        {/* Course blocks — rendered after background cells so they appear on top */}
        {pickedGroups.flatMap((group) => {
          const color = colorByCourseId.get(group.courseId) ?? SLOT_COLORS[0];
          const isConflicting = conflictingGroupIds.has(group.id);
          const courseName =
            courseById.get(group.courseId)?.name ?? group.courseId;

          return group.slots
            .filter((slot) => slot.day in DAY_COL && DAY_COL[slot.day] <= 6)
            .map((slot, si) => (
              <div
                key={`${group.id}-${si}`}
                className={`rounded-sm p-1 text-xs font-semibold overflow-hidden leading-tight ${
                  isConflicting
                    ? "bg-error/20 text-error border border-error"
                    : `${color.bg} ${color.text} border ${color.border}`
                }`}
                style={{
                  gridColumn: DAY_COL[slot.day],
                  gridRow: `${slot.startHour - 5} / ${slot.endHour - 5}`,
                  zIndex: 10,
                }}
              >
                {isConflicting ? "⚡ " : ""}
                {courseName}
                {slot.room && (
                  <span className="block font-normal opacity-70">{slot.room}</span>
                )}
              </div>
            ));
        })}
      </div>

      {/* Group panel */}
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wide text-base-content/60 mb-3">
          Seleccionar grupos
        </h2>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {selectedCourses.map((course) => (
            <GroupPickerCard
              key={course.id}
              course={course}
              groups={groupsByCourseId[course.id] ?? []}
              selectedGroupId={selectedGroupIds[course.id]}
              conflictingGroupIds={conflictingGroupIds}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`

Expected: No errors.

- [ ] **Step 3: Run all tests to make sure nothing regressed**

Run: `npx vitest run`

Expected: All tests pass (history-resolver + schedule-optimizer).

- [ ] **Step 4: Commit**

```bash
git add app/routes/$programId/schedule.tsx
git commit -m "feat: implement schedule page with CSS Grid and group conflict detection"
```

---

## Self-Review

### Spec coverage check

| Spec requirement | Task |
|-----------------|------|
| `Weekday`, `TimeSlot`, `CourseGroup` types | Task 1 |
| `selectedCourseIds`, `selectedGroupIds` session fields | Task 3 |
| Mock groups for CS-AI sem 2 + sem 5 courses | Task 2 |
| At least one intentional cross-course conflict in mock data | Task 2 (PCIA5002-B ↔ PCIA5003-A) |
| `getCourseGroups(programId)` adapter method | Task 1 + Task 2 |
| `detectConflicts(groups): Conflict[]` engine | Task 4 |
| All 6 test scenarios for detectConflicts | Task 4 |
| Dashboard `action` for toggle-course | Task 5 |
| `+ Agregar` / `✓ Agregado` toggle on `available`/`pending-retry` cards | Task 5 |
| Selection banner with count + "Ver horario →" link | Task 5 |
| Schedule loader: loads groups, resolves picked groups, calls detectConflicts | Task 6 |
| Schedule action: `pick-group` intent updates session | Task 6 |
| Empty state with link back to dashboard | Task 6 |
| Conflict banner listing each conflict | Task 6 |
| CSS Grid weekly grid (MON–FRI, 7:00–21:00) | Task 6 |
| Time-positioned course blocks with `gridRow` spanning | Task 6 |
| Conflicting blocks highlighted in red | Task 6 |
| Group panel below grid with dropdown per course | Task 6 |
| Changing dropdown auto-submits via fetcher | Task 6 |

### No placeholder scan

No TBD, TODO, "similar to above", or incomplete sections found.

### Type consistency

- `Conflict` type defined in `schedule-optimizer.ts` and imported in `schedule.tsx` ✓
- `DAY_COL[slot.day]` uses `Weekday` key — `SAT` entry included to satisfy the Record type ✓
- `getSelectedGroupIds`/`setSelectedGroupIds` return/accept `Record<string, string>` consistently ✓
- `groupsByCourseId` typed as `Record<string, CourseGroup[]>` in loader ✓

### One edge case to note

The `display: "contents"` trick on the hour wrapper div in Task 6 does NOT work as intended — `display: contents` makes the wrapper invisible to the grid. The background cell divs inside need to be direct children of the grid, not children of a wrapper. The correct implementation is to render time-label div and 5 column divs directly as grid children (without the intermediate wrapper). The plan's Step 1 code already handles this correctly — the `style={{ gridColumn: ..., gridRow: ... }}` on each individual div makes them direct grid children. The outer `<div style={{ display: "contents" }}>` wrapper in the code above is unnecessary and should be removed: just render the 6 per-hour cells directly without wrapping.

Corrected section of the grid (replace the `HOURS.map` block):

```tsx
{/* Background cells: time label + 5 empty cells per hour */}
{HOURS.flatMap((hour) => [
  <div
    key={`t-${hour}`}
    style={{ gridColumn: 1, gridRow: hour - 5 }}
    className="bg-base-100 text-right text-xs text-base-content/40 pr-2 flex items-start justify-end pt-1"
  >
    {hour}:00
  </div>,
  ...[2, 3, 4, 5, 6].map((col) => (
    <div
      key={`bg-${hour}-${col}`}
      style={{ gridColumn: col, gridRow: hour - 5 }}
      className="bg-base-100"
    />
  )),
])}
```

This renders 84 direct grid children (6 per hour × 14 hours) with correct explicit placement. The course block divs are also direct grid children, rendered after, with higher z-index.

**Use this corrected version in the actual implementation.**
