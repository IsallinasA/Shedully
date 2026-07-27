import { describe, expect, it } from "vitest";

import type { CourseGroup } from "~/domain/types";
import { validateLiquidation } from "./enrollment-liquidator";

const groups: CourseGroup[] = [
  {
    id: "G-A",
    courseId: "C-A",
    programId: "cs-ai",
    period: "2026-1",
    slots: [{ day: "MON", startHour: 8, endHour: 10 }],
    capacity: 30,
    enrolled: 20,
  },
  {
    id: "G-B",
    courseId: "C-B",
    programId: "cs-ai",
    period: "2026-1",
    slots: [{ day: "MON", startHour: 9, endHour: 11 }],
    capacity: 30,
    enrolled: 20,
  },
  {
    id: "G-C",
    courseId: "C-C",
    programId: "cs-ai",
    period: "2026-1",
    slots: [{ day: "TUE", startHour: 8, endHour: 10 }],
    capacity: 1,
    enrolled: 1,
  },
];

describe("validateLiquidation", () => {
  it("rejects liquidation when one selected group does not exist", () => {
    const result = validateLiquidation(
      { "C-A": "G-A", "C-X": "G-UNKNOWN" },
      groups,
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Grupo no encontrado");
    }
  });

  it("rejects liquidation when selected groups have a schedule conflict", () => {
    const result = validateLiquidation({ "C-A": "G-A", "C-B": "G-B" }, groups);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("conflictos");
    }
  });

  it("rejects liquidation when selected groups have no available seats", () => {
    const result = validateLiquidation({ "C-C": "G-C" }, groups);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("sin cupos");
    }
  });
});
