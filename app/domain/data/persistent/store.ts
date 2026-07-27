import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import type {
  CareerAdmin,
  CourseGroup,
  EnrollmentRecord,
  Program,
  Student,
} from "~/domain/types";

export interface PersistentDataSnapshot {
  students: Student[];
  careerAdmins: CareerAdmin[];
  programs: Program[];
  groups: CourseGroup[];
  enrollments: EnrollmentRecord[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isSnapshot(value: unknown): value is PersistentDataSnapshot {
  if (!isObject(value)) return false;
  const { students, careerAdmins, programs, groups, enrollments } = value;
  return (
    Array.isArray(students) &&
    Array.isArray(careerAdmins) &&
    Array.isArray(programs) &&
    Array.isArray(groups) &&
    Array.isArray(enrollments)
  );
}

async function ensureStoreDir(filePath: string): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
}

export async function writePersistentData(
  filePath: string,
  data: PersistentDataSnapshot,
): Promise<void> {
  await ensureStoreDir(filePath);
  await writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
}

export async function readPersistentData(
  filePath: string,
  seed: PersistentDataSnapshot,
): Promise<PersistentDataSnapshot> {
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (!isSnapshot(parsed)) {
      throw new Error("Invalid persisted snapshot shape");
    }
    return parsed;
  } catch (error) {
    const isMissing =
      error instanceof Error &&
      "code" in error &&
      (error as NodeJS.ErrnoException).code === "ENOENT";
    if (!isMissing) {
      throw error;
    }
    await writePersistentData(filePath, seed);
    return seed;
  }
}
