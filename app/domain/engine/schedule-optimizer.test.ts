// app/domain/engine/schedule-optimizer.test.ts
import { describe, expect, it } from "vitest";
import type { CourseGroup, CourseWithStatus, Weekday } from "~/domain/types";
import { detectConflicts, suggestSchedule } from "./schedule-optimizer";

function makeGroup(
  id: string,
  courseId: string,
  slots: Array<{ day: Weekday; start: number; end: number }>,
): CourseGroup {
  return {
    id,
    courseId,
    programId: "TEST",
    period: "2026-1",
    capacity: 30,
    enrolled: 0,
    slots: slots.map(({ day, start, end }) => ({
      day,
      startHour: start,
      endHour: end,
    })),
  };
}

function makeCourse(
  id: string,
  semester: number,
  status: CourseWithStatus["status"] = "available",
): CourseWithStatus {
  return {
    course: {
      id,
      name: id,
      credits: 3,
      semester,
      prerequisites: [],
      lineId: "LINE-TEST",
    },
    status,
  };
}

describe("detectConflicts", () => {
  it("returns [] for empty input", () => {
    expect(detectConflicts([])).toEqual([]);
  });

  it("returns [] when a single group has no partner to conflict with", () => {
    const a = makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]);
    expect(detectConflicts([a])).toEqual([]);
  });

  it("returns [] for adjacent hours on the same day (not a conflict)", () => {
    const a = makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]);
    const b = makeGroup("G2", "C2", [{ day: "MON", start: 9, end: 11 }]);
    expect(detectConflicts([a, b])).toEqual([]);
  });

  it("returns [] when courses meet on different days", () => {
    const a = makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]);
    const b = makeGroup("G2", "C2", [{ day: "TUE", start: 7, end: 9 }]);
    expect(detectConflicts([a, b])).toEqual([]);
  });

  it("returns one conflict with correct fields for a simple overlap", () => {
    const a = makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 10 }]);
    const b = makeGroup("G2", "C2", [{ day: "MON", start: 9, end: 11 }]);
    const result = detectConflicts([a, b]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      groupA: expect.objectContaining({ id: "G1" }),
      groupB: expect.objectContaining({ id: "G2" }),
      day: "MON",
      startHour: 9,
      endHour: 10,
    });
  });

  it("returns two conflicts for a three-group chain (A∩B and B∩C)", () => {
    const a = makeGroup("G1", "C1", [{ day: "TUE", start: 7, end: 11 }]);
    const b = makeGroup("G2", "C2", [{ day: "TUE", start: 9, end: 13 }]);
    const c = makeGroup("G3", "C3", [{ day: "TUE", start: 11, end: 15 }]);
    const result = detectConflicts([a, b, c]);
    expect(result).toHaveLength(2);
    expect(result).toContainEqual(
      expect.objectContaining({
        groupA: expect.objectContaining({ id: "G1" }),
        groupB: expect.objectContaining({ id: "G2" }),
      }),
    );
    expect(result).toContainEqual(
      expect.objectContaining({
        groupA: expect.objectContaining({ id: "G2" }),
        groupB: expect.objectContaining({ id: "G3" }),
      }),
    );
  });
});

describe("suggestSchedule", () => {
  it("returns [] for empty course input", () => {
    expect(suggestSchedule([], [])).toEqual([]);
  });

  it("assigns one group per course when no conflicts exist", () => {
    // C1 only has G1 (MON 7-9). C2 has G2a (MON 7-9, conflicts with G1) and
    // G2b (TUE 9-11, safe). The optimizer must pick G2b for C2.
    const courses = [makeCourse("C1", 1), makeCourse("C2", 2)];
    const groups = [
      makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]),
      makeGroup("G2a", "C2", [{ day: "MON", start: 7, end: 9 }]),
      makeGroup("G2b", "C2", [{ day: "TUE", start: 9, end: 11 }]),
    ];
    const result = suggestSchedule(courses, groups);
    expect(result).toHaveLength(2);
    expect(detectConflicts(result)).toHaveLength(0);
    expect(result.map((g) => g.courseId).sort()).toEqual(["C1", "C2"]);
    expect(result.find((g) => g.courseId === "C2")).toMatchObject({ id: "G2b" });
  });

  it("drops the lowest-priority course when a full conflict-free assignment is impossible", () => {
    // C1 (semester 1, higher priority) and C2 (semester 2, lower priority) both
    // only have groups at MON 7–9 — they cannot coexist.
    const courses = [makeCourse("C1", 1), makeCourse("C2", 2)];
    const groups = [
      makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]),
      makeGroup("G2", "C2", [{ day: "MON", start: 7, end: 9 }]),
    ];
    const result = suggestSchedule(courses, groups);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ courseId: "C1" });
  });

  it("skips a course that has no groups and assigns the rest", () => {
    const courses = [makeCourse("C1", 1), makeCourse("C2", 2)];
    const groups = [
      makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]),
      // no groups for C2
    ];
    const result = suggestSchedule(courses, groups);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ courseId: "C1" });
  });

  it("prioritises pending-retry courses over available ones when dropping", () => {
    // C1 is pending-retry (priority 0), C2 is available (priority 1).
    // Both conflict — C2 must be dropped.
    const courses = [
      makeCourse("C1", 1, "pending-retry"),
      makeCourse("C2", 1, "available"),
    ];
    const groups = [
      makeGroup("G1", "C1", [{ day: "WED", start: 9, end: 11 }]),
      makeGroup("G2", "C2", [{ day: "WED", start: 9, end: 11 }]),
    ];
    const result = suggestSchedule(courses, groups);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ courseId: "C1" });
  });

  it("respects alreadyAssigned groups and avoids conflicts with them", () => {
    // C1 is already pinned at MON 7–9. C2 must not be assigned to a conflicting slot.
    const pinned = makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]);
    const courses = [makeCourse("C2", 1)];
    const groups = [
      makeGroup("G2a", "C2", [{ day: "MON", start: 7, end: 9 }]), // conflicts with pinned
      makeGroup("G2b", "C2", [{ day: "MON", start: 9, end: 11 }]), // safe
    ];
    const result = suggestSchedule(courses, groups, [pinned]);
    // result includes pinned + newly assigned G2b
    expect(result).toHaveLength(2);
    expect(result).toContainEqual(expect.objectContaining({ id: "G1" }));
    expect(result).toContainEqual(expect.objectContaining({ id: "G2b" }));
    expect(detectConflicts(result)).toHaveLength(0);
  });

  it("returns alreadyAssigned unchanged when course input is empty", () => {
    const pinned = makeGroup("G1", "C1", [{ day: "MON", start: 7, end: 9 }]);
    const result = suggestSchedule([], [], [pinned]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: "G1" });
  });
});
