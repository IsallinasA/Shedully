# Schedule Builder Design

**Date:** 2026-04-15
**Branch:** foundation
**Feature:** Schedule Builder (`/:programId/schedule`)

---

## Goal

Allow students to select courses on the enrollment dashboard, then visit a schedule page where they pick a group (section) for each selected course and see a live weekly grid that highlights any time conflicts.

**Out of scope:** The "suggest optimal" button / automatic schedule optimization. Conflict detection only — no resolver.

---

## User Flow

1. Student is on the enrollment dashboard (`/:programId`).
2. Available and pending-retry course cards have a **"+ Agregar"** toggle. Clicking it adds the course to their schedule selection (stored in the session cookie). A banner at the top of the dashboard counts selected courses and links to the schedule page.
3. Student navigates to `/:programId/schedule`.
4. The schedule page shows a **weekly grid** (MON–FRI, 7:00–21:00) and a **group panel** below it.
5. Each selected course has a dropdown in the group panel. The student picks a group; the grid updates immediately (form action + revalidation). Conflicting blocks are highlighted in red.
6. If `selectedCourseIds` is empty, the schedule page shows an empty state with a link back to the dashboard.

---

## Data Model

### New types in `app/domain/types.ts`

```ts
export type Weekday = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT";

export interface TimeSlot {
  day: Weekday;
  startHour: number;  // 7 = 7:00, 9 = 9:00
  endHour: number;    // exclusive: 9 = ends at 9:00, not at 9:59
  room?: string;
}

export interface CourseGroup {
  id: string;
  courseId: string;
  programId: string;
  period: string;       // "2026-1"
  professor?: string;
  slots: TimeSlot[];    // a course can meet on multiple days
  capacity: number;
  enrolled: number;
}
```

### Session cookie additions (`session.server.ts`)

Two new optional fields on the session:

```ts
selectedCourseIds: string[]               // courses toggled on the dashboard
selectedGroupIds: Record<string, string>  // courseId → groupId chosen on schedule page
```

Both default to empty (`[]` and `{}`) when not set.

---

## Mock Data

New file: `app/domain/data/mock/groups.ts`

Provides 2 groups per course for the CS-AI courses currently reachable by mock students:

