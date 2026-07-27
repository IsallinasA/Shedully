import { mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";

import { createPersistentDataAdapter } from "./adapter";

const tempDirs: string[] = [];

afterEach(async () => {
  const { rm } = await import("node:fs/promises");
  await Promise.all(
    tempDirs.map((dir) => rm(dir, { recursive: true, force: true })),
  );
  tempDirs.length = 0;
});

describe("createPersistentDataAdapter", () => {
  it("loads student and admin records from persisted store", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "schedully-adapter-"));
    tempDirs.push(tempDir);
    const filePath = join(tempDir, "store.json");

    await writeFile(
      filePath,
      JSON.stringify({
        students: [
          {
            id: "20201234",
            fullName: "Sofia Ramirez",
            programId: "cs-ai",
            approvedCredits: 0,
            academicHistory: [],
          },
        ],
        careerAdmins: [
          {
            id: "admin-cs-1",
            fullName: "Ana Admin",
            programId: "cs-ai",
          },
        ],
        programs: [],
        groups: [],
        enrollments: [],
      }),
      "utf8",
    );

    const adapter = createPersistentDataAdapter(filePath);
    const student = await adapter.getStudent("20201234");
    const admin = await adapter.getCareerAdmin("admin-cs-1", "cs-ai");

    expect(student?.fullName).toBe("Sofia Ramirez");
    expect(admin?.fullName).toBe("Ana Admin");
  });

  it("liquidates selection and increments enrolled counters", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "schedully-adapter-"));
    tempDirs.push(tempDir);
    const filePath = join(tempDir, "store.json");

    await writeFile(
      filePath,
      JSON.stringify({
        students: [
          {
            id: "20201234",
            fullName: "Sofia Ramirez",
            programId: "cs-ai",
            approvedCredits: 0,
            academicHistory: [],
          },
        ],
        careerAdmins: [],
        programs: [],
        groups: [
          {
            id: "G-A",
            courseId: "C-A",
            programId: "cs-ai",
            period: "2026-1",
            slots: [{ day: "MON", startHour: 8, endHour: 10 }],
            capacity: 30,
            enrolled: 20,
          },
        ],
        enrollments: [],
      }),
      "utf8",
    );

    const adapter = createPersistentDataAdapter(filePath);
    const liquidated = await adapter.liquidateEnrollment({
      studentId: "20201234",
      programId: "cs-ai",
      period: "2026-1",
      selectedGroupIds: { "C-A": "G-A" },
    });

    expect(liquidated.ok).toBe(true);

    const enrollment = await adapter.getLiquidatedEnrollment("20201234", "cs-ai");
    expect(enrollment?.status).toBe("liquidated");
    expect(enrollment?.selections).toEqual([{ courseId: "C-A", groupId: "G-A" }]);

    const groupsAfter = await adapter.getCourseGroups("cs-ai");
    expect(groupsAfter[0]?.enrolled).toBe(21);
  });

  it("assigns a final grade to a liquidated course selection", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "schedully-adapter-"));
    tempDirs.push(tempDir);
    const filePath = join(tempDir, "store.json");

    await writeFile(
      filePath,
      JSON.stringify({
        students: [
          {
            id: "20201234",
            fullName: "Sofia Ramirez",
            programId: "cs-ai",
            approvedCredits: 0,
            academicHistory: [],
          },
        ],
        careerAdmins: [],
        programs: [],
        groups: [
          {
            id: "G-A",
            courseId: "C-A",
            programId: "cs-ai",
            period: "2026-1",
            slots: [{ day: "MON", startHour: 8, endHour: 10 }],
            capacity: 30,
            enrolled: 20,
          },
        ],
        enrollments: [
          {
            studentId: "20201234",
            programId: "cs-ai",
            period: "2026-1",
            status: "liquidated",
            liquidatedAt: "2026-04-19T20:00:00.000Z",
            selections: [{ courseId: "C-A", groupId: "G-A" }],
          },
        ],
      }),
      "utf8",
    );

    const adapter = createPersistentDataAdapter(filePath);
    const result = await adapter.assignFinalGrade({
      studentId: "20201234",
      programId: "cs-ai",
      courseId: "C-A",
      grade: 2.8,
    });

    expect(result.ok).toBe(true);

    const enrollment = await adapter.getLiquidatedEnrollment("20201234", "cs-ai");
    expect(enrollment?.selections).toEqual([
      { courseId: "C-A", groupId: "G-A", finalGrade: 2.8 },
    ]);
  });

  it("reflects graded liquidated courses in student academic history for repeatability", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "schedully-adapter-"));
    tempDirs.push(tempDir);
    const filePath = join(tempDir, "store.json");

    await writeFile(
      filePath,
      JSON.stringify({
        students: [
          {
            id: "20201234",
            fullName: "Sofia Ramirez",
            programId: "cs-ai",
            approvedCredits: 0,
            academicHistory: [],
          },
        ],
        careerAdmins: [],
        programs: [],
        groups: [],
        enrollments: [
          {
            studentId: "20201234",
            programId: "cs-ai",
            period: "2026-1",
            status: "liquidated",
            liquidatedAt: "2026-04-19T20:00:00.000Z",
            selections: [
              { courseId: "C-A", groupId: "G-A", finalGrade: 2.5 },
              { courseId: "C-B", groupId: "G-B", finalGrade: 3.6 },
            ],
          },
        ],
      }),
      "utf8",
    );

    const adapter = createPersistentDataAdapter(filePath);
    const student = await adapter.getStudent("20201234");

    expect(student?.academicHistory).toEqual([
      { courseId: "C-A", status: "failed" },
      { courseId: "C-B", status: "approved" },
    ]);
  });

  it("lists students scoped to one career program", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "schedully-adapter-"));
    tempDirs.push(tempDir);
    const filePath = join(tempDir, "store.json");

    await writeFile(
      filePath,
      JSON.stringify({
        students: [
          {
            id: "S-1",
            fullName: "Alice",
            programId: "cs-ai",
            approvedCredits: 10,
            academicHistory: [],
          },
          {
            id: "S-2",
            fullName: "Bob",
            programId: "matematicas",
            approvedCredits: 12,
            academicHistory: [],
          },
        ],
        careerAdmins: [],
        programs: [],
        groups: [],
        enrollments: [],
      }),
      "utf8",
    );

    const adapter = createPersistentDataAdapter(filePath);
    const csAiStudents = await adapter.listStudentsByProgram("cs-ai");

    expect(csAiStudents.map((student) => student.id)).toEqual(["S-1"]);
  });

  it("imports pensum and replaces program courses", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "schedully-adapter-"));
    tempDirs.push(tempDir);
    const filePath = join(tempDir, "store.json");

    await writeFile(
      filePath,
      JSON.stringify({
        students: [],
        careerAdmins: [],
        programs: [
          {
            id: "cs-ai",
            name: "Old Program",
            creditsBySemester: [18],
            curriculumLines: [],
          },
        ],
        groups: [],
        enrollments: [],
      }),
      "utf8",
    );

    const adapter = createPersistentDataAdapter(filePath);
    const result = await adapter.importProgramPensum({
      id: "cs-ai",
      name: "New Program",
      creditsBySemester: [20],
      curriculumLines: [
        {
          id: "line-a",
          title: "Obligatorias",
          description: "Base",
          section: "obligatorias",
          isSequential: false,
          courses: [
            {
              id: "C-100",
              name: "Nuevo Curso",
              credits: 4,
              semester: 1,
              prerequisites: [],
              lineId: "line-a",
            },
          ],
        },
      ],
    });

    expect(result.ok).toBe(true);
    const imported = await adapter.getProgram("cs-ai");
    expect(imported?.name).toBe("New Program");
    expect(imported?.curriculumLines[0]?.courses[0]?.id).toBe("C-100");
  });
});
