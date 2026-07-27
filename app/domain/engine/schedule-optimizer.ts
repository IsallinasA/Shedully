import type { CourseGroup, CourseWithStatus, TimeSlot, Weekday } from "~/domain/types";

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

function backtrack(
  remaining: CourseWithStatus[],
  groupsByCourse: Map<string, CourseGroup[]>,
  assigned: CourseGroup[],
): CourseGroup[] | null {
  if (remaining.length === 0) return assigned;

  const [head, ...tail] = remaining;
  const candidates = groupsByCourse.get(head.course.id) ?? [];

  for (const group of candidates) {
    if (!groupConflictsWithAny(group, assigned)) {
      const result = backtrack(tail, groupsByCourse, [...assigned, group]);
      if (result !== null) return result;
    }
  }

  return null;
}

/**
 * Returns true if `group` has a time-slot overlap with any group in `assigned`.
 * O(assigned * slots²) — avoids recomputing all pairwise conflicts from scratch.
 */
function groupConflictsWithAny(
  group: CourseGroup,
  assigned: CourseGroup[],
): boolean {
  for (const other of assigned) {
    for (const slotA of group.slots) {
      for (const slotB of other.slots) {
        if (slotsOverlap(slotA, slotB)) return true;
      }
    }
  }
  return false;
}
