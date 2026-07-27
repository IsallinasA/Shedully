import { detectConflicts } from "./schedule-optimizer";
import type { CourseGroup } from "~/domain/types";

type LiquidationValidationResult =
  | { ok: true; selectedGroups: CourseGroup[] }
  | { ok: false; error: string };

export function validateLiquidation(
  selectedGroupIds: Record<string, string>,
  allGroups: CourseGroup[],
): LiquidationValidationResult {
  const entries = Object.entries(selectedGroupIds);
  if (entries.length === 0) {
    return {
      ok: false,
      error: "No hay cursos seleccionados para liquidar.",
    };
  }

  const selectedGroups: CourseGroup[] = [];
  for (const [courseId, groupId] of entries) {
    const group = allGroups.find(
      (candidate) => candidate.courseId === courseId && candidate.id === groupId,
    );
    if (!group) {
      return {
        ok: false,
        error: `Grupo no encontrado para ${courseId}.`,
      };
    }
    if (group.enrolled >= group.capacity) {
      return {
        ok: false,
        error: `El grupo ${group.id} esta sin cupos.`,
      };
    }
    selectedGroups.push(group);
  }

  const conflicts = detectConflicts(selectedGroups);
  if (conflicts.length > 0) {
    return {
      ok: false,
      error: "No se puede liquidar: el horario tiene conflictos.",
    };
  }

  return { ok: true, selectedGroups };
}
