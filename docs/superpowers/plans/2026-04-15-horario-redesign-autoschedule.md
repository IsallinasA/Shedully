# Horario Redesign + Auto-Scheduler Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the two-step enrollment flow with a single Horario page that auto-populates a conflict-free schedule on load, shows a live weekly grid, a suggestion panel with group-swap/remove controls, and a manual course cards strip below.

**Architecture:** Domain-first — `suggestSchedule` is a pure backtracking function added to `schedule-optimizer.ts`. The Horario loader runs it exactly once (on first visit or after clear) and persists the result into `selectedGroupIds`. All three page regions (grid, suggestion panel, available courses) are driven by that single session key. The Panel is stripped of its action layer and becomes read-only.

**Tech Stack:** React Router v7 (SSR), TypeScript, Tailwind CSS v4, DaisyUI 5, Vitest, `useFetcher` for non-navigating mutations, `useState` for client-side draft group selection and expanded-row state.

---

## File Structure

| File | Action | Responsibility |
|------|--------|----------------|
| `app/domain/engine/schedule-optimizer.ts` | Modify | Add `suggestSchedule` + private `backtrack` helper |
| `app/domain/engine/schedule-optimizer.test.ts` | Modify | Add `suggestSchedule` test suite (6 scenarios) |
| `app/routes/$programId/index.tsx` | Modify | Remove `action`, `ToggleButton`, selection banner, `selectedCourseIds` |
| `app/routes/$programId/schedule.tsx` | Rewrite | New loader (auto-scheduler on first visit), new action (3 intents), 3-region UI |
| `app/domain/data/session.server.ts` | Modify | Remove `getSelectedCourseIds`/`setSelectedCourseIds`, update `getPostLoginRedirectPath` |
| `app/domain/data/session.server.test.ts` | Modify | Update redirect assertion for student login |

---

### Task 1: `suggestSchedule` engine — TDD

**Files:**
- Modify: `app/domain/engine/schedule-optimizer.test.ts`
- Modify: `app/domain/engine/schedule-optimizer.ts`

- [ ] **Step 1: Add the failing tests to `app/domain/engine/schedule-optimizer.test.ts`**

**First**, update the existing imports at the top of the file:

Replace line 2:
```ts
import type { CourseGroup, Weekday } from "~/domain/types";
```
with:
```ts
import type { Course, CourseGroup, CourseWithStatus, Weekday } from "~/domain/types";
```

Replace line 3:
```ts
import { detectConflicts } from "./schedule-optimizer";
```
with:
```ts
import { detectConflicts, suggestSchedule } from "./schedule-optimizer";
```

**Then**, append after the closing brace of the existing `describe("detectConflicts", ...)` block:

