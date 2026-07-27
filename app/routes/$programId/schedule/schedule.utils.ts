import { getCourseStatus } from "~/domain/engine/course-filter";
import { detectConflicts } from "~/domain/engine/schedule-optimizer";
import { getNextInSequence } from "~/domain/engine/sequence-manager";
import type {
  Course,
  CourseGroup,
  CourseStatus,
  CourseWithStatus,
  CurriculumLine,
  CurriculumSection,
  Program,
  Student,
  Weekday,
} from "~/domain/types";

export const SECTION_ORDER: CurriculumSection[] = [
  "obligatorias",
  "optativas",
  "electivas",
  "externas",
];

export const SECTION_LABEL: Record<CurriculumSection, string> = {
  obligatorias: "Obligatorias",
  optativas: "Optativas",
  electivas: "Electivas",
  externas: "Externas",
};

export const DAY_LABEL: Record<Weekday, string> = {
  MON: "LUN",
  TUE: "MAR",
  WED: "MIÉ",
  THU: "JUE",
  FRI: "VIE",
  SAT: "SÁB",
};

export const GRID_DAY_LABELS: Weekday[] = ["MON", "TUE", "WED", "THU", "FRI"];

export const GRID_DAY_COLUMN: Record<Weekday, number> = {
  MON: 2,
  TUE: 3,
  WED: 4,
  THU: 5,
  FRI: 6,
  SAT: 7,
};

export const HOURS = Array.from({ length: 14 }, (_, index) => 7 + index);

export const SLOT_COLORS = [
  {
    bg: "bg-blue-700/65 dark:bg-blue-900/40",
    text: "text-white dark:text-blue-200",
    border: "border-blue-700/80 dark:border-blue-700",
  },
  {
    bg: "bg-green-700/65 dark:bg-green-900/40",
    text: "text-white dark:text-green-200",
    border: "border-green-700/80 dark:border-green-700",
  },
  {
    bg: "bg-amber-600/65 dark:bg-amber-900/40",
    text: "text-white dark:text-amber-200",
    border: "border-amber-600/80 dark:border-amber-700",
  },
  {
    bg: "bg-violet-700/65 dark:bg-violet-900/40",
    text: "text-white dark:text-violet-200",
    border: "border-violet-700/80 dark:border-violet-700",
  },
  {
    bg: "bg-orange-600/65 dark:bg-orange-900/40",
    text: "text-white dark:text-orange-200",
    border: "border-orange-600/80 dark:border-orange-700",
  },
] as const;

export type ScheduleLineGroup = {
  line: CurriculumLine;
  courses: CourseWithStatus[];
  availableCount: number;
  blockedCount: number;
};

export type ScheduleSectionGroup = {
  section: CurriculumSection;
  lines: ScheduleLineGroup[];
  availableCount: number;
  blockedCount: number;
};

export type LoaderData = {
  curriculumSections: ScheduleSectionGroup[];
  availableCourses: CourseWithStatus[];
  groupsByCourseId: Record<string, CourseGroup[]>;
  selectedGroupIds: Record<string, string>;
  pickedGroups: CourseGroup[];
  conflicts: ReturnType<typeof detectConflicts>;
  semesterCredits: number;
  isLiquidated: boolean;
};

export function isActionableCourse(course: CourseWithStatus): boolean {
  return course.status === "available" || course.status === "pending-retry";
}

function courseStatusPriority(status: CourseStatus): number {
  switch (status) {
    case "pending-retry":
      return 0;
    case "available":
      return 1;
    case "blocked-prereq":
      return 2;
    case "blocked-sequence":
      return 3;
    case "blocked-approved":
      return 4;
  }
}

function sortCourseEntries(
  left: CourseWithStatus,
  right: CourseWithStatus,
): number {
  const statusDiff =
    courseStatusPriority(left.status) - courseStatusPriority(right.status);
  if (statusDiff !== 0) return statusDiff;
  const semesterDiff = left.course.semester - right.course.semester;
  if (semesterDiff !== 0) return semesterDiff;
  return left.course.name.localeCompare(right.course.name);
}

export function sameSelectedGroupIds(
  left: Record<string, string>,
  right: Record<string, string>,
): boolean {
  const leftEntries = Object.entries(left);
  const rightEntries = Object.entries(right);
  if (leftEntries.length !== rightEntries.length) return false;
  return leftEntries.every(
    ([courseId, groupId]) => right[courseId] === groupId,
  );
}

