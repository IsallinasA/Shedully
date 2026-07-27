# Schedule Generator Button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace automatic schedule generation on page load with an explicit "Generar / Completar / Regenerar" flow, add a "Limpiar horario" button, and add full TDD test coverage for `detectConflicts` and `suggestSchedule`.

**Architecture:** The loader becomes read-only (no session writes except stale-group sanitization). A new `suggest-schedule` action intent with a `mode` field (`"full"` | `"fill"`) drives all generation. `suggestSchedule` gains an optional `alreadyAssigned` parameter so "Completar" can respect manually-picked courses. `SuggestionPanel` renders one of three states based on how many actionable courses are assigned.

**Tech Stack:** React Router v7, TypeScript, Vitest, DaisyUI 5, Tailwind CSS v4

---

## File Map

| File | Change |
|---|---|
| `app/domain/engine/schedule-optimizer.ts` | Add optional `alreadyAssigned` param to `suggestSchedule` |
| `app/domain/engine/schedule-optimizer.test.ts` | Create — full TDD coverage for both functions |
| `app/routes/$programId/schedule/schedule.loader.ts` | Remove auto-suggest block |
| `app/routes/$programId/schedule/schedule.action.ts` | Add `suggest-schedule` intent |
| `app/routes/$programId/schedule/schedule.tsx` | Add "Limpiar horario" button |
| `app/routes/$programId/schedule/components/suggestion-panel.tsx` | Three-state UI, new `totalActionableCourses` prop |

---

### Task 1: Tests for `detectConflicts`

**Files:**
- Create: `app/domain/engine/schedule-optimizer.test.ts`

- [ ] **Step 1: Create the test file with helpers and `detectConflicts` tests**

```ts
// app/domain/engine/schedule-optimizer.test.ts
import { describe, expect, it } from "vitest";
import type { CourseGroup, CourseWithStatus, Weekday } from "~/domain/types";
import { detectConflicts, suggestSchedule } from "./schedule-optimizer";

function makeGroup(
  id: string,
  courseId: string,
  slots: Array<{ day: Weekday; start: number; end: number }>,
): CourseGroup {
  return {
    id,
    courseId,
    programId: "TEST",
    period: "2026-1",
    capacity: 30,
    enrolled: 0,
    slots: slots.map(({ day, start, end }) => ({
      day,
      startHour: start,
      endHour: end,
    })),
  };
}

function makeCourse(
  id: string,
  semester: number,
  status: CourseWithStatus["status"] = "available",
): CourseWithStatus {
  return {
    course: {
      id,
      name: id,
      credits: 3,
      semester,
      prerequisites: [],
      lineId: "LINE-TEST",
    },
    status,
  };
}

describe("detectConflicts", () => {
  it("returns [] for empty input", () => {
    expect(detectConflicts([])).toEqual([]);
  });

  it("returns [] when a single group has no partner to conflict with", () => {
    const a = makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]);
    expect(detectConflicts([a])).toEqual([]);
  });

  it("returns [] for adjacent hours on the same day (not a conflict)", () => {
    const a = makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]);
    const b = makeGroup("G2", "C2", [{ day: "MON", start: 9, end: 11 }]);
    expect(detectConflicts([a, b])).toEqual([]);
  });

  it("returns [] when courses meet on different days", () => {
    const a = makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]);
    const b = makeGroup("G2", "C2", [{ day: "TUE", start: 7, end: 9 }]);
    expect(detectConflicts([a, b])).toEqual([]);
  });

  it("returns one conflict with correct fields for a simple overlap", () => {
    const a = makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 10 }]);
    const b = makeGroup("G2", "C2", [{ day: "MON", start: 9, end: 11 }]);
    const result = detectConflicts([a, b]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      groupA: expect.objectContaining({ id: "G1" }),
      groupB: expect.objectContaining({ id: "G2" }),
      day: "MON",
      startHour: 9,
      endHour: 10,
    });
  });

  it("returns two conflicts for a three-group chain (A∩B and B∩C)", () => {
    const a = makeGroup("G1", "C1", [{ day: "TUE", start: 7, end: 11 }]);
    const b = makeGroup("G2", "C2", [{ day: "TUE", start: 9, end: 13 }]);
    const c = makeGroup("G3", "C3", [{ day: "TUE", start: 11, end: 15 }]);
    const result = detectConflicts([a, b, c]);
    expect(result).toHaveLength(2);
    expect(result).toContainEqual(
      expect.objectContaining({
        groupA: expect.objectContaining({ id: "G1" }),
        groupB: expect.objectContaining({ id: "G2" }),
      }),
    );
    expect(result).toContainEqual(
      expect.objectContaining({
        groupA: expect.objectContaining({ id: "G2" }),
        groupB: expect.objectContaining({ id: "G3" }),
      }),
    );
  });
});
```