```ts
function makeCourse(id: string, semester: number): Course {
  return { id, name: `Course ${id}`, credits: 3, semester, prerequisites: [], lineId: "line-1" };
}
function makeAvailable(id: string, semester: number): CourseWithStatus {
  return { course: makeCourse(id, semester), status: "available" };
}
function makePendingRetry(id: string, semester: number): CourseWithStatus {
  return { course: makeCourse(id, semester), status: "pending-retry" };
}

describe("suggestSchedule", () => {
  it("returns [] when no courses are given", () => {
    expect(suggestSchedule([], [])).toEqual([]);
  });

  it("returns the one available group for a single course", () => {
    const course = makeAvailable("C1", 1);
    const group = makeGroup("G1", "C1", [{ day: "MON", startHour: 7, endHour: 9 }]);
    expect(suggestSchedule([course], [group])).toEqual([group]);
  });

  it("returns [] when a course has no groups", () => {
    expect(suggestSchedule([makeAvailable("C1", 1)], [])).toEqual([]);
  });

  it("returns both groups when two courses have non-conflicting slots", () => {
    const g1 = makeGroup("G1", "C1", [{ day: "MON", startHour: 7, endHour: 9 }]);
    const g2 = makeGroup("G2", "C2", [{ day: "TUE", startHour: 7, endHour: 9 }]);
    const result = suggestSchedule(
      [makeAvailable("C1", 1), makeAvailable("C2", 2)],
      [g1, g2],
    );
    expect(result).toHaveLength(2);
    expect(result.map((g) => g.id)).toContain("G1");
    expect(result.map((g) => g.id)).toContain("G2");
  });

  it("picks the conflict-free group when a course has two groups and one conflicts", () => {
    // G1A (MON 7–9) conflicts with G2 (MON 7–9); G1B (TUE 7–9) does not
    const g1a = makeGroup("G1A", "C1", [{ day: "MON", startHour: 7, endHour: 9 }]);
    const g1b = makeGroup("G1B", "C1", [{ day: "TUE", startHour: 7, endHour: 9 }]);
    const g2  = makeGroup("G2",  "C2", [{ day: "MON", startHour: 7, endHour: 9 }]);
    const result = suggestSchedule(
      [makeAvailable("C1", 1), makeAvailable("C2", 1)],
      [g1a, g1b, g2],
    );
    expect(result).toHaveLength(2);
    expect(result.map((g) => g.id)).toContain("G1B");
    expect(result.map((g) => g.id)).toContain("G2");
  });

  it("drops the lowest-priority course when no conflict-free full assignment exists", () => {
    // C1 (sem 1, available) and C2 (sem 2, available) — their only groups conflict
    const g1 = makeGroup("G1", "C1", [{ day: "MON", startHour: 7, endHour: 9 }]);
    const g2 = makeGroup("G2", "C2", [{ day: "MON", startHour: 7, endHour: 9 }]);
    const result = suggestSchedule(
      [makeAvailable("C1", 1), makeAvailable("C2", 2)],
      [g1, g2],
    );
    expect(result).toHaveLength(1);
    expect(result[0].courseId).toBe("C1"); // C2 dropped (higher semester = lower priority)
  });

  it("retains a pending-retry course over an available one when forced to drop", () => {
    // C1 (available, sem 1) and C2 (pending-retry, sem 2) — their only groups conflict
    const g1 = makeGroup("G1", "C1", [{ day: "MON", startHour: 7, endHour: 9 }]);
    const g2 = makeGroup("G2", "C2", [{ day: "MON", startHour: 7, endHour: 9 }]);
    const result = suggestSchedule(
      [makeAvailable("C1", 1), makePendingRetry("C2", 2)],
      [g1, g2],
    );
    expect(result).toHaveLength(1);
    expect(result[0].courseId).toBe("C2"); // C2 kept — pending-retry beats available
  });
});
```

Note: the existing `makeGroup` helper at the top of the test file is already in scope — these new tests reuse it.

And add the missing type imports after the existing imports:
```ts
import type { Course, CourseWithStatus } from "~/domain/types";
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run app/domain/engine/schedule-optimizer.test.ts`

Expected: 6 new tests FAIL with `suggestSchedule is not a function` (or similar). The existing 6 `detectConflicts` tests must still pass.

- [ ] **Step 3: Implement `suggestSchedule` in `app/domain/engine/schedule-optimizer.ts`**

**First**, update the import at line 1:

Replace:
```ts
import type { CourseGroup, TimeSlot, Weekday } from "~/domain/types";
```
with:
```ts
import type { CourseGroup, CourseWithStatus, TimeSlot, Weekday } from "~/domain/types";
```

**Then**, append the two new functions after the closing brace of `slotsOverlap`:

```ts
/**
 * Suggests the largest conflict-free group assignment for the given courses.
 *
 * Priority order: pending-retry first, then available sorted by semester ascending.
 * Uses backtracking to find a conflict-free assignment. If no full assignment is
 * possible, drops the lowest-priority course and retries until a solution is found
 * or the candidate set is empty.
 *
 * Returns the winning CourseGroup set (always conflict-free, may be smaller than input).
 */
export function suggestSchedule(
  coursesWithStatus: CourseWithStatus[],
  allGroups: CourseGroup[],
): CourseGroup[] {
  if (coursesWithStatus.length === 0) return [];

  const sorted = [...coursesWithStatus].sort((a, b) => {
    const pa = a.status === "pending-retry" ? 0 : 1;
    const pb = b.status === "pending-retry" ? 0 : 1;
    if (pa !== pb) return pa - pb;
    return a.course.semester - b.course.semester;
  });

  const groupsByCourse = new Map<string, CourseGroup[]>();
  for (const { course } of sorted) {
    groupsByCourse.set(
      course.id,
      allGroups.filter((g) => g.courseId === course.id),
    );
  }

  for (let count = sorted.length; count > 0; count--) {
    const result = backtrack(sorted.slice(0, count), groupsByCourse, []);
    if (result !== null) return result;
  }

  return [];
}

function backtrack(
  remaining: CourseWithStatus[],
  groupsByCourse: Map<string, CourseGroup[]>,
  assigned: CourseGroup[],
): CourseGroup[] | null {
  if (remaining.length === 0) return assigned;

  const [head, ...tail] = remaining;
  const candidates = groupsByCourse.get(head.course.id) ?? [];

  for (const group of candidates) {
    if (detectConflicts([...assigned, group]).length === 0) {
      const result = backtrack(tail, groupsByCourse, [...assigned, group]);
      if (result !== null) return result;
    }
  }

  return null;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run app/domain/engine/schedule-optimizer.test.ts`

