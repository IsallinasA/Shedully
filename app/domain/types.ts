export interface SessionUser {
  studentId: string;
  programId: string;
  isAdmin: boolean;
  name: string;
}

export type CurriculumSection =
  | "obligatorias"
  | "optativas"
  | "electivas"
  | "externas";

export interface Course {
  id: string;
  name: string;
  credits: number;
  semester: number; // curriculum position (1–9)
  prerequisites: string[]; // courseIds that must be approved first
  lineId: string; // which CurriculumLine this belongs to
  sequenceOrder?: number; // sequential lines only: 1, 2, 3
}

export interface AcademicRecord {
  courseId: string;
  status: "approved" | "failed" | "in-progress";
}

export type CourseStatus =
  | "available"
  | "pending-retry" // failed in a prior semester — highest priority
  | "blocked-prereq" // prerequisites not met
  | "blocked-approved" // already passed
  | "blocked-sequence"; // sequential line: prior level not yet approved

export interface CourseWithStatus {
  course: Course;
  status: CourseStatus;
  blockReason?: string; // e.g. "Requiere: Programación I"
}

export interface DashboardSection {
  section: CurriculumSection;
  courses: CourseWithStatus[]; // sorted: pending-retry → available → blocked-*
}

export interface CurriculumLine {
  id: string;
  title: string;
  description: string;
  section: CurriculumSection;
  isSequential: boolean;
  courses: Course[];
}

export interface Student {
  id: string;
  fullName: string;
  programId: string;
  approvedCredits: number;
  academicHistory: AcademicRecord[];
}

export interface CareerAdmin {
  id: string;
  fullName: string;
  programId: string;
}

export interface EnrollmentSelection {
  courseId: string;
  groupId: string;
  finalGrade?: number;
}

export interface EnrollmentRecord {
  studentId: string;
  programId: string;
  period: string;
  status: "liquidated";
  liquidatedAt: string;
  selections: EnrollmentSelection[];
}

export interface Program {
  id: string;
  name: string;
  creditsBySemester: number[]; // e.g. [18, 17, 17, 18, ...] — one entry per semester
  curriculumLines: CurriculumLine[];
}

export interface HistoryCourseEntry {
  course: Course;
  status: "approved" | "failed";
  finalGrade?: number;
}

export interface HistorySemester {
  semesterNumber: number; // curriculum position (1–9)
  approvedCredits: number; // credits earned this semester
  targetCredits: number; // expected credits for this semester in the curriculum
  failedCourses: number; // count of failed attempts this semester
  courses: HistoryCourseEntry[]; // all entries for this semester
}

export interface HistorySummary {
  approvedCredits: number; // from student.approvedCredits (authoritative)
  totalCredits: number; // sum of program.creditsBySemester entries
  completedSemesters: number; // count of semesters where failedCourses === 0
  totalSemesters: number; // program.creditsBySemester.length
}

export interface HistoryView {
  summary: HistorySummary;
  semesters: HistorySemester[]; // sorted ascending by semesterNumber
}

export type Weekday = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT";

export interface TimeSlot {
  day: Weekday;
  startHour: number; // 7 = 7:00, 9 = 9:00
  endHour: number; // exclusive: 9 means ends at 9:00
  room?: string;
}

export interface CourseGroup {
  id: string;
  courseId: string;
  programId: string;
  period: string; // e.g. "2026-1"
  professor?: string;
  slots: TimeSlot[]; // a course can meet on multiple days
  capacity: number;
  enrolled: number;
}
