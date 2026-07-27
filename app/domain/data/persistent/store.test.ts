import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";

import type { PersistentDataSnapshot } from "./store";
import { readPersistentData, writePersistentData } from "./store";

const baseSnapshot: PersistentDataSnapshot = {
  students: [],
  careerAdmins: [],
  programs: [],
  groups: [],
  enrollments: [],
};

const tempDirs: string[] = [];

afterEach(async () => {
  const { rm } = await import("node:fs/promises");
  await Promise.all(
    tempDirs.map((dir) => rm(dir, { recursive: true, force: true })),
  );
  tempDirs.length = 0;
});

describe("readPersistentData", () => {
  it("creates the store file with seed data when it does not exist", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "schedully-store-"));
    tempDirs.push(tempDir);
    const filePath = join(tempDir, "store.json");

    const snapshot = await readPersistentData(filePath, baseSnapshot);
    const raw = await readFile(filePath, "utf8");

    expect(snapshot).toEqual(baseSnapshot);
    expect(JSON.parse(raw)).toEqual(baseSnapshot);
  });

  it("reads existing persisted data instead of replacing it with seed", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "schedully-store-"));
    tempDirs.push(tempDir);
    const filePath = join(tempDir, "store.json");
    const persisted: PersistentDataSnapshot = {
      students: [
        {
          id: "S1",
          fullName: "Persisted Student",
          programId: "cs-ai",
          approvedCredits: 0,
          academicHistory: [],
        },
      ],
      careerAdmins: [],
      programs: [],
      groups: [],
      enrollments: [],
    };

    await writeFile(filePath, JSON.stringify(persisted), "utf8");

    const snapshot = await readPersistentData(filePath, baseSnapshot);
    expect(snapshot).toEqual(persisted);
  });
});

describe("writePersistentData", () => {
  it("persists updates that can be read back", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "schedully-store-"));
    tempDirs.push(tempDir);
    const filePath = join(tempDir, "store.json");
    const updated: PersistentDataSnapshot = {
      ...baseSnapshot,
      careerAdmins: [
        { id: "A1", fullName: "Admin One", programId: "matematicas" },
      ],
    };

    await writePersistentData(filePath, updated);
    const snapshot = await readPersistentData(filePath, baseSnapshot);

    expect(snapshot).toEqual(updated);
  });
});