Expected: All 12 tests PASS (6 existing + 6 new).

- [ ] **Step 5: TypeScript check**

Run: `npx tsc --noEmit`

Expected: No errors.

- [ ] **Step 6: Commit**

```bash
git add app/domain/engine/schedule-optimizer.ts app/domain/engine/schedule-optimizer.test.ts
git commit -m "feat: add suggestSchedule engine with TDD tests"
```

---

### Task 2: Panel cleanup — strip the action layer from `index.tsx`

**Files:**
- Modify: `app/routes/$programId/index.tsx`

- [ ] **Step 1: Replace the entire file with the read-only version**

Replace `app/routes/$programId/index.tsx` with:

```tsx
// app/routes/$programId/index.tsx
import { redirect, useOutletContext, useRouteLoaderData } from "react-router";
import type { Route } from "./+types/index";
import { getDataAdapter } from "~/domain/data";
import {
  getSession,
  getSessionUser,
} from "~/domain/data/session.server";
import { computeRealSemester } from "~/domain/engine/academic-resolver";
import { buildDashboardSections } from "~/domain/engine/course-filter";
import type { CourseStatus, CurriculumSection, DashboardSection } from "~/domain/types";
import type { ProgramLayoutContext } from "./_layout";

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

  const realSemester = computeRealSemester(student, program);
  const sections = buildDashboardSections(student, program, courses, realSemester);

  return { sections, realSemester, approvedCredits: student.approvedCredits };
}

// — UI constants —

const sectionLabel: Record<CurriculumSection, string> = {
  obligatorias: "Obligatorias",
  optativas: "Optativas",
  electivas: "Electivas",
  externas: "Externas",
};

const sectionAccentDark: Record<CurriculumSection, string> = {
  obligatorias: "bg-[#dc2626]",
  optativas: "bg-[#7c3aed]",
  electivas: "bg-[#0891b2]",
  externas: "bg-[#059669]",
};

const sectionAccentLight: Record<CurriculumSection, string> = {
  obligatorias: "bg-red-600",
  optativas: "bg-violet-600",
  electivas: "bg-cyan-600",
  externas: "bg-emerald-600",
};

const sectionBadgeDark: Record<CurriculumSection, string> = {
  obligatorias: "bg-[#1a3a1a] text-[#7ee787] border border-[#2d6a4f]",
  optativas: "bg-[#2a1a4a] text-[#d2a6ff] border border-[#6a3a9f]",
  electivas: "bg-[#0a2a3a] text-[#7dd3fc] border border-[#0369a1]",
  externas: "bg-[#052e1a] text-[#6ee7b7] border border-[#065f46]",
};

const sectionBadgeLight: Record<CurriculumSection, string> = {
  obligatorias: "bg-red-50 text-red-700 border border-red-200",
  optativas: "bg-violet-50 text-violet-700 border border-violet-200",
  electivas: "bg-cyan-50 text-cyan-700 border border-cyan-200",
  externas: "bg-emerald-50 text-emerald-700 border border-emerald-200",
};

type StatusBadgeInfo = { label: string; className: string };

function getStatusBadge(status: CourseStatus, isDark: boolean): StatusBadgeInfo {
  switch (status) {
    case "pending-retry":
      return { label: "Pendiente", className: "badge-error" };
    case "available":
      return { label: "Disponible", className: "badge-success badge-soft" };
    case "blocked-prereq":
      return { label: "Bloqueado", className: "badge-warning badge-soft" };
    case "blocked-approved":
      return { label: "Aprobado", className: isDark ? "bg-base-300 text-base-content/50" : "bg-base-200 text-base-content/40" };
    case "blocked-sequence":
      return { label: "Secuencia bloqueada", className: "badge-ghost" };
  }
}

function SectionBlock({
  section,
  isDark,
}: {
  section: DashboardSection;
  isDark: boolean;
}) {
  const accentClass = isDark
    ? sectionAccentDark[section.section]
    : sectionAccentLight[section.section];
  const badgeClass = isDark
    ? sectionBadgeDark[section.section]
    : sectionBadgeLight[section.section];

  const availableCount = section.courses.filter(
    (c) => c.status === "available" || c.status === "pending-retry",
  ).length;

  return (
    <article className="space-y-3">
      <header className="flex items-center gap-3">
        <div className={`w-1 h-5 rounded-full ${accentClass}`} />
        <h2 className="font-bold text-sm uppercase tracking-wide">
          {sectionLabel[section.section]}
        </h2>
        <span className={`badge badge-sm ${badgeClass}`}>
          {availableCount} disponibles
        </span>
      </header>

      {section.courses.length === 0 ? (
        <p className="text-sm text-base-content/60 pl-4">
          No hay cursos de esta categoria disponibles para tu semestre actual.
        </p>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
          {section.courses.map(({ course, status, blockReason }) => {
            const badge = getStatusBadge(status, isDark);
            const isBlocked =
              status === "blocked-approved" || status === "blocked-sequence";
            const isPending = status === "pending-retry";

            return (
              <div
                key={course.id}
                className={`card bg-base-100 border ${
                  isPending
                    ? "border-error/60"
                    : isBlocked
                      ? "border-base-content/10 opacity-50"
                      : "border-base-content/20"
                }`}
              >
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
                </div>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}

export default function ProgramDashboard({ loaderData }: Route.ComponentProps) {
  const { sections, realSemester, approvedCredits } = loaderData;
  const { program } = useOutletContext<ProgramLayoutContext>();
  const rootData = useRouteLoaderData("root") as
    | { theme: "light" | "dark" }
    | undefined;
  const isDark = rootData?.theme === "dark";

  const totalCredits = program.creditsBySemester.reduce((a, b) => a + b, 0);

  return (
    <section className="grid xl:grid-cols-[1fr_260px] gap-4 xl:gap-0 xl:divide-x xl:divide-base-content/20">
      <div className="space-y-6 xl:pr-4">
        {sections.map((section) => (
          <SectionBlock
            key={section.section}
            section={section}
            isDark={isDark}
          />
        ))}
      </div>

      <aside className="space-y-4 xl:pl-4">
        <div className="card bg-base-100 border border-base-content/20">
          <div className="card-body p-4 gap-3">
            <h2 className="text-xs tracking-wide uppercase text-base-content/75 font-semibold">
              Resumen academico
            </h2>
            <div className="flex justify-between text-sm">
              <span className="text-base-content/80">Semestre actual</span>
              <span className="font-semibold">{realSemester} de {program.creditsBySemester.length}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-base-content/80">Creditos aprobados</span>
              <span className="font-semibold text-success">
                {approvedCredits} / {totalCredits}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-base-300 overflow-hidden">
              <div
                className="h-full bg-success rounded-full transition-all"
                style={{ width: `${Math.min(100, (approvedCredits / totalCredits) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="card bg-base-100 border border-base-content/20">
          <div className="card-body p-4 gap-2 text-sm">
            <h2 className="text-xs tracking-wide uppercase text-base-content/75 font-semibold">
              Cursos disponibles
            </h2>
            {sections.map((s) => {
              const count = s.courses.filter(
                (c) => c.status === "available" || c.status === "pending-retry",
              ).length;
              return (
                <div key={s.section} className="flex justify-between">
                  <span className="text-base-content/80">{sectionLabel[s.section]}</span>
                  <span className="font-medium">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    </section>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`

Expected: No errors.

- [ ] **Step 3: Run full test suite to confirm nothing broke**

Run: `npx vitest run`

Expected: All tests pass.

- [ ] **Step 4: Commit**

```bash
git add app/routes/'$programId'/index.tsx
git commit -m "feat: remove action layer from enrollment dashboard (read-only panel)"
```

---

### Task 3: Schedule page — full rewrite

**Files:**
- Rewrite: `app/routes/$programId/schedule.tsx`

- [ ] **Step 1: Replace the entire file with the new implementation**

Replace `app/routes/$programId/schedule.tsx` with:

```tsx
// app/routes/$programId/schedule.tsx
import { useState } from "react";
import { data, redirect, useFetcher } from "react-router";
import type { Route } from "./+types/schedule";
import { getDataAdapter } from "~/domain/data";
import {
  commitSession,
  getSelectedGroupIds,
  getSession,
  getSessionUser,
  setSelectedGroupIds,
} from "~/domain/data/session.server";
import { computeRealSemester } from "~/domain/engine/academic-resolver";
import { buildDashboardSections } from "~/domain/engine/course-filter";
import {
  detectConflicts,
  suggestSchedule,
} from "~/domain/engine/schedule-optimizer";
import type { Conflict } from "~/domain/engine/schedule-optimizer";
import type { Course, CourseGroup, CourseWithStatus, Weekday } from "~/domain/types";

// ── Loader ──────────────────────────────────────────────────────────────────

export async function loader({ request, params }: Route.LoaderArgs) {
  const sessionUser = await getSessionUser(request);
  if (!sessionUser) return redirect("/login");

  const session = await getSession(request);
  let selectedGroupIds = getSelectedGroupIds(session);

  const adapter = getDataAdapter();
  const [student, program, allGroups, courses] = await Promise.all([
    adapter.getStudent(sessionUser.studentId),
    adapter.getProgram(params.programId!),
    adapter.getCourseGroups(params.programId!),
    adapter.getCourses(params.programId!),
  ]);

  if (!student || !program) {
    throw new Response("No encontrado", { status: 404 });
  }

  const realSemester = computeRealSemester(student, program);
  const allSections = buildDashboardSections(student, program, courses, realSemester);

  const availableCourses: CourseWithStatus[] = allSections
    .flatMap((s) => s.courses)
    .filter((c) => c.status === "available" || c.status === "pending-retry");

  const groupsByCourseId: Record<string, CourseGroup[]> = {};
  for (const { course } of availableCourses) {
    groupsByCourseId[course.id] = allGroups.filter((g) => g.courseId === course.id);
  }

  let setCookieHeader: string | undefined;
  if (Object.keys(selectedGroupIds).length === 0 && availableCourses.length > 0) {
    const suggested = suggestSchedule(availableCourses, allGroups);
    selectedGroupIds = Object.fromEntries(suggested.map((g) => [g.courseId, g.id]));
    setSelectedGroupIds(session, selectedGroupIds);
    setCookieHeader = await commitSession(session);
  }

  const pickedGroups: CourseGroup[] = [];
  for (const [courseId, groupId] of Object.entries(selectedGroupIds)) {
    const group = allGroups.find((g) => g.id === groupId && g.courseId === courseId);
    if (group) pickedGroups.push(group);
  }

  const conflicts = detectConflicts(pickedGroups);

  const loaderResult = {
    availableCourses,
    groupsByCourseId,
    selectedGroupIds,
    pickedGroups,
    conflicts,
    programId: params.programId!,
  };

  if (setCookieHeader) {
    return data(loaderResult, { headers: { "Set-Cookie": setCookieHeader } });
  }
  return loaderResult;
}

// ── Action ───────────────────────────────────────────────────────────────────

export async function action({ request }: Route.ActionArgs) {
  const session = await getSession(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "pick-group") {
    const courseId = formData.get("courseId");
    const groupId = formData.get("groupId");
    if (
      typeof courseId === "string" && courseId.length > 0 &&
      typeof groupId === "string" && groupId.length > 0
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
  }

  const url = new URL(request.url);
  return redirect(url.pathname, {
    headers: { "Set-Cookie": await commitSession(session) },
  });
}

// ── Grid constants ───────────────────────────────────────────────────────────

const HOURS = Array.from({ length: 14 }, (_, i) => 7 + i);
const DAY_LABELS = ["LUN", "MAR", "MIÉ", "JUE", "VIE"] as const;
const DAY_COL: Record<Weekday, number> = {
  MON: 2, TUE: 3, WED: 4, THU: 5, FRI: 6, SAT: 7,
};
const SLOT_COLORS = [
  { bg: "bg-blue-100 dark:bg-blue-900/40",   text: "text-blue-800 dark:text-blue-200",   border: "border-blue-300"   },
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

// ── Suggestion Panel ─────────────────────────────────────────────────────────

function SuggestionRow({
  course,
  group,
  groups,
  isConflicting,
  isExpanded,
  conflictingGroupIds,
  onToggle,
}: {
  course: Course;
  group: CourseGroup | undefined;
  groups: CourseGroup[];
  isConflicting: boolean;
  isExpanded: boolean;
  conflictingGroupIds: Set<string>;
  onToggle: () => void;
}) {
  const swapFetcher = useFetcher();
  const removeFetcher = useFetcher();

  return (
    <div
      className={`rounded-lg border ${
        isExpanded
          ? "border-primary bg-primary/5"
          : isConflicting
            ? "border-error/50"
            : "border-base-content/20"
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-2 p-2.5 text-left"
      >
        <div className="min-w-0">
          <p className={`text-xs font-semibold truncate ${isConflicting ? "text-error" : ""}`}>
            {isConflicting && "⚡ "}
            {course.name}
          </p>
          <p className="text-xs text-base-content/50">
            {group ? formatSlots(group.slots) : "Sin grupo asignado"}
          </p>
        </div>
        <span className="text-base-content/30 shrink-0">⇄</span>
      </button>

      {isExpanded && (
        <div className="px-2.5 pb-2.5 space-y-2 border-t border-base-content/10 pt-2">
          <div>
            <p className="text-xs text-base-content/40 uppercase mb-1.5">Cambiar grupo</p>
            <div className="flex flex-wrap gap-1.5">
              {groups.map((g) => {
                const hasConflict = conflictingGroupIds.has(g.id);
                const isActive = g.id === group?.id;
                return (
                  <swapFetcher.Form key={g.id} method="post">
                    <input type="hidden" name="intent" value="pick-group" />
                    <input type="hidden" name="courseId" value={course.id} />
                    <input type="hidden" name="groupId" value={g.id} />
                    <button
                      type="submit"
                      className={`btn btn-xs ${
                        isActive ? "btn-primary" : hasConflict ? "btn-error btn-outline" : "btn-ghost"
                      }`}
                    >
                      {hasConflict ? "⚡ " : ""}
                      {g.id.replace(`GRP-${course.id}-`, "Grp ")} · {formatSlots(g.slots)}
                    </button>
                  </swapFetcher.Form>
                );
              })}
            </div>
          </div>
          <removeFetcher.Form method="post">
            <input type="hidden" name="intent" value="remove-course" />
            <input type="hidden" name="courseId" value={course.id} />
            <button type="submit" className="btn btn-xs btn-error btn-outline w-full">
              Quitar del horario
            </button>
          </removeFetcher.Form>
        </div>
      )}
    </div>
  );
}

function SuggestionPanel({
  assignedCourses,
  groupsByCourseId,
  selectedGroupIds,
  conflictingGroupIds,
}: {
  assignedCourses: CourseWithStatus[];
  groupsByCourseId: Record<string, CourseGroup[]>;
  selectedGroupIds: Record<string, string>;
  conflictingGroupIds: Set<string>;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const totalCredits = assignedCourses.reduce((s, c) => s + c.course.credits, 0);

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-bold text-success">★ Sugerencia automática</p>
        <p className="text-xs text-base-content/60">
          {assignedCourses.length} cursos · {totalCredits}cr
          {conflictingGroupIds.size > 0 && (
            <span className="text-error"> · ⚡ conflictos</span>
          )}
        </p>
      </div>

      {assignedCourses.length === 0 ? (
        <p className="text-xs text-base-content/60">
          Selecciona un grupo en la sección de abajo para agregar cursos al horario.
        </p>
      ) : (
        <div className="space-y-1.5">
          {assignedCourses.map(({ course }) => {
            const groupId = selectedGroupIds[course.id];
            const groups = groupsByCourseId[course.id] ?? [];
            const group = groups.find((g) => g.id === groupId);
            const isConflicting = !!groupId && conflictingGroupIds.has(groupId);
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

// ── Course Card ──────────────────────────────────────────────────────────────

function CourseCard({
  courseWithStatus,
  groups,
  selectedGroupId,
  pickedGroups,
}: {
  courseWithStatus: CourseWithStatus;
  groups: CourseGroup[];
  selectedGroupId: string | undefined;
  pickedGroups: CourseGroup[];
}) {
  const { course, status } = courseWithStatus;
  const fetcher = useFetcher();
  const isInSchedule = selectedGroupId !== undefined;
  const [draftGroupId, setDraftGroupId] = useState("");

  const draftGroup = groups.find((g) => g.id === draftGroupId);
  const pickedWithoutThis = pickedGroups.filter((g) => g.courseId !== course.id);
  const hasConflict = draftGroup
    ? detectConflicts([...pickedWithoutThis, draftGroup]).length > 0
    : false;
  const canAdd = draftGroupId !== "" && !hasConflict;

  const statusLabel = status === "pending-retry" ? "Pendiente" : "Disponible";
  const statusClass = status === "pending-retry" ? "badge-error" : "badge-success badge-soft";

  return (
    <div
      className={`card bg-base-100 border ${
        isInSchedule
          ? "border-primary/40 opacity-60"
          : hasConflict && draftGroupId
            ? "border-error/60"
            : status === "pending-retry"
              ? "border-error/40"
              : "border-base-content/20"
      }`}
    >
      <div className="card-body p-4 gap-2">
        <div className="flex justify-between items-start gap-2">
          <span className="font-mono text-xs text-base-content/60">{course.id}</span>
          <span className={`badge badge-sm shrink-0 ${statusClass}`}>{statusLabel}</span>
        </div>
        <h3 className="font-semibold text-sm leading-snug">{course.name}</h3>
        <p className="text-xs text-base-content/70">{course.credits}cr · Sem. {course.semester}</p>

        {isInSchedule ? (
          <div className="btn btn-sm btn-primary btn-outline w-full mt-1 pointer-events-none">
            En horario
          </div>
        ) : (
          <>
            <select
              value={draftGroupId}
              onChange={(e) => setDraftGroupId(e.target.value)}
              className="select select-sm select-bordered w-full"
              disabled={groups.length === 0}
            >
              <option value="" disabled>
                {groups.length === 0 ? "Sin grupos disponibles" : "— Seleccionar grupo —"}
              </option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.id.replace(`GRP-${course.id}-`, "Grupo ")} · {formatSlots(g.slots)}
                </option>
              ))}
            </select>
            {hasConflict && draftGroupId && (
              <p className="text-xs text-error">⚡ Conflicto de horario</p>
            )}
            <fetcher.Form method="post">
              <input type="hidden" name="intent" value="pick-group" />
              <input type="hidden" name="courseId" value={course.id} />
              <input type="hidden" name="groupId" value={draftGroupId} />
              <button
                type="submit"
                disabled={!canAdd || fetcher.state !== "idle"}
                className={`btn btn-sm w-full ${canAdd ? "btn-success" : ""}`}
              >
                + Agregar
              </button>
            </fetcher.Form>
          </>
        )}
      </div>
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

export default function ProgramSchedule({ loaderData }: Route.ComponentProps) {
  const {
    availableCourses,
    groupsByCourseId,
    selectedGroupIds,
    pickedGroups,
    conflicts,
  } = loaderData;

  const conflictingGroupIds = buildConflictingGroupIds(conflicts);
  const colorByCourseId = new Map(
    pickedGroups.map((g, i) => [g.courseId, SLOT_COLORS[i % SLOT_COLORS.length]]),
  );
  const courseById = new Map(availableCourses.map((c) => [c.course.id, c]));
  const assignedCourses = availableCourses.filter(
    (c) => selectedGroupIds[c.course.id] !== undefined,
  );

  return (
    <section className="space-y-6 max-w-7xl">
      <h1 className="text-2xl font-bold">Horario — 2026-1</h1>

      {conflicts.length > 0 && (
        <div role="alert" className="alert alert-error alert-soft flex-col items-start gap-1">
          <p className="font-semibold">
            ⚡ {conflicts.length}{" "}
            {conflicts.length === 1 ? "conflicto detectado" : "conflictos detectados"}
          </p>
          {conflicts.map((c, i) => (
            <p key={i} className="text-sm">
              {courseById.get(c.groupA.courseId)?.course.name ?? c.groupA.courseId} y{" "}
              {courseById.get(c.groupB.courseId)?.course.name ?? c.groupB.courseId} se
              superponen el {c.day} {c.startHour}–{c.endHour}h
            </p>
          ))}
        </div>
      )}

      {/* Grid + Suggestion panel */}
      <div className="grid xl:grid-cols-[1fr_240px] gap-6 xl:gap-0 xl:divide-x xl:divide-base-content/20">
        {/* Weekly grid */}
        <div className="xl:pr-6 overflow-x-auto">
          <div
            className="grid bg-base-300 rounded-lg overflow-hidden border border-base-content/20 min-w-[400px]"
            style={{
              gridTemplateColumns: "48px repeat(5, 1fr)",
              gridTemplateRows: "32px repeat(14, minmax(40px, 1fr))",
              gap: "1px",
            }}
          >
            <div className="bg-base-200" />
            {DAY_LABELS.map((d) => (
              <div
                key={d}
                className="bg-base-200 text-center text-xs font-bold text-base-content/60 flex items-center justify-center"
              >
                {d}
              </div>
            ))}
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
            {pickedGroups.flatMap((group) => {
              const color = colorByCourseId.get(group.courseId) ?? SLOT_COLORS[0];
              const isConflicting = conflictingGroupIds.has(group.id);
              const courseName = courseById.get(group.courseId)?.course.name ?? group.courseId;
              return group.slots
                .filter((slot) => DAY_COL[slot.day] >= 2 && DAY_COL[slot.day] <= 6)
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
        </div>

        {/* Suggestion panel */}
        <div className="xl:pl-6">
          <SuggestionPanel
            assignedCourses={assignedCourses}
            groupsByCourseId={groupsByCourseId}
            selectedGroupIds={selectedGroupIds}
            conflictingGroupIds={conflictingGroupIds}
          />
        </div>
      </div>

      {/* Available courses strip */}
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wide text-base-content/60 mb-3">
          Cursos disponibles
        </h2>
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {availableCourses.map((cwu) => (
            <CourseCard
              key={cwu.course.id}
              courseWithStatus={cwu}
              groups={groupsByCourseId[cwu.course.id] ?? []}
              selectedGroupId={selectedGroupIds[cwu.course.id]}
              pickedGroups={pickedGroups}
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

- [ ] **Step 3: Run full test suite**

Run: `npx vitest run`

Expected: All tests pass.

- [ ] **Step 4: Commit**

```bash
git add app/routes/'$programId'/schedule.tsx
git commit -m "feat: rewrite schedule page with auto-scheduler, suggestion panel, and course cards"
```

---

### Task 4: Session cleanup — remove dead code, update redirect

**Files:**
- Modify: `app/domain/data/session.server.test.ts`
- Modify: `app/domain/data/session.server.ts`

- [ ] **Step 1: Update the failing assertion in `session.server.test.ts`**

Replace the student redirect assertion:

```ts
expect(
  getPostLoginRedirectPath({ isAdmin: false, programId: "cs-ai" }),
).toBe("/cs-ai");
```

with:

```ts
expect(
  getPostLoginRedirectPath({ isAdmin: false, programId: "cs-ai" }),
).toBe("/cs-ai/schedule");
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run app/domain/data/session.server.test.ts`

Expected: FAIL — `expected '/cs-ai' to be '/cs-ai/schedule'`.

- [ ] **Step 3: Update `session.server.ts`**

Apply two changes:

**Change 1** — update `getPostLoginRedirectPath`:

Replace:
```ts
export function getPostLoginRedirectPath(
  user: Pick<SessionUser, "programId" | "isAdmin">,
): string {
  return user.isAdmin ? "/admin" : `/${user.programId}`;
}
```

with:

```ts
export function getPostLoginRedirectPath(
  user: Pick<SessionUser, "programId" | "isAdmin">,
): string {
  return user.isAdmin ? "/admin" : `/${user.programId}/schedule`;
}
```

**Change 2** — remove the `selectedCourseIds` helpers. Delete these lines (lines 76–87):

```ts
const SELECTED_COURSE_IDS_KEY = "selectedCourseIds";

export function getSelectedCourseIds(session: Session): string[] {
  const value = session.get(SELECTED_COURSE_IDS_KEY);
  if (!Array.isArray(value)) return [];
  return value.every((v) => typeof v === "string") ? value : [];
}

export function setSelectedCourseIds(session: Session, ids: string[]): void {
  session.set(SELECTED_COURSE_IDS_KEY, ids);
}
```

- [ ] **Step 4: Run session tests to verify they pass**

Run: `npx vitest run app/domain/data/session.server.test.ts`

Expected: Both tests PASS.

- [ ] **Step 5: Run full test suite**

Run: `npx vitest run`

Expected: All 60 tests pass (count may grow from Task 1's 6 new tests — expect 66 total).

- [ ] **Step 6: TypeScript final check**

Run: `npx tsc --noEmit`

Expected: No errors.

- [ ] **Step 7: Commit**

```bash
git add app/domain/data/session.server.ts app/domain/data/session.server.test.ts
git commit -m "feat: update post-login redirect to schedule page and remove selectedCourseIds helpers"
```
