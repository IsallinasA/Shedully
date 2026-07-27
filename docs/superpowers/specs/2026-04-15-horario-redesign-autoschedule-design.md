# Horario Redesign + Auto-Scheduler Design

**Date:** 2026-04-15
**Branch:** foundation
**Feature:** Horario page redesign (`/:programId/schedule`) + `suggestSchedule` engine

---

## Goal

Merge the two-step enrollment flow (Panel course selection → Horario group picking) into a single screen. The auto-scheduler drives the experience by proposing one complete, conflict-free schedule on page load. Students can refine it via group swaps, course removal, or full manual override.

---

## What Changes

### Removed
- `+Agregar` toggle buttons and selection banner from `app/routes/$programId/index.tsx`
- `selectedCourseIds` session key and its helpers (`getSelectedCourseIds`, `setSelectedCourseIds`) from `session.server.ts`
- Post-login redirect changes from `/:programId` to `/:programId/schedule`

### Panel (`/:programId`) — becomes read-only
Loses all action-layer code. The loader no longer reads or writes `selectedCourseIds`. The JSX keeps the four curriculum sections (Obligatorias, Optativas, Electivas, Externas) with status badges and block reasons. No functional changes to the domain logic or loader data shape beyond dropping `selectedCourseIds` from the return value.

### Horario (`/:programId/schedule`) — full rewrite
Three-region layout replacing the current two-section (grid + group picker) page.

---

## Horario Page Layout

```
┌──────────────────────────────────────────┬─────────────────────┐
│                                          │                     │
│              Weekly Grid                 │  Suggestion Panel   │
│         (MON–FRI, 7:00–21:00)            │  (auto-scheduler)   │
│         pre-populated on load            │                     │
│                                          │                     │
├──────────────────────────────────────────┴─────────────────────┤
│                    Available Courses                            │
│   card  ·  card  ·  card  ·  card  ·  card  ·  card            │
└─────────────────────────────────────────────────────────────────┘
```

### Region 1 — Weekly Grid (top-left)

Same CSS Grid implementation as the current schedule page (MON–FRI columns, hour rows, explicit placement). Pre-populated from the auto-scheduler result on page load. Every state change anywhere on the page reflects on the grid immediately (no confirm step).

A **"Limpiar horario"** button in the page header clears `selectedGroupIds` from the session, resets the grid to empty, and lets the student start fully manual.

### Region 2 — Suggestion Panel (top-right sidebar)

Displays the auto-scheduler's single best suggestion. Content:

- Header: "★ Sugerencia automática · N cursos · Xcr · 0 conflictos"
- One row per course in the suggestion. Each row shows: course name + assigned group + schedule.
- A **⇄** icon on each row indicates it is interactive. Tapping a row expands it in-place to reveal:
  - **Group swap chips**: one chip per available group for that course, each labeled with group ID + days/hours. The currently assigned group is highlighted. Chips for groups that would create a conflict are labeled ⚡. Tapping a chip reassigns that course to the new group, persists via `useFetcher`, and updates the grid live.
  - **"Quitar del horario"** button: removes the course from `selectedGroupIds`, collapses the row and removes it from the suggestion panel, and clears its block from the grid. The student is then free to fill the slot manually via the bottom cards.
- Only one row is expanded at a time; opening a new row collapses the previous one.

### Region 3 — Available Courses (bottom)

A responsive card grid (2 cols on mobile, 3–4 cols on desktop) showing every `available` and `pending-retry` course for the student's current semester. Each card contains:

| Element | Behaviour |
|---|---|
| Course name + ID | Display only |
| Status badge | `available` / `pending-retry` |
| Group picker dropdown | Lists all groups for that course with schedule info |
| `+Agregar` button | **Disabled** unless a group is selected AND that group has no conflict with the current grid. Enabled → green. Conflict → red border on card, button stays disabled. Already in schedule → button replaced with "En horario" label, card dimmed. |

Submitting `+Agregar` adds `courseId → groupId` to `selectedGroupIds`, persists via form action, and updates the grid live.

---

## Auto-Scheduler Algorithm

**Location:** New export from `app/domain/engine/schedule-optimizer.ts`

