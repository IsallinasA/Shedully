import type { Program } from "~/domain/types";

export const matematicasProgram: Program = {
  id: "matematicas",
  name: "Matematicas",
  // Obligatorias credits per semester only. Optativas, electivas, and externas are excluded
  // because they are student-choice courses with variable totals. The engine applies the
  // student's total approvedCredits against these cumulative thresholds.
  // Cumulative: [16, 32, 48, 64, 80, 96, 111, 127]
  creditsBySemester: [16, 16, 16, 16, 16, 16, 15, 16],
  curriculumLines: [
    {
      id: "math-obligatorias",
      title: "Obligatorias",
      description: "Cursos troncales del ciclo actual y pendientes previas.",
      section: "obligatorias",
      isSequential: false,
      courses: [
        // Semester 1
        { id: "MAT1001", name: "Calculo I", credits: 4, semester: 1, prerequisites: [], lineId: "math-obligatorias" },
        { id: "MAT1002", name: "Algebra Lineal I", credits: 4, semester: 1, prerequisites: [], lineId: "math-obligatorias" },
        { id: "MAT1003", name: "Logica y Conjuntos", credits: 4, semester: 1, prerequisites: [], lineId: "math-obligatorias" },
        { id: "MAT1004", name: "Historia de las Matematicas", credits: 4, semester: 1, prerequisites: [], lineId: "math-obligatorias" },
        // Semester 2
        { id: "MAT2001", name: "Calculo II", credits: 4, semester: 2, prerequisites: ["MAT1001"], lineId: "math-obligatorias" },
        { id: "MAT2002", name: "Algebra Lineal II", credits: 4, semester: 2, prerequisites: ["MAT1002"], lineId: "math-obligatorias" },
        { id: "MAT2003", name: "Teoria de Numeros", credits: 4, semester: 2, prerequisites: ["MAT1003"], lineId: "math-obligatorias" },
        { id: "MAT2004", name: "Geometria Analitica", credits: 4, semester: 2, prerequisites: ["MAT1002"], lineId: "math-obligatorias" },
        // Semester 3
        { id: "MAT3001", name: "Calculo III", credits: 4, semester: 3, prerequisites: ["MAT2001"], lineId: "math-obligatorias" },
        { id: "MAT3002", name: "Algebra Abstracta I", credits: 4, semester: 3, prerequisites: ["MAT2002", "MAT2003"], lineId: "math-obligatorias" },
        { id: "MAT3003", name: "Probabilidad", credits: 4, semester: 3, prerequisites: ["MAT2001"], lineId: "math-obligatorias" },
        { id: "MAT3004", name: "Geometria Diferencial", credits: 4, semester: 3, prerequisites: ["MAT2004"], lineId: "math-obligatorias" },
        // Semester 4 — what Juan sees as available
        { id: "MAT4001", name: "Analisis Real I", credits: 4, semester: 4, prerequisites: ["MAT3001"], lineId: "math-obligatorias" },
        { id: "MAT4002", name: "Algebra Abstracta II", credits: 4, semester: 4, prerequisites: ["MAT3002"], lineId: "math-obligatorias" },
        { id: "MAT4003", name: "Ecuaciones Diferenciales", credits: 4, semester: 4, prerequisites: ["MAT3001"], lineId: "math-obligatorias" },
        { id: "MAT4004", name: "Estadistica Matematica", credits: 4, semester: 4, prerequisites: ["MAT3003"], lineId: "math-obligatorias" },
        // Semester 5 — Juan sees as blocked-prereq
        { id: "MAT5001", name: "Analisis Real II", credits: 4, semester: 5, prerequisites: ["MAT4001"], lineId: "math-obligatorias" },
        { id: "MAT5002", name: "Topologia General", credits: 4, semester: 5, prerequisites: ["MAT4001", "MAT4002"], lineId: "math-obligatorias" },
        { id: "MAT5003", name: "Procesos Estocasticos", credits: 4, semester: 5, prerequisites: ["MAT4003", "MAT4004"], lineId: "math-obligatorias" },
        { id: "MAT5004", name: "Geometria Riemanniana", credits: 4, semester: 5, prerequisites: ["MAT3004"], lineId: "math-obligatorias" },
        // Semesters 6–8 (shown when relevant)
        { id: "MAT6001", name: "Analisis Funcional", credits: 4, semester: 6, prerequisites: ["MAT5001", "MAT5002"], lineId: "math-obligatorias" },
        { id: "MAT6002", name: "Algebra Homologica", credits: 4, semester: 6, prerequisites: ["MAT5002"], lineId: "math-obligatorias" },
        { id: "MAT6003", name: "Teoria de la Medida", credits: 4, semester: 6, prerequisites: ["MAT5001"], lineId: "math-obligatorias" },
        { id: "MAT6004", name: "Trabajo de Grado I", credits: 4, semester: 6, prerequisites: ["MAT5003"], lineId: "math-obligatorias" },
        { id: "MAT7001", name: "Geometria Algebraica", credits: 4, semester: 7, prerequisites: ["MAT6002"], lineId: "math-obligatorias" },
        { id: "MAT7002", name: "Analisis Armonico", credits: 4, semester: 7, prerequisites: ["MAT6003"], lineId: "math-obligatorias" },
        { id: "MAT7003", name: "Trabajo de Grado II", credits: 7, semester: 7, prerequisites: ["MAT6004"], lineId: "math-obligatorias" },
        { id: "MAT8001", name: "Trabajo de Grado III", credits: 16, semester: 8, prerequisites: ["MAT7003"], lineId: "math-obligatorias" },
      ],
    },
    {
      id: "math-humanidades",
      title: "Humanidades",
      description: "Secuencia Humanidades I y II.",
      section: "optativas",
      isSequential: true,
      courses: [
        { id: "MATH-H101", name: "Humanidades I — Arte y Matematicas", credits: 2, semester: 2, prerequisites: [], lineId: "math-humanidades", sequenceOrder: 1 },
        { id: "MATH-H102", name: "Humanidades I — Filosofia de la Ciencia", credits: 2, semester: 2, prerequisites: [], lineId: "math-humanidades", sequenceOrder: 1 },
        { id: "MATH-H201", name: "Humanidades II — Historia del Arte", credits: 2, semester: 4, prerequisites: ["MATH-H101"], lineId: "math-humanidades", sequenceOrder: 2 },
        { id: "MATH-H202", name: "Humanidades II — Epistemologia", credits: 2, semester: 4, prerequisites: ["MATH-H102"], lineId: "math-humanidades", sequenceOrder: 2 },
      ],
    },
    {
      id: "math-optativas",
      title: "Optativas",
      description: "Secuencia de Optativas I, II y III.",
      section: "optativas",
      isSequential: true,
      courses: [
        { id: "MATH-O1", name: "Optativa I — Criptografia", credits: 3, semester: 3, prerequisites: [], lineId: "math-optativas", sequenceOrder: 1 },
        { id: "MATH-O2", name: "Optativa II — Seguridad Matematica", credits: 3, semester: 5, prerequisites: ["MATH-O1"], lineId: "math-optativas", sequenceOrder: 2 },
        { id: "MATH-O3", name: "Optativa III — Teoria de Codigos", credits: 3, semester: 7, prerequisites: ["MATH-O2"], lineId: "math-optativas", sequenceOrder: 3 },
      ],
    },
    {
      id: "math-electivas",
      title: "Electivas",
      description: "Electivas para completar creditos del programa.",
      section: "electivas",
      isSequential: false,
      courses: [
        { id: "MATH-E001", name: "Matematicas Financieras", credits: 3, semester: 4, prerequisites: ["MAT2001"], lineId: "math-electivas" },
        { id: "MATH-E002", name: "Analisis Numerico", credits: 3, semester: 5, prerequisites: ["MAT3001"], lineId: "math-electivas" },
      ],
    },
    {
      id: "math-externas",
      title: "Externas",
      description: "Cursos compatibles de otras facultades.",
      section: "externas",
      isSequential: false,
      courses: [
        { id: "EXT-CS001", name: "Programacion I — Ciencias de la Computacion", credits: 4, semester: 2, prerequisites: [], lineId: "math-externas" },
      ],
    },
  ],
};
