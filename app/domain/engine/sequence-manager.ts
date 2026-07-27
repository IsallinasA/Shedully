// app/domain/engine/sequence-manager.ts
import type { CourseWithStatus, CurriculumLine } from "~/domain/types";

/**
 * Computes the courses to show for a sequential line (Humanidades or Optativas).
 *
 * Algorithm:
 *   1. Find the highest sequenceOrder that has at least one course in approvedIds.
 *      This is maxApprovedOrder (0 if nothing approved).
 *   2. The "next" order = maxApprovedOrder + 1.
 *   3. For each course:
 *      - sequenceOrder < nextOrder → blocked-approved
 *        (all prior-level options count as done once the sequence has advanced)
 *      - sequenceOrder === nextOrder:
 *          prereqs all met → available
 *          prereqs missing → blocked-prereq (H-II filtering happens here naturally)
 *      - sequenceOrder > nextOrder → blocked-sequence
 */
export function getNextInSequence(
  line: CurriculumLine,
  approvedIds: Set<string>,
): CourseWithStatus[] {
  const courses = line.courses.filter((c) => c.sequenceOrder !== undefined);

  // Find the highest sequence order that has been approved
  const maxApprovedOrder = courses.reduce((max, course) => {
    if (approvedIds.has(course.id) && (course.sequenceOrder ?? 0) > max) {
      return course.sequenceOrder!;
    }
    return max;
  }, 0);

  const nextOrder = maxApprovedOrder + 1;

  return courses.map((course) => {
    const order = course.sequenceOrder!;

    // Prior levels: all count as blocked-approved once sequence has advanced past them
    if (order < nextOrder) {
      return { course, status: "blocked-approved" as const };
    }

    // Current level: check prerequisites (this is how H-II filtering works —
    // only the H-II that continues the chosen H-I has its prereq met)
    if (order === nextOrder) {
      const missingPrereqs = course.prerequisites.filter(
        (prereqId) => !approvedIds.has(prereqId),
      );

      if (missingPrereqs.length > 0) {
        // For H-II: another H-I track was chosen, so this branch is irrelevant
        return { course, status: "blocked-prereq" as const };
      }

      return { course, status: "available" as const };
    }

    // Future levels: locked until current level is approved
    return { course, status: "blocked-sequence" as const };
  });
}
