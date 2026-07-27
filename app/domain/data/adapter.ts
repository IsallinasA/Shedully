import type {
  CareerAdmin,
  Course,
  CourseGroup,
  EnrollmentRecord,
  Program,
  Student,
} from "../types";

export interface LiquidateEnrollmentInput {
  studentId: string;
  programId: string;
  period: string;
  selectedGroupIds: Record<string, string>;
}

export type LiquidateEnrollmentResult =
  | { ok: true }
  | { ok: false; error: string };

export interface AssignFinalGradeInput {
  studentId: string;
  programId: string;
  courseId: string;
  grade: number;
}

export type AssignFinalGradeResult = { ok: true } | { ok: false; error: string };
export type ImportPensumResult = { ok: true } | { ok: false; error: string };

export interface DataAdapter {
  getStudent(studentId: string): Promise<Student | null>;
  listStudentsByProgram(programId: string): Promise<Student[]>;
  getCareerAdmin(
    adminId: string,
    programId: string,
  ): Promise<CareerAdmin | null>;
  getLiquidatedEnrollment(
    studentId: string,
    programId: string,
  ): Promise<EnrollmentRecord | null>;
  liquidateEnrollment(
    input: LiquidateEnrollmentInput,
  ): Promise<LiquidateEnrollmentResult>;
  listLiquidatedEnrollments(programId: string): Promise<EnrollmentRecord[]>;
  assignFinalGrade(input: AssignFinalGradeInput): Promise<AssignFinalGradeResult>;
  importProgramPensum(program: Program): Promise<ImportPensumResult>;
  getProgram(programId: string): Promise<Program | null>;
  getPrograms(): Promise<Program[]>;
  getCourses(programId: string): Promise<Course[]>;
  getCourseGroups(programId: string): Promise<CourseGroup[]>;
}