- [ ] **Step 2: Run tests — all `detectConflicts` tests must pass**

```bash
npx vitest run app/domain/engine/schedule-optimizer.test.ts
```

Expected: 6 passing tests for `detectConflicts`, 0 failures.

- [ ] **Step 3: Commit**

```bash
git add app/domain/engine/schedule-optimizer.test.ts
git commit -m "test(schedule-optimizer): add detectConflicts unit tests"
```

---

### Task 2: Tests for existing `suggestSchedule` behavior

**Files:**
- Modify: `app/domain/engine/schedule-optimizer.test.ts`

- [ ] **Step 1: Append `suggestSchedule` tests to the test file**

Add this block after the `detectConflicts` describe:

```ts
describe("suggestSchedule", () => {
  it("returns [] for empty course input", () => {
    expect(suggestSchedule([], [])).toEqual([]);
  });

  it("assigns one group per course when no conflicts exist", () => {
    const courses = [makeCourse("C1", 1), makeCourse("C2", 2)];
    const groups = [
      makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]),
      makeGroup("G2", "C2", [{ day: "MON", start: 9, end: 11 }]),
    ];
    const result = suggestSchedule(courses, groups);
    expect(result).toHaveLength(2);
    expect(detectConflicts(result)).toHaveLength(0);
    expect(result.map((g) => g.courseId).sort()).toEqual(["C1", "C2"]);
  });

  it("drops the lowest-priority course when a full conflict-free assignment is impossible", () => {
    // C1 (semester 1, higher priority) and C2 (semester 2, lower priority) both
    // only have groups at MON 7–9 — they cannot coexist.
    const courses = [makeCourse("C1", 1), makeCourse("C2", 2)];
    const groups = [
      makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]),
      makeGroup("G2", "C2", [{ day: "MON", start: 7, end: 9 }]),
    ];
    const result = suggestSchedule(courses, groups);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ courseId: "C1" });
  });

  it("skips a course that has no groups and assigns the rest", () => {
    const courses = [makeCourse("C1", 1), makeCourse("C2", 2)];
    const groups = [
      makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]),
      // no groups for C2
    ];
    const result = suggestSchedule(courses, groups);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ courseId: "C1" });
  });

  it("prioritises pending-retry courses over available ones when dropping", () => {
    // C1 is pending-retry (priority 0), C2 is available (priority 1).
    // Both conflict — C2 must be dropped.
    const courses = [
      makeCourse("C1", 1, "pending-retry"),
      makeCourse("C2", 1, "available"),
    ];
    const groups = [
      makeGroup("G1", "C1", [{ day: "WED", start: 9, end: 11 }]),
      makeGroup("G2", "C2", [{ day: "WED", start: 9, end: 11 }]),
    ];
    const result = suggestSchedule(courses, groups);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ courseId: "C1" });
  });
});
```

- [ ] **Step 2: Run tests — all `suggestSchedule` tests must pass**

```bash
npx vitest run app/domain/engine/schedule-optimizer.test.ts
```

Expected: all 10 tests passing (6 detectConflicts + 4 suggestSchedule).

- [ ] **Step 3: Commit**

```bash
git add app/domain/engine/schedule-optimizer.test.ts
git commit -m "test(schedule-optimizer): add suggestSchedule unit tests"
```

---

### Task 3: Extend `suggestSchedule` with `alreadyAssigned` parameter (TDD)

**Files:**
- Modify: `app/domain/engine/schedule-optimizer.test.ts`
- Modify: `app/domain/engine/schedule-optimizer.ts`

- [ ] **Step 1: Write a failing test for the `alreadyAssigned` parameter**

Append inside the `suggestSchedule` describe block:

```ts
  it("respects alreadyAssigned groups and avoids conflicts with them", () => {
    // C1 is already pinned at MON 7–9. C2 must not be assigned to a conflicting slot.
    const pinned = makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]);
    const courses = [makeCourse("C2", 1)];
    const groups = [
      makeGroup("G2a", "C2", [{ day: "MON", start: 7, end: 9 }]), // conflicts with pinned
      makeGroup("G2b", "C2", [{ day: "MON", start: 9, end: 11 }]), // safe
    ];
    const result = suggestSchedule(courses, groups, [pinned]);
    // result includes pinned + newly assigned G2b
    expect(result).toHaveLength(2);
    expect(result).toContainEqual(expect.objectContaining({ id: "G1" }));
    expect(result).toContainEqual(expect.objectContaining({ id: "G2b" }));
    expect(detectConflicts(result)).toHaveLength(0);
  });

  it("returns alreadyAssigned unchanged when course input is empty", () => {
    const pinned = makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]);
    const result = suggestSchedule([], [], [pinned]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: "G1" });
  });
```

- [ ] **Step 2: Run tests — the two new tests must fail**

```bash
npx vitest run app/domain/engine/schedule-optimizer.test.ts
```

Expected: 2 failures on the `alreadyAssigned` tests (wrong argument count / wrong behavior).

- [ ] **Step 3: Update `suggestSchedule` in `schedule-optimizer.ts`**

Replace the `suggestSchedule` function (lines 68–97) with:

```ts
export function suggestSchedule(
  coursesWithStatus: CourseWithStatus[],
  allGroups: CourseGroup[],
  alreadyAssigned: CourseGroup[] = [],
): CourseGroup[] {
  if (coursesWithStatus.length === 0) return [...alreadyAssigned];

  const sorted = [...coursesWithStatus].sort((a, b) => {
    const pa = a.status === "pending-retry" ? 0 : 1;
    const pb = b.status === "pending-retry" ? 0 : 1;
    if (pa !== pb) return pa - pb;
    return a.course.semester - b.course.semester;
  });

  const groupsByCourse = new Map<string, CourseGroup[]>();
  for (const group of allGroups) {
    const list = groupsByCourse.get(group.courseId);
    if (list) {
      list.push(group);
    } else {
      groupsByCourse.set(group.courseId, [group]);
    }
  }

  for (let count = sorted.length; count > 0; count--) {
    const result = backtrack(
      sorted.slice(0, count),
      groupsByCourse,
      [...alreadyAssigned],
    );
    if (result !== null) return result;
  }

  return [...alreadyAssigned];
}
```

- [ ] **Step 4: Run all tests — all 12 must pass**

```bash
npx vitest run app/domain/engine/schedule-optimizer.test.ts
```

Expected: 12 passing tests, 0 failures.

- [ ] **Step 5: Run the full test suite to confirm nothing is broken**

```bash
npx vitest run
```

Expected: all 23 existing tests + 12 new = 35 passing, 0 failures.

- [ ] **Step 6: Commit**

```bash
git add app/domain/engine/schedule-optimizer.ts app/domain/engine/schedule-optimizer.test.ts
git commit -m "feat(schedule-optimizer): add alreadyAssigned param to suggestSchedule"
```

---

### Task 4: Remove auto-generation from loader

**Files:**
- Modify: `app/routes/$programId/schedule/schedule.loader.ts`

- [ ] **Step 1: Remove the auto-suggest block from the loader**

The current loader has two write operations: sanitization (keep) and auto-suggest (remove).

Replace the entire loader body with:

```ts
import { data } from "react-router";
import type { Route } from "./+types/schedule";
import { getDataAdapter } from "~/domain/data";
import {
  commitSession,
  getSelectedGroupIds,
  getSession,
  setSelectedGroupIds,
} from "~/domain/data/session.server";
import { computeRealSemester } from "~/domain/engine/academic-resolver";
import { detectConflicts } from "~/domain/engine/schedule-optimizer";
import {
  buildScheduleSections,
  isActionableCourse,
  sanitizeSelectedGroupIds,
  sameSelectedGroupIds,
} from "./schedule.utils";
import type { LoaderData } from "./schedule.utils";
import { requirePrivateRouteSession } from "~/layouts/private-layout/private-layout.utils";

export async function loader({ request, params }: Route.LoaderArgs) {
  if (!params.programId) {
    throw new Response("La ruta del programa es obligatoria.", { status: 404 });
  }

  const sessionUser = await requirePrivateRouteSession(
    request,
    params.programId,
  );

  const session = await getSession(request);
  const adapter = getDataAdapter();
  const [student, program, allGroups, courses] = await Promise.all([
    adapter.getStudent(sessionUser.studentId),
    adapter.getProgram(params.programId),
    adapter.getCourseGroups(params.programId),
    adapter.getCourses(params.programId),
  ]);

  if (!student || !program) {
    throw new Response("No encontrado", { status: 404 });
  }

  const realSemester = computeRealSemester(student, program);
  const curriculumSections = buildScheduleSections(
    student,
    program,
    courses,
    realSemester,
  );
  const availableCourses = curriculumSections.flatMap((section) =>
    section.lines.flatMap((line) => line.courses.filter(isActionableCourse)),
  );
  const availableCourseIds = new Set(
    availableCourses.map((entry) => entry.course.id),
  );

  let selectedGroupIds = getSelectedGroupIds(session);
  let shouldPersistSelection = false;

  const sanitizedSelectedGroupIds = sanitizeSelectedGroupIds(
    selectedGroupIds,
    availableCourseIds,
    allGroups,
  );

  if (!sameSelectedGroupIds(selectedGroupIds, sanitizedSelectedGroupIds)) {
    selectedGroupIds = sanitizedSelectedGroupIds;
    shouldPersistSelection = true;
  }

  if (shouldPersistSelection) {
    setSelectedGroupIds(session, selectedGroupIds);
  }

  const groupsByCourseId: Record<string, typeof allGroups> = {};
  for (const group of allGroups) {
    if (!groupsByCourseId[group.courseId]) {
      groupsByCourseId[group.courseId] = [];
    }
    groupsByCourseId[group.courseId].push(group);
  }

  const pickedGroups = [] as typeof allGroups;
  for (const [courseId, groupId] of Object.entries(selectedGroupIds)) {
    const group = allGroups.find(
      (entry) => entry.id === groupId && entry.courseId === courseId,
    );
    if (group && availableCourseIds.has(courseId)) {
      pickedGroups.push(group);
    }
  }

  const conflicts = detectConflicts(pickedGroups);

  const loaderData: LoaderData = {
    curriculumSections,
    availableCourses,
    groupsByCourseId,
    selectedGroupIds,
    pickedGroups,
    conflicts,
  };

  if (shouldPersistSelection) {
    return data(loaderData, {
      headers: {
        "Set-Cookie": await commitSession(session),
      },
    });
  }

  return loaderData;
}
```

- [ ] **Step 2: Run the full test suite — must still pass**

```bash
npx vitest run
```

Expected: 35 passing, 0 failures.

- [ ] **Step 3: Commit**

```bash
git add app/routes/\$programId/schedule/schedule.loader.ts
git commit -m "feat(schedule): remove auto-generation from loader"
```

---

### Task 5: Add `suggest-schedule` action intent

**Files:**
- Modify: `app/routes/$programId/schedule/schedule.action.ts`

- [ ] **Step 1: Replace the entire action file**

