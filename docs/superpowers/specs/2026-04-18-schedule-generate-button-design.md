# Schedule Generator Button — Design

**Date:** 2026-04-18
**Branch:** main
**Feature:** On-demand schedule generation with implicit pinning + optimizer test coverage

---

## Goal

Replace automatic schedule generation on page load with an explicit user-triggered flow. Students control when the optimizer runs. Courses they manually select are implicitly treated as pinned — the generator never overwrites them.

---

## Behavioral Changes

### Auto-generation removed from loader

The loader currently calls `suggestSchedule` when `selectedGroupIds` is empty and persists the result in the session. This is removed. The loader becomes read-only: it fetches, computes, and returns — it never writes to session.

First-time visitors see an empty grid with a "Generar sugerencia" button. The optimizer only runs when the student explicitly asks.

### Implicit pinning

Any course present in `selectedGroupIds` is implicitly pinned. "Completar horario" passes the already-assigned groups as fixed and runs the optimizer only on unassigned actionable courses. The existing session state is the sole source of truth — no new `pinnedGroupIds` key needed.

### New action intent: `suggest-schedule`

A single new intent handles all three generation cases:

| Intent payload | `mode` value | Behavior |
|---|---|---|
| Generate from scratch (empty) | `"full"` | Runs `suggestSchedule` on all actionable courses |
| Fill remaining slots | `"fill"` | Runs `suggestSchedule` only on unassigned actionable courses, merges result with existing `selectedGroupIds` |
| Regenerate from scratch (non-empty) | `"full"` | Same as empty case — clears first, then generates |

Both `"full"` modes clear `selectedGroupIds` before generating, so "Regenerar desde cero" does not need a separate `clear-schedule` + redirect round-trip.

---

## SuggestionPanel — Three States

The panel replaces "★ Sugerencia automática" header text with context-sensitive content based on how many actionable courses are assigned:

### State 1 — Empty schedule (`assignedCourses.length === 0`)

```
★ Sugerencia automática
Sin cursos en el horario.
[ Generar sugerencia ]          ← primary btn-success
```

### State 2 — Partially filled (assigned < total actionable)

```
★ Sugerencia automática
3 cursos · 12cr
[ Completar horario ]           ← primary btn-success
  Regenerar desde cero          ← ghost link, small
```

### State 3 — All actionable courses assigned

```
★ Sugerencia automática
5 cursos · 20cr [· ⚡ conflictos if any]
  Regenerar desde cero          ← ghost link, small
```

The `totalActionableCourses` count is derived from `availableCourses` (already in loader data). The panel receives this as a new prop.

---

## "Limpiar horario" Button

A small `btn-ghost btn-xs` button placed inline with the "Horario — 2026-1" heading in `schedule.tsx`. Submits `intent=clear-schedule` via a `useFetcher` form. Visible only when `pickedGroups.length > 0`.

```
Horario — 2026-1   [Limpiar]
```

---

## Loader Changes

Remove from `schedule.loader.ts`:
- The `suggestSchedule` call and the `if (Object.keys(selectedGroupIds).length === 0)` block
- The `shouldPersistSelection` flag and the conditional `data()` with `Set-Cookie`
- The `sanitizeSelectedGroupIds` call still remains — stale group IDs should still be cleaned up on load

`sanitizeSelectedGroupIds` may still mutate state (if stale groups are dropped), so the conditional `Set-Cookie` on sanitization remains. Only the auto-suggest write is removed.

---

## Action Changes

Add to `schedule.action.ts` — new `suggest-schedule` intent:

```ts
} else if (intent === "suggest-schedule") {
  const mode = formData.get("mode"); // "full" | "fill"
  // fetch student + program + groups + courses (same as loader)
  // run suggestSchedule on the appropriate subset
  // merge or replace selectedGroupIds
  // setSelectedGroupIds(session, next)
}
```

The action must re-fetch `availableCourses` and `allGroups` to run the optimizer. This mirrors the loader's fetch pattern. No shared helper is needed — the action is a thin orchestrator.

---

## Files Affected

| File | Change |
|---|---|
| `schedule.loader.ts` | Remove auto-suggest block; keep sanitize block |
| `schedule.action.ts` | Add `suggest-schedule` intent |
| `schedule.tsx` | Add "Limpiar horario" button near heading |
| `suggestion-panel.tsx` | Three-state UI, receives `totalActionableCourses` prop |
| `suggestion-row.tsx` | No change |
| `course-card.tsx` | No change |

---

## Tests

New test file: `app/domain/engine/schedule-optimizer.test.ts`

### `detectConflicts`

| Test | Description |
|---|---|
| empty input | Returns `[]` |
| no overlap (adjacent hours) | Returns `[]` — 9–11 and 11–13 on same day are not conflicts |
| no overlap (different days) | Returns `[]` |
| simple overlap | Returns 1 conflict with correct groupA, groupB, day, startHour, endHour |
| three-group chain (A∩B and B∩C) | Returns 2 conflicts; correct identity assertions on each |

### `suggestSchedule`

| Test | Description |
|---|---|
| empty input | Returns `[]` |
| all courses fit (no conflicts) | Returns one group per course, all conflict-free |
| conflict forces one course dropped | Returns the maximum conflict-free subset, lowest-priority course omitted |
| no groups available for a course | Course is skipped, remaining courses are still assigned |

All tests use a local `makeGroup` helper typed with `Weekday` and `TimeSlot` from `~/domain/types`. No mocking — pure function calls only.

---

## What Stays Untouched

- `detectConflicts` logic
- `suggestSchedule` algorithm
- `sanitizeSelectedGroupIds` / `sameSelectedGroupIds` utilities
- `buildScheduleSections` and all curriculum display components
- CSS grid rendering
- All existing 23 tests
