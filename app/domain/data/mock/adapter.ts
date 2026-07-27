import type { DataAdapter } from "../adapter";
import { mockCourseGroups } from "./groups";
import { mockPrograms } from "./programs";
import { mockStudents } from "./students";
import { mockCareerAdmins } from "./admins";

const studentsById = new Map(mockStudents.map((s) => [s.id, s]));
const programsById = new Map(mockPrograms.map((p) => [p.id, p]));
const adminsByKey = new Map(
  mockCareerAdmins.map((admin) => [`${admin.id}:${admin.programId}`, admin]),
);

export const mockDataAdapter: DataAdapter = {
  async getStudent(studentId) {
    return studentsById.get(studentId) ?? null;
  },
  async listStudentsByProgram(programId) {
    return mockStudents.filter((student) => student.programId === programId);
  },
  async getCareerAdmin(adminId, programId) {
    return adminsByKey.get(`${adminId}:${programId}`) ?? null;
  },
  async getLiquidatedEnrollment() {
    return null;
  },
  async liquidateEnrollment() {
    return { ok: false, error: "Mock adapter does not persist liquidation." };
  },
  async listLiquidatedEnrollments() {
    return [];
  },
  async assignFinalGrade() {
    return { ok: false, error: "Mock adapter does not persist grades." };
  },
  async importProgramPensum() {
    return { ok: false, error: "Mock adapter does not persist pensum imports." };
  },
  async getProgram(programId) {
    return programsById.get(programId) ?? null;
  },
  async getPrograms() {
    return mockPrograms;
  },
  async getCourses(programId) {
    const program = programsById.get(programId);
    if (!program) return [];
    return program.curriculumLines.flatMap((line) => line.courses);
  },
  async getCourseGroups(programId) {
    return mockCourseGroups.filter((g) => g.programId === programId);
  },
};