export function canSelectGroup(
  courseId: string,
  groupId: string,
  selectedGroupIds: Record<string, string>,
  allGroups: CourseGroup[],
): { ok: true } | { ok: false; reason: "not-found" | "full" | "conflict" } {
  const selectedGroup = allGroups.find(
    (group) => group.courseId === courseId && group.id === groupId,
  );
  if (!selectedGroup) {
    return { ok: false, reason: "not-found" };
  }
  if (selectedGroup.enrolled >= selectedGroup.capacity) {
    return { ok: false, reason: "full" };
  }

  const currentGroups = Object.entries(selectedGroupIds)
    .filter(([existingCourseId]) => existingCourseId !== courseId)
    .map(([existingCourseId, existingGroupId]) =>
      allGroups.find(
        (group) =>
          group.courseId === existingCourseId && group.id === existingGroupId,
      ),
    )
    .filter((group): group is CourseGroup => group !== undefined);

  const conflicts = detectConflicts([...currentGroups, selectedGroup]);
  if (conflicts.length > 0) {
    return { ok: false, reason: "conflict" };
  }

  return { ok: true };
}

export function sanitizeSelectedGroupIds(
  selectedGroupIds: Record<string, string>,
  availableCourseIds: Set<string>,
  allGroups: CourseGroup[],
): Record<string, string> {
  const nextSelectedGroupIds: Record<string, string> = {};

  for (const [courseId, groupId] of Object.entries(selectedGroupIds)) {
    if (!availableCourseIds.has(courseId)) continue;

    const groupExists = allGroups.some(
      (group) => group.courseId === courseId && group.id === groupId,
    );

    if (groupExists) {
      nextSelectedGroupIds[courseId] = groupId;
    }
  }

  return nextSelectedGroupIds;
}

export function buildScheduleSections(
  student: Student,
  program: Program,
  courses: Course[],
  realSemester: number,
): ScheduleSectionGroup[] {
  const approvedIds = new Set(
    student.academicHistory
      .filter((record) => record.status === "approved")
      .map((record) => record.courseId),
  );
  const failedIds = new Set(
    student.academicHistory
      .filter((record) => record.status === "failed")
      .map((record) => record.courseId),
  );
  const allCoursesById = new Map(courses.map((course) => [course.id, course]));
  const maxSemester = realSemester + 1;

  const linesBySection = new Map<CurriculumSection, ScheduleLineGroup[]>();

  for (const line of program.curriculumLines) {
    const lineCourses = line.isSequential
      ? getNextInSequence(line, approvedIds)
      : line.courses.map((course) => {
          const status = getCourseStatus(
            course,
            approvedIds,
            failedIds,
            allCoursesById,
          );
          return { course, ...status };
        });

    const filteredCourses = lineCourses
      .filter(
        (courseWithStatus) => courseWithStatus.course.semester <= maxSemester,
      )
      .filter(
        (courseWithStatus) => courseWithStatus.status !== "blocked-approved",
      )
      .sort(sortCourseEntries);

    if (filteredCourses.length === 0) {
      continue;
    }

    const availableCount = filteredCourses.filter(isActionableCourse).length;
    const blockedCount = filteredCourses.length - availableCount;
    const existingLines = linesBySection.get(line.section) ?? [];

    existingLines.push({
      line,
      courses: filteredCourses,
      availableCount,
      blockedCount,
    });

    linesBySection.set(line.section, existingLines);
  }

  return SECTION_ORDER.flatMap((section) => {
    const lines = linesBySection.get(section) ?? [];
    if (lines.length === 0) {
      return [];
    }

    const availableCount = lines.reduce(
      (sum, line) => sum + line.availableCount,
      0,
    );
    const blockedCount = lines.reduce(
      (sum, line) => sum + line.blockedCount,
      0,
    );

    return [{ section, lines, availableCount, blockedCount }];
  });
}

export function formatSlots(slots: CourseGroup["slots"]): string {
  return slots
    .map((slot) => `${DAY_LABEL[slot.day]} ${slot.startHour}–${slot.endHour}h`)
    .join(", ");
}

export function buildConflictingGroupIds(
  conflicts: ReturnType<typeof detectConflicts>,
): Set<string> {
  const ids = new Set<string>();
  for (const conflict of conflicts) {
    ids.add(conflict.groupA.id);
    ids.add(conflict.groupB.id);
  }
  return ids;
}

export function getCourseStatusBadge(status: CourseStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case "pending-retry":
      return { label: "Pendiente", className: "badge-error" };
    case "available":
      return { label: "Disponible", className: "badge-success badge-soft" };
    case "blocked-prereq":
      return { label: "Bloqueada", className: "badge-warning badge-soft" };
    case "blocked-sequence":
      return { label: "Secuencia", className: "badge-ghost" };
    case "blocked-approved":
      return { label: "Aprobada", className: "badge-neutral badge-soft" };
  }
}