```ts
import { redirect } from "react-router";
import type { Route } from "./+types/schedule";
import {
  commitSession,
  getSelectedGroupIds,
  getSession,
  setSelectedGroupIds,
} from "~/domain/data/session.server";
import { requirePrivateRouteSession } from "~/layouts/private-layout/private-layout.utils";
import { getDataAdapter } from "~/domain/data";
import { computeRealSemester } from "~/domain/engine/academic-resolver";
import { suggestSchedule } from "~/domain/engine/schedule-optimizer";
import { buildScheduleSections, isActionableCourse } from "./schedule.utils";

export async function action({ request, params }: Route.ActionArgs) {
  if (!params.programId) {
    throw new Response("La ruta del programa es obligatoria.", { status: 404 });
  }

  const sessionUser = await requirePrivateRouteSession(
    request,
    params.programId,
  );

  const session = await getSession(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "pick-group") {
    const courseId = formData.get("courseId");
    const groupId = formData.get("groupId");
    if (
      typeof courseId === "string" &&
      courseId.length > 0 &&
      typeof groupId === "string" &&
      groupId.length > 0
    ) {
      setSelectedGroupIds(session, {
        ...getSelectedGroupIds(session),
        [courseId]: groupId,
      });
    }
  } else if (intent === "remove-course") {
    const courseId = formData.get("courseId");
    if (typeof courseId === "string" && courseId.length > 0) {
      const current = { ...getSelectedGroupIds(session) };
      delete current[courseId];
      setSelectedGroupIds(session, current);
    }
  } else if (intent === "clear-schedule") {
    setSelectedGroupIds(session, {});
  } else if (intent === "suggest-schedule") {
    const mode = formData.get("mode");
    if (mode === "full" || mode === "fill") {
      const adapter = getDataAdapter();
      const [student, program, allGroups, courses] = await Promise.all([
        adapter.getStudent(sessionUser.studentId),
        adapter.getProgram(params.programId),
        adapter.getCourseGroups(params.programId),
        adapter.getCourses(params.programId),
      ]);

      if (student && program) {
        const realSemester = computeRealSemester(student, program);
        const curriculumSections = buildScheduleSections(
          student,
          program,
          courses,
          realSemester,
        );
        const availableCourses = curriculumSections.flatMap((section) =>
          section.lines.flatMap((line) =>
            line.courses.filter(isActionableCourse),
          ),
        );

        if (mode === "full") {
          const suggested = suggestSchedule(availableCourses, allGroups);
          setSelectedGroupIds(
            session,
            Object.fromEntries(suggested.map((g) => [g.courseId, g.id])),
          );
        } else {
          const currentIds = getSelectedGroupIds(session);
          const pinnedGroups = allGroups.filter(
            (g) => currentIds[g.courseId] === g.id,
          );
          const unassignedCourses = availableCourses.filter(
            (c) => currentIds[c.course.id] === undefined,
          );
          const suggested = suggestSchedule(
            unassignedCourses,
            allGroups,
            pinnedGroups,
          );
          setSelectedGroupIds(
            session,
            Object.fromEntries(suggested.map((g) => [g.courseId, g.id])),
          );
        }
      }
    }
  }

  const url = new URL(request.url);
  return redirect(url.pathname, {
    headers: { "Set-Cookie": await commitSession(session) },
  });
}
```

- [ ] **Step 2: Run the full test suite — must still pass**

```bash
npx vitest run
```

Expected: 35 passing, 0 failures.

- [ ] **Step 3: Commit**

```bash
git add app/routes/\$programId/schedule/schedule.action.ts
git commit -m "feat(schedule): add suggest-schedule action intent with full/fill modes"
```

---

### Task 6: Add "Limpiar horario" button to `schedule.tsx`

**Files:**
- Modify: `app/routes/$programId/schedule/schedule.tsx`

- [ ] **Step 1: Add `useFetcher` import and "Limpiar horario" button**

In `schedule.tsx`, add a new import at the top of the file and a `LimpiarButton` component before `export default`. The heading area currently reads:

```tsx
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold">Horario — 2026-1</h1>
          <p className="text-sm text-base-content/60">
```

Replace that block with:

```tsx
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">Horario — 2026-1</h1>
            {pickedGroups.length > 0 && <LimpiarButton />}
          </div>
          <p className="text-sm text-base-content/60">
```

Add the `LimpiarButton` component at the top of the file (below the imports, before `export default`):

```tsx
import { useFetcher } from "react-router";

function LimpiarButton() {
  const fetcher = useFetcher();
  return (
    <fetcher.Form method="post">
      <input type="hidden" name="intent" value="clear-schedule" />
      <button
        type="submit"
        disabled={fetcher.state !== "idle"}
        className="btn btn-ghost btn-xs text-base-content/50"
      >
        Limpiar
      </button>
    </fetcher.Form>
  );
}
```

- [ ] **Step 2: Run the full test suite — must still pass**

```bash
npx vitest run
```

Expected: 35 passing, 0 failures.

- [ ] **Step 3: Commit**

```bash
git add app/routes/\$programId/schedule/schedule.tsx
git commit -m "feat(schedule): add Limpiar horario button to heading"
```

---

### Task 7: SuggestionPanel — three-state UI

**Files:**
- Modify: `app/routes/$programId/schedule/components/suggestion-panel.tsx`
- Modify: `app/routes/$programId/schedule/schedule.tsx`

