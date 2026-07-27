import type { Student } from "~/domain/types";

export const mockStudents: Student[] = [
  {
    id: "20201234",
    fullName: "Sofia Ramirez",
    programId: "cs-ai",
    approvedCredits: 18,
    academicHistory: [
      { courseId: "PCIA1001", status: "approved" },
      { courseId: "PCIA1002", status: "approved" },
      { courseId: "PCIA1003", status: "approved" },
      { courseId: "PCIA1004", status: "approved" },
      { courseId: "PCIA1005", status: "approved" },
    ],
  },
  {
    id: "20205678",
    fullName: "Carlos Mendez",
    programId: "cs-ai",
    // Sems 1–4 obligatorias (70 cr) + H-I (2 cr) + Opt-I (3 cr) = 75 cr
    approvedCredits: 75,
    academicHistory: [
      // Semester 1
      { courseId: "PCIA1001", status: "approved" },
      { courseId: "PCIA1002", status: "approved" },
      { courseId: "PCIA1003", status: "approved" },
      { courseId: "PCIA1004", status: "approved" },
      { courseId: "PCIA1005", status: "approved" },
      // Semester 2
      { courseId: "PCIA2001", status: "approved" },
      { courseId: "PCIA2002", status: "approved" },
      { courseId: "PCIA2003", status: "approved" },
      { courseId: "PCIA2004", status: "approved" },
      { courseId: "PCIA2005", status: "approved" },
      // Semester 3
      { courseId: "PCIA3001", status: "approved" },
      { courseId: "PCIA3002", status: "approved" },
      { courseId: "PCIA3003", status: "approved" },
      { courseId: "PCIA3004", status: "approved" },
      { courseId: "PCIA3005", status: "approved" },
      // Semester 4
      { courseId: "PCIA4001", status: "approved" },
      { courseId: "PCIA4002", status: "approved" },
      { courseId: "PCIA4003", status: "approved" },
      { courseId: "PCIA4004", status: "approved" },
      { courseId: "PCIA4005", status: "approved" },
      // Humanidades I — chose Filosofia branch
      { courseId: "PCIA-H101", status: "approved" },
      // Optativa I
      { courseId: "PCIA-O1", status: "approved" },
      // Semester 5 — Inteligencia Artificial I failed
      { courseId: "PCIA5001", status: "failed" },
    ],
  },
  {
    id: "20204567",
    fullName: "Juan Martinez",
    programId: "matematicas",
    approvedCredits: 48,
    academicHistory: [
      // Semester 1
      { courseId: "MAT1001", status: "approved" },
      { courseId: "MAT1002", status: "approved" },
      { courseId: "MAT1003", status: "approved" },
      { courseId: "MAT1004", status: "approved" },
      // Semester 2
      { courseId: "MAT2001", status: "approved" },
      { courseId: "MAT2002", status: "approved" },
      { courseId: "MAT2003", status: "approved" },
      { courseId: "MAT2004", status: "approved" },
      // Semester 3
      { courseId: "MAT3001", status: "approved" },
      { courseId: "MAT3002", status: "approved" },
      { courseId: "MAT3003", status: "approved" },
      { courseId: "MAT3004", status: "approved" },
    ],
  },
  {
    id: "20209999",
    fullName: "Laura Torres",
    programId: "cs-ai",
    // Sems 1–7 obligatorias (122 cr) + H-I + H-II (4 cr) + Opt-I + Opt-II (6 cr) + 1 electiva (3 cr) = 135 cr
    approvedCredits: 135,
    academicHistory: [
      // Semesters 1–7 obligatorias — all approved
      { courseId: "PCIA1001", status: "approved" },
      { courseId: "PCIA1002", status: "approved" },
      { courseId: "PCIA1003", status: "approved" },
      { courseId: "PCIA1004", status: "approved" },
      { courseId: "PCIA1005", status: "approved" },
      { courseId: "PCIA2001", status: "approved" },
      { courseId: "PCIA2002", status: "approved" },
      { courseId: "PCIA2003", status: "approved" },
      { courseId: "PCIA2004", status: "approved" },
      { courseId: "PCIA2005", status: "approved" },
      { courseId: "PCIA3001", status: "approved" },
      { courseId: "PCIA3002", status: "approved" },
      { courseId: "PCIA3003", status: "approved" },
      { courseId: "PCIA3004", status: "approved" },
      { courseId: "PCIA3005", status: "approved" },
      { courseId: "PCIA4001", status: "approved" },
      { courseId: "PCIA4002", status: "approved" },
      { courseId: "PCIA4003", status: "approved" },
      { courseId: "PCIA4004", status: "approved" },
      { courseId: "PCIA4005", status: "approved" },
      { courseId: "PCIA5001", status: "approved" },
      { courseId: "PCIA5002", status: "approved" },
      { courseId: "PCIA5003", status: "approved" },
      { courseId: "PCIA5004", status: "approved" },
      { courseId: "PCIA6001", status: "approved" },
      { courseId: "PCIA6002", status: "approved" },
      { courseId: "PCIA6003", status: "approved" },
      { courseId: "PCIA6004", status: "approved" },
      { courseId: "PCIA7001", status: "approved" },
      { courseId: "PCIA7002", status: "approved" },
      { courseId: "PCIA7003", status: "approved" },
      { courseId: "PCIA7004", status: "approved" },
      // Humanidades I — Historia, then H-II — Historia de Colombia
      { courseId: "PCIA-H103", status: "approved" },
      { courseId: "PCIA-H203", status: "approved" },
      // Optativas I and II
      { courseId: "PCIA-O1", status: "approved" },
      { courseId: "PCIA-O2", status: "approved" },
      // One electiva
      { courseId: "PCIA-E001", status: "approved" },
    ],
  },
];
