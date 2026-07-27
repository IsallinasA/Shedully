import type { CourseGroup } from "~/domain/types";

/**
 * Two groups per course for CS-AI courses reachable by mock students.
 *
 * Sofia (student 20201234) has completed semester 1 → her available courses
 * are semester 2: PCIA2001–PCIA2005.
 *
 * Carlos (student 20205678) has completed semesters 1-4 + failed PCIA5001 →
 * his available/pending-retry courses are PCIA5001–PCIA5004.
 *
 * Intentional cross-course conflict:
 *   PCIA5002-B (TUE/THU 9–11) and PCIA5003-A (TUE/THU 9–11) share the same
 *   time slot. Selecting both triggers two Conflict entries (one per shared day).
 */
export const mockCourseGroups: CourseGroup[] = [
  // ── Semester 2 — Sofia's available courses ──────────────────────────────

  // PCIA2001 – Programacion Orientada a Objetos
  {
    id: "GRP-PCIA2001-A",
    courseId: "PCIA2001",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dra. Torres",
    capacity: 30,
    enrolled: 22,
    slots: [
      { day: "MON", startHour: 7, endHour: 9, room: "Sal 201" },
      { day: "WED", startHour: 7, endHour: 9, room: "Sal 201" },
    ],
  },
  {
    id: "GRP-PCIA2001-B",
    courseId: "PCIA2001",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dra. Torres",
    capacity: 30,
    enrolled: 18,
    slots: [
      { day: "TUE", startHour: 7, endHour: 9, room: "Sal 202" },
      { day: "THU", startHour: 7, endHour: 9, room: "Sal 202" },
    ],
  },

  // PCIA2002 – Calculo Integral
  {
    id: "GRP-PCIA2002-A",
    courseId: "PCIA2002",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Pena",
    capacity: 35,
    enrolled: 30,
    slots: [
      { day: "MON", startHour: 9, endHour: 11, room: "Sal 105" },
      { day: "WED", startHour: 9, endHour: 11, room: "Sal 105" },
    ],
  },
  {
    id: "GRP-PCIA2002-B",
    courseId: "PCIA2002",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Pena",
    capacity: 35,
    enrolled: 25,
    slots: [
      { day: "TUE", startHour: 9, endHour: 11, room: "Sal 106" },
      { day: "THU", startHour: 9, endHour: 11, room: "Sal 106" },
    ],
  },

  // PCIA2003 – Probabilidad y Estadistica
  {
    id: "GRP-PCIA2003-A",
    courseId: "PCIA2003",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Vargas",
    capacity: 30,
    enrolled: 20,
    slots: [
      { day: "TUE", startHour: 11, endHour: 13, room: "Sal 301" },
      { day: "THU", startHour: 11, endHour: 13, room: "Sal 301" },
    ],
  },
  {
    id: "GRP-PCIA2003-B",
    courseId: "PCIA2003",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Vargas",
    capacity: 30,
    enrolled: 15,
    slots: [
      { day: "WED", startHour: 11, endHour: 13, room: "Sal 302" },
      { day: "FRI", startHour: 11, endHour: 13, room: "Sal 302" },
    ],
  },

  // PCIA2004 – Ingles II (2 cr — one slot each)
  {
    id: "GRP-PCIA2004-A",
    courseId: "PCIA2004",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Ms. Rivera",
    capacity: 25,
    enrolled: 20,
    slots: [{ day: "MON", startHour: 13, endHour: 15, room: "Sal 401" }],
  },
  {
    id: "GRP-PCIA2004-B",
    courseId: "PCIA2004",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Ms. Rivera",
    capacity: 25,
    enrolled: 18,
    slots: [{ day: "WED", startHour: 13, endHour: 15, room: "Sal 402" }],
  },

  // PCIA2005 – Logica Matematica
  {
    id: "GRP-PCIA2005-A",
    courseId: "PCIA2005",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Mora",
    capacity: 30,
    enrolled: 25,
    slots: [
      { day: "MON", startHour: 11, endHour: 13, room: "Sal 203" },
      { day: "FRI", startHour: 7, endHour: 9, room: "Sal 203" },
    ],
  },
  {
    id: "GRP-PCIA2005-B",
    courseId: "PCIA2005",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Mora",
    capacity: 30,
    enrolled: 10,
    slots: [
      { day: "TUE", startHour: 11, endHour: 13, room: "Sal 204" },
      { day: "FRI", startHour: 9, endHour: 11, room: "Sal 204" },
    ],
  },

  // ── Semester 5 — Carlos's available/pending-retry courses ────────────────

  // PCIA5001 – Inteligencia Artificial I (pending-retry for Carlos)
  {
    id: "GRP-PCIA5001-A",
    courseId: "PCIA5001",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Herrera",
    capacity: 30,
    enrolled: 18,
    slots: [
      { day: "MON", startHour: 7, endHour: 9, room: "Sal 301" },
      { day: "WED", startHour: 7, endHour: 9, room: "Sal 301" },
    ],
  },
  {
    id: "GRP-PCIA5001-B",
    courseId: "PCIA5001",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Herrera",
    capacity: 30,
    enrolled: 12,
    slots: [
      { day: "TUE", startHour: 7, endHour: 9, room: "Sal 302" },
      { day: "THU", startHour: 7, endHour: 9, room: "Sal 302" },
    ],
  },

  // PCIA5002 – Redes de Computadores
  {
    id: "GRP-PCIA5002-A",
    courseId: "PCIA5002",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dra. Castro",
    capacity: 28,
    enrolled: 20,
    slots: [
      { day: "MON", startHour: 9, endHour: 11, room: "Sal 401" },
      { day: "WED", startHour: 9, endHour: 11, room: "Sal 401" },
    ],
  },
  {
    // PCIA5002-B shares TUE/THU 9-11 with PCIA5003-A — intentional conflict
    id: "GRP-PCIA5002-B",
    courseId: "PCIA5002",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dra. Castro",
    capacity: 28,
    enrolled: 15,
    slots: [
      { day: "TUE", startHour: 9, endHour: 11, room: "Sal 402" },
      { day: "THU", startHour: 9, endHour: 11, room: "Sal 402" },
    ],
  },

  // PCIA5003 – Aprendizaje Automatico
  {
    // PCIA5003-A shares TUE/THU 9-11 with PCIA5002-B — intentional conflict
    id: "GRP-PCIA5003-A",
    courseId: "PCIA5003",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Reyes",
    capacity: 25,
    enrolled: 22,
    slots: [
      { day: "TUE", startHour: 9, endHour: 11, room: "Sal 501" },
      { day: "THU", startHour: 9, endHour: 11, room: "Sal 501" },
    ],
  },
  {
    id: "GRP-PCIA5003-B",
    courseId: "PCIA5003",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dr. Reyes",
    capacity: 25,
    enrolled: 10,
    slots: [
      { day: "WED", startHour: 9, endHour: 11, room: "Sal 502" },
      { day: "FRI", startHour: 9, endHour: 11, room: "Sal 502" },
    ],
  },

  // PCIA5004 – Proyecto de Grado I
  {
    id: "GRP-PCIA5004-A",
    courseId: "PCIA5004",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dra. Lopez",
    capacity: 20,
    enrolled: 14,
    slots: [{ day: "FRI", startHour: 7, endHour: 10, room: "Sal 601" }],
  },
  {
    id: "GRP-PCIA5004-B",
    courseId: "PCIA5004",
    programId: "cs-ai",
    period: "2026-1",
    professor: "Dra. Lopez",
    capacity: 20,
    enrolled: 8,
    slots: [{ day: "FRI", startHour: 14, endHour: 17, room: "Sal 602" }],
  },
];
