// app/domain/engine/course-filter.ts
import type {
  Course,
  CourseStatus,
  CourseWithStatus,
  CurriculumSection,
  DashboardSection,
  Program,
  Student,
} from "~/domain/types";
import { getNextInSequence } from "./sequence-manager";

const SECTION_ORDER: CurriculumSection[] = [
  "obligatorias",
  "optativas",
  "electivas",
  "externas",
];

const STATUS_SORT_ORDER: Record<CourseStatus, number> = {
  "pending-retry": 0,
  available: 1,
  "blocked-prereq": 2,
  "blocked-approved": 3,
  "blocked-sequence": 4,
};

/**
 * Determines the status of a single course for a given student.
 * Called only for non-sequential lines — sequential lines are handled by sequence-manager.
 *
 * Priority order:
 *   1. approved → blocked-approved
 *   2. failed   → pending-retry
 *   3. prereq missing → blocked-prereq (with reason listing missing course names/ids)
 *   4. otherwise → available
 *
 * Note: Sequential lines don't track blockReason; they only use status.
 */
export function getCourseStatus(
  course: Course,
  approvedIds: Set<string>,
  failedIds: Set<string>,
  allCoursesById?: Map<string, Course>,
): { status: CourseStatus; blockReason?: string } {
  if (approvedIds.has(course.id)) {
    return { status: "blocked-approved" };
  }

  if (failedIds.has(course.id)) {
    return { status: "pending-retry" };
  }

  const missingPrereqs = course.prerequisites.filter(
    (prereqId) => !approvedIds.has(prereqId),
  );

  if (missingPrereqs.length > 0) {
    const names = missingPrereqs.map((id) => {
      const found = allCoursesById?.get(id);
      return found ? found.name : id;
    });
    return {
      status: "blocked-prereq",
      blockReason: `Requiere: ${names.join(", ")}`,
    };
  }

  return { status: "available" };
}

/**
 * Builds the four dashboard sections from student + program + courses.
 *
 * - Excludes courses where course.semester > realSemester + 1
 * - Non-sequential lines: applies getCourseStatus per course
 * - Sequential lines: delegates to sequence-manager for statuses
 * - Sections returned in display order: obligatorias → optativas → electivas → externas
 * - Courses within each section sorted: pending-retry → available → blocked-*
 */
export function buildDashboardSections(
  student: Student,
  program: Program,
  courses: Course[],
  realSemester: number,
): DashboardSection[] {
  const approvedIds = new Set(
    student.academicHistory
      .filter((r) => r.status === "approved")
      .map((r) => r.courseId),
  );
  const failedIds = new Set(
    student.academicHistory
      .filter((r) => r.status === "failed")
      .map((r) => r.courseId),
  );
  const allCoursesById = new Map(courses.map((c) => [c.id, c]));
  const maxSemester = realSemester + 1;

  // Group lines by section type
  const linesBySection = new Map<CurriculumSection, typeof program.curriculumLines[0][]>();
  for (const line of program.curriculumLines) {
    const existing = linesBySection.get(line.section) ?? [];
    existing.push(line);
    linesBySection.set(line.section, existing);
  }

  const sections: DashboardSection[] = [];

  for (const section of SECTION_ORDER) {
    const lines = linesBySection.get(section) ?? [];
    const sectionCourses: CourseWithStatus[] = [];

    for (const line of lines) {
      if (line.isSequential) {
        const seqCourses = getNextInSequence(line, approvedIds);
        // Apply the realSemester filter to sequential results too
        const filtered = seqCourses.filter((c) => c.course.semester <= maxSemester);
        sectionCourses.push(...filtered);
        continue;
      }

      const lineCourses = courses.filter(
        (c) => c.lineId === line.id && c.semester <= maxSemester,
      );

      for (const course of lineCourses) {
        const { status, blockReason } = getCourseStatus(
          course,
          approvedIds,
          failedIds,
          allCoursesById,
        );
        sectionCourses.push({ course, status, blockReason });
      }
    }

    sectionCourses.sort(
      (a, b) => STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status],
    );

    sections.push({ section, courses: sectionCourses });
  }

  return sections;
}