- **Semester 1** (Sofia's available courses): PCIA1001–1005
- **Semester 5** (Carlos's available/pending-retry courses): PCIA5001–5004

Each group has 2 `TimeSlot` entries (e.g., Monday + Wednesday same hours). Groups are designed so that:
- Group A and Group B for the same course have non-overlapping days/times (no intra-course conflict).
- At least one cross-course conflict exists between specific Group A combinations (to exercise the conflict detection engine in development).

Example:
```ts
{ id: "GRP-PCIA5001-A", courseId: "PCIA5001", programId: "cs-ai", period: "2026-1",
  professor: "Dr. Herrera", capacity: 30, enrolled: 18,
  slots: [
    { day: "MON", startHour: 7, endHour: 9, room: "Sal 301" },
    { day: "WED", startHour: 7, endHour: 9, room: "Sal 301" },
  ]
}
```

---

## Adapter

New method added to the mock adapter interface and implementation:

```ts
getCourseGroups(programId: string): Promise<CourseGroup[]>
```

Returns all groups for the given program (filtered by the caller if needed). The mock implementation reads from `groups.ts`.

---

## Engine: `app/domain/engine/schedule-optimizer.ts`

```ts
export interface Conflict {
  groupA: CourseGroup;
  groupB: CourseGroup;
  day: Weekday;
  startHour: number;
  endHour: number;
}

/**
 * Detects time conflicts between a set of selected course groups.
 * Two slots conflict when they share the same day AND their time ranges overlap:
 *   slotA.startHour < slotB.endHour && slotB.startHour < slotA.endHour
 * Adjacent times (A ends at 9, B starts at 9) are NOT conflicts.
 */
export function detectConflicts(groups: CourseGroup[]): Conflict[]
```

**Algorithm:** Compare every pair `(i, j)` where `i < j`. For each pair, compare every slot of group A against every slot of group B. Emit one `Conflict` per overlapping slot pair.

**Test file:** `app/domain/engine/schedule-optimizer.test.ts`

| Scenario | Expected |
|----------|----------|
| Two groups on different days | No conflict |
| Two groups same day, non-overlapping | No conflict |
| Two groups same day, overlapping | 1 conflict |
| Adjacent times (A ends at 9, B starts at 9) | No conflict |
| Three groups: A↔B and B↔C conflict | 2 conflicts |
| Empty array | No conflicts |

---

## Dashboard Changes: `app/routes/$programId/index.tsx`

### Action

A new `action` export handles course selection toggling:

```ts
export async function action({ request }: Route.ActionArgs) {
  // read session
  // read formData: intent="toggle-course", courseId
  // add or remove courseId from selectedCourseIds
  // commit session → return null
}
```

### Component changes

1. **Course cards** with status `available` or `pending-retry` get a toggle button at the bottom of the card:
   - Not selected: `+ Agregar` (ghost/outline style)
   - Selected: `✓ Agregado` (success style, green tint on card border)
   - The button submits a small form with `intent="toggle-course"` and the `courseId`.

2. **Selection banner** shown at the top of the main content area when `selectedCourseIds.length > 0`:
   ```
   N cursos seleccionados para horario  [Ver horario →]
   ```
   The banner uses `selectedCourseIds` from the loader data (read from session).

The loader gains one new return field: `selectedCourseIds: string[]` (read from session).

---

## Schedule Page: `app/routes/$programId/schedule.tsx`

### Loader

```ts
export async function loader({ request, params }: Route.LoaderArgs) {
  // auth guard → redirect /login
  // read selectedCourseIds, selectedGroupIds from session
  // adapter.getCourseGroups(params.programId!) → allGroups
  // filter allGroups to selectedCourseIds
  // adapter.getCourses(params.programId!) → courses (for names)
  // resolve pickedGroups: for each courseId, find group by selectedGroupIds[courseId] or null
  // detectConflicts(pickedGroups.filter(Boolean))
  // return { selectedCourses, groupsByCourseId, selectedGroupIds, conflicts }
}
```

### Action

```ts
export async function action({ request }: Route.ActionArgs) {
  // read session
  // read formData: intent="pick-group", courseId, groupId
  // update selectedGroupIds[courseId] = groupId
  // commit session → return null
}
```

### Component

**Top:** Page heading "Horario — 2026-1". If `selectedCourses` is empty → empty state with link to dashboard.

**Conflict banner** (only when `conflicts.length > 0`):
```
⚡ N conflicto(s) detectado(s) — [course A] y [course B] se superponen el [día] [hora]–[hora]
```

**Weekly grid:**
- CSS Grid: `grid-template-columns: 48px repeat(5, 1fr)`
- CSS Grid: `grid-template-rows: auto repeat(14, minmax(40px, 1fr))` (hours 7–21)
- Day headers in row 1, time labels in column 1
- Each picked group's slots render as a colored block:
  - `grid-column: dayIndex + 2` (MON=2, TUE=3, …, FRI=6)
  - `grid-row: (slot.startHour - 7 + 2) / (slot.endHour - 7 + 2)` (row 1 = header)
  - Color assigned per course (consistent color map)
  - Conflicting blocks: red border + `⚡` prefix in label

**Group panel** (below the grid):
- One card per selected course
- Shows course name, current group's time summary
- `<select>` dropdown listing all groups for that course
  - Options with conflicts marked `⚡`
  - Changing the select submits the pick-group form action

---

## Files Changed

| File | Action |
|------|--------|
| `app/domain/types.ts` | Add `Weekday`, `TimeSlot`, `CourseGroup` |
| `app/domain/data/mock/groups.ts` | Create — mock groups for CS-AI |
| `app/domain/data/mock/adapter.ts` | Add `getCourseGroups` method |
| `app/domain/engine/schedule-optimizer.ts` | Create — `detectConflicts` |
| `app/domain/engine/schedule-optimizer.test.ts` | Create — 6 test scenarios |
| `app/routes/$programId/index.tsx` | Add action + select toggle on cards + selection banner |
| `app/routes/$programId/schedule.tsx` | Full rewrite — loader + action + grid + group panel |

Session schema (`session.server.ts`) is not modified — the two new fields use the existing flexible session storage with defaults applied at read time in each loader/action.
