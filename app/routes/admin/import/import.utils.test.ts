import { describe, expect, it } from "vitest";

import { parsePensumImportJson } from "./import.utils";

describe("parsePensumImportJson", () => {
  it("parses a valid pensum payload and normalizes course lineId", () => {
    const json = JSON.stringify({
      program: {
        id: "cs-ai",
        name: "CS AI",
        creditsBySemester: [18, 18],
      },
      curriculumLines: [
        {
          id: "obligatorias",
          title: "Obligatorias",
          description: "Troncal",
          section: "obligatorias",
          isSequential: false,
          courses: [
            {
              id: "C-1",
              name: "Intro",
              credits: 3,
              semester: 1,
              prerequisites: [],
            },
            {
              id: "C-2",
              name: "Avanzada",
              credits: 3,
              semester: 2,
              prerequisites: ["C-1"],
            },
          ],
        },
      ],
    });

    const result = parsePensumImportJson(json, "cs-ai");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.program.curriculumLines[0].courses[0].lineId).toBe(
        "obligatorias",
      );
    }
  });

  it("rejects a pensum when a prerequisite points to an unknown course", () => {
    const json = JSON.stringify({
      program: {
        id: "cs-ai",
        name: "CS AI",
        creditsBySemester: [18],
      },
      curriculumLines: [
        {
          id: "obligatorias",
          title: "Obligatorias",
          description: "Troncal",
          section: "obligatorias",
          isSequential: false,
          courses: [
            {
              id: "C-1",
              name: "Intro",
              credits: 3,
              semester: 1,
              prerequisites: ["MISSING"],
            },
          ],
        },
      ],
    });

    const result = parsePensumImportJson(json, "cs-ai");
    expect(result).toEqual({
      ok: false,
      error: "Prerequisito desconocido: MISSING en curso C-1.",
    });
  });
});
