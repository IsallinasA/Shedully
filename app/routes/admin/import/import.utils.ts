import type { CurriculumSection, Program } from "~/domain/types";

import type { PensumEditablePayload } from "../program/program.utils";

type PensumImportResult =
  | { ok: true; program: Program }
  | { ok: false; error: string };

const VALID_SECTIONS: CurriculumSection[] = [
  "obligatorias",
  "optativas",
  "electivas",
  "externas",
];

function isValidSection(value: string): value is CurriculumSection {
  return VALID_SECTIONS.includes(value as CurriculumSection);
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

export function parsePensumImportJson(
  input: string,
  expectedProgramId: string,
): PensumImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch {
    return { ok: false, error: "El archivo no contiene JSON válido." };
  }

  if (typeof parsed !== "object" || parsed === null) {
    return { ok: false, error: "Formato de pensum inválido." };
  }

  const source = parsed as Record<string, unknown>;
  const programRaw = source.program as Record<string, unknown> | undefined;
  const linesRaw = source.curriculumLines;
  if (!programRaw || !Array.isArray(linesRaw)) {
    return { ok: false, error: "Faltan campos obligatorios del pensum." };
  }

  const programId = String(programRaw.id ?? "");
  const programName = String(programRaw.name ?? "");
  const creditsBySemester = Array.isArray(programRaw.creditsBySemester)
    ? programRaw.creditsBySemester.map((value) => Number(value))
    : [];

  if (!programId || !programName || creditsBySemester.length === 0) {
    return { ok: false, error: "Datos base del programa incompletos." };
  }
  if (programId !== expectedProgramId) {
    return {
      ok: false,
      error: `El archivo corresponde al programa ${programId} y no a ${expectedProgramId}.`,
    };
  }
  if (creditsBySemester.some((value) => Number.isNaN(value) || value <= 0)) {
    return {
      ok: false,
      error: "creditsBySemester debe contener números positivos.",
    };
  }

  const curriculumLines = linesRaw.map((lineRaw) => {
    const line = lineRaw as Record<string, unknown>;
    const lineId = String(line.id ?? "");
    const section = String(line.section ?? "");
    const coursesRaw = Array.isArray(line.courses) ? line.courses : [];
    return {
      id: lineId,
      title: String(line.title ?? ""),
      description: String(line.description ?? ""),
      section,
      isSequential: Boolean(line.isSequential),
      courses: coursesRaw.map((courseRaw) => {
        const course = courseRaw as Record<string, unknown>;
        return {
          id: String(course.id ?? ""),
          name: String(course.name ?? ""),
          credits: Number(course.credits ?? 0),
          semester: Number(course.semester ?? 0),
          prerequisites: Array.isArray(course.prerequisites)
            ? course.prerequisites.map((item) => String(item))
            : [],
          lineId,
          sequenceOrder:
            course.sequenceOrder === undefined
              ? undefined
              : Number(course.sequenceOrder),
        };
      }),
    };
  });

  if (
    curriculumLines.some(
      (line) =>
        !line.id ||
        !line.title ||
        !line.description ||
        !isValidSection(line.section),
    )
  ) {
    return {
      ok: false,
      error: "Alguna línea curricular está incompleta o inválida.",
    };
  }

  const allCourseIds = new Set(
    curriculumLines.flatMap((line) => line.courses.map((course) => course.id)),
  );
  for (const line of curriculumLines) {
    for (const course of line.courses) {
      if (
        !course.id ||
        !course.name ||
        course.credits <= 0 ||
        course.semester <= 0
      ) {
        return {
          ok: false,
          error: `Curso inválido en línea ${line.id}.`,
        };
      }
      for (const prereq of course.prerequisites) {
        if (!allCourseIds.has(prereq)) {
          return {
            ok: false,
            error: `Prerequisito desconocido: ${prereq} en curso ${course.id}.`,
          };
        }
      }
    }
  }

  return {
    ok: true,
    program: {
      id: programId,
      name: programName,
      creditsBySemester,
      curriculumLines: curriculumLines.map((line) => ({
        ...line,
        section: line.section as CurriculumSection,
      })),
    },
  };
}
