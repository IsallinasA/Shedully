import { describe, expect, it } from "vitest";

import type { CourseGroup } from "~/domain/types";
import { canSelectGroup } from "./schedule.utils";

const groups: CourseGroup[] = [
  {
    id: "G-A1",
    courseId: "C-A",
    programId: "cs-ai",
    period: "2026-1",
    slots: [{ day: "MON", startHour: 8, endHour: 10 }],
    capacity: 30,
    enrolled: 20,
  },
  {
    id: "G-B1",
    courseId: "C-B",
    programId: "cs-ai",
    period: "2026-1",
    slots: [{ day: "MON", startHour: 9, endHour: 11 }],
    capacity: 30,
    enrolled: 15,
  },
  {
    id: "G-C1",
    courseId: "C-C",
    programId: "cs-ai",
    period: "2026-1",
    slots: [{ day: "TUE", startHour: 8, endHour: 10 }],
    capacity: 1,
    enrolled: 1,
  },
];

describe("canSelectGroup", () => {
  it("rejects selecting a full group", () => {
    const result = canSelectGroup("C-C", "G-C1", {}, groups);
    expect(result).toEqual({ ok: false, reason: "full" });
  });

  it("rejects selecting a group that conflicts with already selected groups", () => {
    const result = canSelectGroup("C-B", "G-B1", { "C-A": "G-A1" }, groups);
    expect(result).toEqual({ ok: false, reason: "conflict" });
  });

  it("allows replacing the group of the same course when there is no conflict with others", () => {
    const result = canSelectGroup("C-A", "G-A1", { "C-A": "G-A1" }, groups);
    expect(result).toEqual({ ok: true });
  });
});
