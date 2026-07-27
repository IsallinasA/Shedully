import { homedir } from "node:os";
import { join } from "node:path";

import type { DataAdapter } from "../adapter";
import { validateLiquidation } from "~/domain/engine/enrollment-liquidator";
import { buildDefaultPersistentSeed } from "./seed";
import { readPersistentData, writePersistentData } from "./store";
import type { PersistentDataSnapshot } from "./store";
import type { Student } from "~/domain/types";

export const DEFAULT_PERSISTENT_DATA_PATH =
  process.env.SCHEDULLY_DATA_PATH ??
  join(homedir(), ".schedully", "demo-data.json");

const storeLocks = new Map<string, Promise<unknown>>();

function withStoreLock<T>(path: string, fn: () => Promise<T>): Promise<T> {
  const prev = storeLocks.get(path) ?? Promise.resolve();
  const task = prev.then(fn, fn) as Promise<T>;
  storeLocks.set(path, task.then(() => undefined, () => undefined));
  return task;
}

export function createPersistentDataAdapter(
  storePath = DEFAULT_PERSISTENT_DATA_PATH,
): DataAdapter {
  async function loadSnapshot() {
    return readPersistentData(storePath, buildDefaultPersistentSeed());
  }

  function withEnrollmentGrades(
    student: Student,
    snapshot: PersistentDataSnapshot,
  ): Student {
    const gradedRecords = snapshot.enrollments
      .filter((entry) => entry.studentId === student.id)
      .flatMap((entry) =>
        entry.selections
          .filter((selection) => selection.finalGrade !== undefined)
          .map((selection) => ({
            courseId: selection.courseId,
            status:
              (selection.finalGrade ?? 0) >= 3
                ? ("approved" as const)
                : ("failed" as const),
          })),
      );

    return {
      ...student,
      academicHistory: [...student.academicHistory, ...gradedRecords],
    };
  }

  return {
    async getStudent(studentId) {
      const snapshot = await loadSnapshot();
      const baseStudent =
        snapshot.students.find((student) => student.id === studentId) ?? null;
      if (!baseStudent) return null;
      return withEnrollmentGrades(baseStudent, snapshot);
    },
    async listStudentsByProgram(programId) {
      const snapshot = await loadSnapshot();
      return snapshot.students
        .filter((student) => student.programId === programId)
        .map((student) => withEnrollmentGrades(student, snapshot));
    },
    async getCareerAdmin(adminId, programId) {
      const snapshot = await loadSnapshot();
      return (
        snapshot.careerAdmins.find(
          (admin) => admin.id === adminId && admin.programId === programId,
        ) ?? null
      );
    },
    async getLiquidatedEnrollment(studentId, programId) {
      const snapshot = await loadSnapshot();
      return (
        snapshot.enrollments.find(
          (entry) =>
            entry.studentId === studentId &&
            entry.programId === programId &&
            entry.status === "liquidated",
        ) ?? null
      );
    },
    async liquidateEnrollment(input) {
      return withStoreLock(storePath, async () => {
        const snapshot = await loadSnapshot();
        const alreadyLiquidated = snapshot.enrollments.some(
          (entry) =>
            entry.studentId === input.studentId &&
            entry.programId === input.programId &&
            entry.status === "liquidated",
        );
        if (alreadyLiquidated) {
          return {
            ok: false,
            error: "La inscripcion ya fue liquidada para este estudiante.",
          };
        }

        const validation = validateLiquidation(input.selectedGroupIds, snapshot.groups);
        if (!validation.ok) return validation;

        const selectedGroupIds = new Set(validation.selectedGroups.map((g) => g.id));
        snapshot.groups = snapshot.groups.map((group) =>
          selectedGroupIds.has(group.id)
            ? { ...group, enrolled: group.enrolled + 1 }
            : group,
        );
        snapshot.enrollments.push({
          studentId: input.studentId,
          programId: input.programId,
          period: input.period,
          status: "liquidated",
          liquidatedAt: new Date().toISOString(),
          selections: Object.entries(input.selectedGroupIds).map(
            ([courseId, groupId]) => ({ courseId, groupId }),
          ),
        });

        await writePersistentData(storePath, snapshot);
        return { ok: true };
      });
    },
    async listLiquidatedEnrollments(programId) {
      const snapshot = await loadSnapshot();
      return snapshot.enrollments.filter(
        (entry) => entry.programId === programId && entry.status === "liquidated",
      );
    },
    async assignFinalGrade(input) {
      return withStoreLock(storePath, async () => {
        if (Number.isNaN(input.grade) || input.grade < 0 || input.grade > 5) {
          return {
            ok: false,
            error: "La nota final debe estar entre 0.0 y 5.0.",
          };
        }

        const snapshot = await loadSnapshot();
        const enrollment = snapshot.enrollments.find(
          (entry) =>
            entry.studentId === input.studentId &&
            entry.programId === input.programId &&
            entry.status === "liquidated",
        );
        if (!enrollment) {
          return { ok: false, error: "No existe una liquidacion activa." };
        }

        const selectionIndex = enrollment.selections.findIndex(
          (selection) => selection.courseId === input.courseId,
        );
        if (selectionIndex === -1) {
          return {
            ok: false,
            error: "El curso no pertenece a la liquidacion del estudiante.",
          };
        }

        enrollment.selections[selectionIndex] = {
          ...enrollment.selections[selectionIndex],
          finalGrade: Number(input.grade.toFixed(1)),
        };

        await writePersistentData(storePath, snapshot);
        return { ok: true };
      });
    },
    async importProgramPensum(program) {
      return withStoreLock(storePath, async () => {
        const snapshot = await loadSnapshot();
        const currentIndex = snapshot.programs.findIndex(
          (entry) => entry.id === program.id,
        );
        if (currentIndex >= 0) {
          snapshot.programs[currentIndex] = program;
        } else {
          snapshot.programs.push(program);
        }
        await writePersistentData(storePath, snapshot);
        return { ok: true };
      });
    },
    async getProgram(programId) {
      const snapshot = await loadSnapshot();
      return snapshot.programs.find((program) => program.id === programId) ?? null;
    },
    async getPrograms() {
      const snapshot = await loadSnapshot();
      return snapshot.programs;
    },
    async getCourses(programId) {
      const snapshot = await loadSnapshot();
      const program = snapshot.programs.find((entry) => entry.id === programId);
      if (!program) return [];
      return program.curriculumLines.flatMap((line) => line.courses);
    },
    async getCourseGroups(programId) {
      const snapshot = await loadSnapshot();
      return snapshot.groups.filter((group) => group.programId === programId);
    },
  };
}

export const persistentDataAdapter = createPersistentDataAdapter();
