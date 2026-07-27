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
  finalGradeByCourseId: Map<string, number> = new Map(),
): HistoryView {
  const courseById = new Map(courses.map((c) => [c.id, c]));

  // Group entries by semester number
  const bySemester = new Map<number, HistoryCourseEntry[]>();

  for (const record of student.academicHistory) {
    if (record.status === "in-progress") continue;

    const course = courseById.get(record.courseId);
    if (!course) continue;

    const existing = bySemester.get(course.semester) ?? [];
    existing.push({
      course,
      status: record.status,
      finalGrade: finalGradeByCourseId.get(course.id),
    });
    bySemester.set(course.semester, existing);
  }

  // Build sorted semester list
  const semesters: HistorySemester[] = Array.from(bySemester.entries())
    .sort(([a], [b]) => a - b)
    .map(([semesterNumber, entries]) => {
      const approvedCredits = entries
        .filter((e) => e.status === "approved")
        .reduce((sum, e) => sum + e.course.credits, 0);
      const fallbackCredits = entries.reduce(
        (sum, e) => sum + e.course.credits,
        0,
      );
      const targetCredits =
        program.creditsBySemester[semesterNumber - 1] ?? fallbackCredits;
      const failedCourses = entries.filter((e) => e.status === "failed").length;
      return {
        semesterNumber,
        approvedCredits,
        targetCredits,
        failedCourses,
        courses: entries,
      };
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