- [ ] **Step 1: Update `schedule.tsx` to pass `totalActionableCourses` to `SuggestionPanel`**

In `schedule.tsx`, find the `<SuggestionPanel` usage and add the new prop:

```tsx
          <SuggestionPanel
            assignedCourses={assignedCourses}
            groupsByCourseId={groupsByCourseId}
            selectedGroupIds={selectedGroupIds}
            conflictingGroupIds={conflictingGroupIds}
            totalActionableCourses={availableCourses.length}
          />
```

- [ ] **Step 2: Replace `suggestion-panel.tsx` with three-state UI**

```tsx
import { useState } from "react";
import { Form } from "react-router";
import type { CourseGroup, CourseWithStatus } from "~/domain/types";
import SuggestionRow from "./suggestion-row";

export default function SuggestionPanel({
  assignedCourses,
  groupsByCourseId,
  selectedGroupIds,
  conflictingGroupIds,
  totalActionableCourses,
}: {
  assignedCourses: CourseWithStatus[];
  groupsByCourseId: Record<string, CourseGroup[]>;
  selectedGroupIds: Record<string, string>;
  conflictingGroupIds: Set<string>;
  totalActionableCourses: number;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const totalCredits = assignedCourses.reduce(
    (sum, entry) => sum + entry.course.credits,
    0,
  );

  const isEmpty = assignedCourses.length === 0;
  const isPartial =
    !isEmpty && assignedCourses.length < totalActionableCourses;
  const isFull = !isEmpty && assignedCourses.length >= totalActionableCourses;

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-bold text-success">★ Sugerencia automática</p>
        {isEmpty ? (
          <p className="text-xs text-base-content/60">Sin cursos en el horario.</p>
        ) : (
          <p className="text-xs text-base-content/60">
            {assignedCourses.length} cursos · {totalCredits}cr
            {conflictingGroupIds.size > 0 && (
              <span className="text-error"> · ⚡ conflictos</span>
            )}
          </p>
        )}
      </div>

      {isEmpty && (
        <Form method="post">
          <input type="hidden" name="intent" value="suggest-schedule" />
          <input type="hidden" name="mode" value="full" />
          <button type="submit" className="btn btn-sm btn-success w-full">
            Generar sugerencia
          </button>
        </Form>
      )}

      {isPartial && (
        <>
          <Form method="post">
            <input type="hidden" name="intent" value="suggest-schedule" />
            <input type="hidden" name="mode" value="fill" />
            <button type="submit" className="btn btn-sm btn-success w-full">
              Completar horario
            </button>
          </Form>
          <Form method="post">
            <input type="hidden" name="intent" value="suggest-schedule" />
            <input type="hidden" name="mode" value="full" />
            <button
              type="submit"
              className="btn btn-ghost btn-xs w-full text-base-content/50"
            >
              Regenerar desde cero
            </button>
          </Form>
        </>
      )}

      {isFull && (
        <Form method="post">
          <input type="hidden" name="intent" value="suggest-schedule" />
          <input type="hidden" name="mode" value="full" />
          <button
            type="submit"
            className="btn btn-ghost btn-xs w-full text-base-content/50"
          >
            Regenerar desde cero
          </button>
        </Form>
      )}

      {!isEmpty && (
        <div className="space-y-1.5">
          {assignedCourses.map(({ course }) => {
            const groupId = selectedGroupIds[course.id];
            const groups = groupsByCourseId[course.id] ?? [];
            const group = groups.find((candidate) => candidate.id === groupId);
            const isConflicting = Boolean(
              groupId && conflictingGroupIds.has(groupId),
            );
            const isExpanded = expandedId === course.id;

            return (
              <SuggestionRow
                key={course.id}
                course={course}
                group={group}
                groups={groups}
                isConflicting={isConflicting}
                isExpanded={isExpanded}
                conflictingGroupIds={conflictingGroupIds}
                onToggle={() => setExpandedId(isExpanded ? null : course.id)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Run the full test suite — must still pass**

```bash
npx vitest run
```

Expected: 35 passing, 0 failures.

- [ ] **Step 4: Commit**

```bash
git add app/routes/\$programId/schedule/components/suggestion-panel.tsx app/routes/\$programId/schedule/schedule.tsx
git commit -m "feat(schedule): three-state SuggestionPanel with Generar/Completar/Regenerar"
```
