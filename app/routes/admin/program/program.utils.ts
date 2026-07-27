import type { Program } from "~/domain/types";

export type PensumEditablePayload = {
  program: {
    id: string;
    name: string;
    creditsBySemester: number[];
  };
  curriculumLines: Array<{
    id: string;
    title: string;
    description: string;
    section: string;
    isSequential: boolean;
    courses: Array<{
      id: string;
      name: string;
      credits: number;
      semester: number;
      prerequisites: string[];
      sequenceOrder?: number;
    }>;
  }>;
};

export const SECTION_OPTIONS = [
  { value: "obligatorias", label: "Obligatorias" },
  { value: "optativas", label: "Optativas" },
  { value: "electivas", label: "Electivas" },
  { value: "externas", label: "Externas" },
] as const;

function buildEmptyPayload(programId: string): PensumEditablePayload {
  return {
    program: {
      id: programId,
      name: programId.toUpperCase(),
      creditsBySemester: [15],
    },
    curriculumLines: [],
  };
}

export function buildPensumEditablePayload(
  program: Program,
): PensumEditablePayload {
  return {
    program: {
      id: program.id,
      name: program.name,
      creditsBySemester: program.creditsBySemester,
    },
    curriculumLines: program.curriculumLines.map((line) => ({
      id: line.id,
      title: line.title,
      description: line.description,
      section: line.section,
      isSequential: line.isSequential,
      courses: line.courses.map((course) => ({
        id: course.id,
        name: course.name,
        credits: course.credits,
        semester: course.semester,
        prerequisites: course.prerequisites,
        sequenceOrder: course.sequenceOrder,
      })),
    })),
  };
}

export function parsePensumForUi(
  pensumJson: string,
  programId: string,
): PensumEditablePayload {
  if (!pensumJson) return buildEmptyPayload(programId);
  try {
    const parsed = JSON.parse(pensumJson) as PensumEditablePayload;
    if (!parsed?.program?.id || !Array.isArray(parsed.curriculumLines)) {
      return buildEmptyPayload(programId);
    }
    return parsed;
  } catch {
    return buildEmptyPayload(programId);
  }
}

export function parseCommaList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