**Signature:**
```ts
export function suggestSchedule(
  availableCourses: Course[],
  allGroups: CourseGroup[],
): CourseGroup[]
```

**Input:** All courses with status `available` or `pending-retry` for the student + all groups for the program.

**Output:** The largest conflict-free set of groups (one per course), ordered by academic priority. Returns an empty array if no courses are available.

**Algorithm:**
1. Sort courses by priority: `pending-retry` first, then `available` sorted by semester ascending (lower semester = more urgent).
2. Try to assign one conflict-free group to every course (backtracking over group permutations, using the existing `slotsOverlap` logic).
3. If a fully conflict-free assignment covering all courses is not found, remove the lowest-priority course from the candidate set and retry from step 2.
4. Repeat until a conflict-free assignment is found or the candidate set is empty.
5. Return the winning group set. The result is always conflict-free. It may contain fewer courses than the input if conflicts made a full assignment impossible.

**Constraints:**
- Pure function — no I/O, no side effects.
- Must be covered by unit tests: empty input, happy path (all courses fit), conflict forces one course to be dropped.

---

## Session State Changes

| Key | Before | After |
|---|---|---|
| `selectedCourseIds` | `string[]` — courses toggled on dashboard | **Removed** |
| `selectedGroupIds` | `Record<string, string>` — courseId → groupId | **Kept**, now the single source of truth for the entire Horario |

A group present in `selectedGroupIds` = that course is on the grid. No other state needed.

---

## Loader / Action Changes

### `app/routes/$programId/schedule.tsx` loader

```
1. Auth check → redirect to /login if no session
2. Read selectedGroupIds from session
3. Fetch student + program + allGroups + courses for programId (all parallel)
4. Compute realSemester via computeRealSemester(student, program)
5. Compute availableCourses (available + pending-retry) via buildDashboardSections — filter for those two statuses
6. IF selectedGroupIds is empty:
     a. Run suggestSchedule(availableCourses, allGroups) → suggested groups
     b. Populate selectedGroupIds from suggested groups
     c. Commit session — return loader data WITH Set-Cookie header:
        `return data(loaderResult, { headers: { "Set-Cookie": await commitSession(session) } })`
7. Resolve pickedGroups from selectedGroupIds
8. Run detectConflicts(pickedGroups)
9. Return: { availableCourses, groupsByCourseId, selectedGroupIds, pickedGroups, conflicts, programId }
```

Step 6 means the auto-scheduler runs exactly once — on first visit or after "Limpiar horario". Subsequent loads skip it and use whatever is already in the session. The `data()` helper (from `react-router`) lets the loader set a cookie without redirecting.

### `app/routes/$programId/schedule.tsx` action

Handles two intents:

| Intent | Payload | Effect |
|---|---|---|
| `pick-group` | `courseId`, `groupId` | Sets `selectedGroupIds[courseId] = groupId` |
| `remove-course` | `courseId` | Deletes `selectedGroupIds[courseId]` |
| `clear-schedule` | — | Sets `selectedGroupIds = {}` |

All actions redirect back to the current URL with `Set-Cookie`.

### `app/routes/$programId/index.tsx` loader + component

Remove `selectedCourseIds` from loader return. Remove `ToggleButton` component and selection banner from JSX. No other changes.

---

## Files Affected

| File | Change |
|---|---|
| `app/domain/engine/schedule-optimizer.ts` | Add `suggestSchedule` export |
| `app/domain/engine/schedule-optimizer.test.ts` | Add tests for `suggestSchedule` |
| `app/domain/data/session.server.ts` | Remove `getSelectedCourseIds`, `setSelectedCourseIds` |
| `app/routes/$programId/schedule.tsx` | Full rewrite |
| `app/routes/$programId/index.tsx` | Remove toggle buttons, banner, and `selectedCourseIds` from loader |
| `app/domain/data/session.server.ts` | Change `getPostLoginRedirectPath` to return `/${programId}/schedule` for students |

---

## What Stays Untouched

- History page (`history.tsx`) — no changes
- All domain engines: `academic-resolver`, `course-filter`, `sequence-manager`, `history-resolver`, `detectConflicts`
- All types in `types.ts` except removing nothing (types only grow)
- All mock data files
- All existing tests — none should break
