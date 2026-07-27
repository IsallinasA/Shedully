import type { Program, Student } from "~/domain/types";

/**
 * Determines the student's real current semester by walking creditsBySemester
 * cumulatively until the approved credits total is exceeded.
 * Example: [18, 17, 17, ...] with 75 approved credits → semester 5
 */
export function computeRealSemester(student: Student, program: Program): number {
  let cumulative = 0;
  for (let i = 0; i < program.creditsBySemester.length; i++) {
    cumulative += program.creditsBySemester[i];
    if (student.approvedCredits < cumulative) {
      return i + 1; // 1-indexed
    }
  }
  return program.creditsBySemester.length; // all semesters complete
}

/** Returns a Set of courseIds with status 'approved' in the student's history. */
export function getApprovedCourseIds(student: Student): Set<string> {
  return new Set(
    student.academicHistory
      .filter((r) => r.status === "approved")
      .map((r) => r.courseId),
  );
}

/** Returns a Set of courseIds with status 'failed' in the student's history. */
export function getFailedCourseIds(student: Student): Set<string> {
  return new Set(
    student.academicHistory
      .filter((r) => r.status === "failed")
      .map((r) => r.courseId),
  );
}
