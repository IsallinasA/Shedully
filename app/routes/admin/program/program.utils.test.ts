import { describe, expect, it } from "vitest";

import type { Program } from "~/domain/types";
import { buildPensumEditablePayload } from "./program.utils";

const sampleProgram: Program = {
  id: "cs-ai",
  name: "CS AI",
  creditsBySemester: [18],
  curriculumLines: [
    {
      id: "line-1",
      title: "Obligatorias",
      description: "Base",
      section: "obligatorias",
      isSequential: false,
      courses: [
        {
          id: "C-1",
          name: "Intro",
          credits: 3,
          semester: 1,
          prerequisites: [],
          lineId: "line-1",
        },
      ],
    },
  ],
};

describe("buildPensumEditablePayload", () => {
  it("builds editable payload without redundant course lineId fields", () => {
    const payload = buildPensumEditablePayload(sampleProgram);

    expect(payload.program.id).toBe("cs-ai");
    expect(payload.curriculumLines[0].id).toBe("line-1");
    expect(payload.curriculumLines[0].courses[0]).toEqual({
      id: "C-1",
      name: "Intro",
      credits: 3,
      semester: 1,
      prerequisites: [],
    });
  });
});
