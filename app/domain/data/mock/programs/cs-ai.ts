import type { Program } from "~/domain/types";

export const csAiProgram: Program = {
  id: "cs-ai",
  name: "Ciencias de la Computacion e Inteligencia Artificial",
  // Obligatorias credits per semester only. Optativas, electivas, and externas are excluded
  // because they are student-choice courses with variable totals. The engine applies the
  // student's total approvedCredits against these cumulative thresholds.
  // Cumulative: [18, 35, 52, 70, 87, 104, 122, 138, 155]
  creditsBySemester: [18, 17, 17, 18, 17, 17, 18, 16, 17],
  curriculumLines: [
    {
      id: "cs-ai-obligatorias",
      title: "Obligatorias",
      description: "Materias base del plan con prioridad para pendientes.",
      section: "obligatorias",
      isSequential: false,
      courses: [
        // Semester 1
        { id: "PCIA1001", name: "Fundamentos de Programacion", credits: 4, semester: 1, prerequisites: [], lineId: "cs-ai-obligatorias" },
        { id: "PCIA1002", name: "Calculo Diferencial", credits: 4, semester: 1, prerequisites: [], lineId: "cs-ai-obligatorias" },
        { id: "PCIA1003", name: "Algebra Lineal", credits: 4, semester: 1, prerequisites: [], lineId: "cs-ai-obligatorias" },
        { id: "PCIA1004", name: "Etica y Sociedad Digital", credits: 3, semester: 1, prerequisites: [], lineId: "cs-ai-obligatorias" },
        { id: "PCIA1005", name: "Ingles I", credits: 3, semester: 1, prerequisites: [], lineId: "cs-ai-obligatorias" },
        // Semester 2
        { id: "PCIA2001", name: "Programacion Orientada a Objetos", credits: 4, semester: 2, prerequisites: ["PCIA1001"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA2002", name: "Calculo Integral", credits: 4, semester: 2, prerequisites: ["PCIA1002"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA2003", name: "Probabilidad y Estadistica", credits: 4, semester: 2, prerequisites: ["PCIA1003"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA2004", name: "Ingles II", credits: 2, semester: 2, prerequisites: ["PCIA1005"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA2005", name: "Logica Matematica", credits: 3, semester: 2, prerequisites: ["PCIA1003"], lineId: "cs-ai-obligatorias" },
        // Semester 3
        { id: "PCIA3001", name: "Estructuras de Datos", credits: 4, semester: 3, prerequisites: ["PCIA2001"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA3002", name: "Calculo Vectorial", credits: 4, semester: 3, prerequisites: ["PCIA2002"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA3003", name: "Arquitectura de Computadores", credits: 4, semester: 3, prerequisites: ["PCIA2001"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA3004", name: "Ingles III", credits: 2, semester: 3, prerequisites: ["PCIA2004"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA3005", name: "Bases de Datos I", credits: 3, semester: 3, prerequisites: ["PCIA2001"], lineId: "cs-ai-obligatorias" },
        // Semester 4
        { id: "PCIA4001", name: "Algoritmos y Complejidad", credits: 4, semester: 4, prerequisites: ["PCIA3001", "PCIA2005"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA4002", name: "Sistemas Operativos", credits: 4, semester: 4, prerequisites: ["PCIA3003"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA4003", name: "Bases de Datos II", credits: 4, semester: 4, prerequisites: ["PCIA3005"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA4004", name: "Ingenieria de Software", credits: 4, semester: 4, prerequisites: ["PCIA3001"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA4005", name: "Ingles IV", credits: 2, semester: 4, prerequisites: ["PCIA3004"], lineId: "cs-ai-obligatorias" },
        // Semester 5
        { id: "PCIA5001", name: "Inteligencia Artificial I", credits: 4, semester: 5, prerequisites: ["PCIA4001", "PCIA2003"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA5002", name: "Redes de Computadores", credits: 4, semester: 5, prerequisites: ["PCIA4002"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA5003", name: "Aprendizaje Automatico", credits: 4, semester: 5, prerequisites: ["PCIA2003", "PCIA4001"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA5004", name: "Proyecto de Grado I", credits: 5, semester: 5, prerequisites: ["PCIA4004"], lineId: "cs-ai-obligatorias" },
        // Semester 6
        { id: "PCIA6001", name: "Procesamiento de Lenguaje Natural", credits: 4, semester: 6, prerequisites: ["PCIA5001", "PCIA5003"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA6002", name: "Vision por Computador", credits: 4, semester: 6, prerequisites: ["PCIA5001", "PCIA5003"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA6003", name: "Sistemas Distribuidos", credits: 4, semester: 6, prerequisites: ["PCIA5002"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA6004", name: "Proyecto de Grado II", credits: 5, semester: 6, prerequisites: ["PCIA5004"], lineId: "cs-ai-obligatorias" },
        // Semester 7
        { id: "PCIA7001", name: "IA Avanzada", credits: 4, semester: 7, prerequisites: ["PCIA6001", "PCIA6002"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA7002", name: "Seguridad Informatica", credits: 4, semester: 7, prerequisites: ["PCIA6003"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA7003", name: "Computacion en la Nube", credits: 4, semester: 7, prerequisites: ["PCIA6003"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA7004", name: "Proyecto de Grado III", credits: 6, semester: 7, prerequisites: ["PCIA6004"], lineId: "cs-ai-obligatorias" },
        // Semester 8
        { id: "PCIA8001", name: "Seminario de Investigacion", credits: 4, semester: 8, prerequisites: ["PCIA7004"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA8002", name: "Emprendimiento Tecnologico", credits: 4, semester: 8, prerequisites: ["PCIA7001"], lineId: "cs-ai-obligatorias" },
        { id: "PCIA8003", name: "Trabajo de Grado I", credits: 8, semester: 8, prerequisites: ["PCIA7004"], lineId: "cs-ai-obligatorias" },
        // Semester 9
        { id: "PCIA9001", name: "Trabajo de Grado II", credits: 17, semester: 9, prerequisites: ["PCIA8003"], lineId: "cs-ai-obligatorias" },
      ],
    },
    {
      id: "cs-ai-humanidades",
      title: "Humanidades",
      description: "Secuencia Humanidades I y II. Elige una rama en H-I; solo esa continuacion aparece en H-II.",
      section: "optativas",
      isSequential: true,
      courses: [
        // sequenceOrder 1 — pick one
        { id: "PCIA-H101", name: "Humanidades I — Filosofia", credits: 2, semester: 2, prerequisites: [], lineId: "cs-ai-humanidades", sequenceOrder: 1 },
        { id: "PCIA-H102", name: "Humanidades I — Literatura", credits: 2, semester: 2, prerequisites: [], lineId: "cs-ai-humanidades", sequenceOrder: 1 },
        { id: "PCIA-H103", name: "Humanidades I — Historia", credits: 2, semester: 2, prerequisites: [], lineId: "cs-ai-humanidades", sequenceOrder: 1 },
        // sequenceOrder 2 — each continues exactly one H-I (encoded via prerequisite)
        { id: "PCIA-H201", name: "Humanidades II — Filosofia Contemporanea", credits: 2, semester: 4, prerequisites: ["PCIA-H101"], lineId: "cs-ai-humanidades", sequenceOrder: 2 },
        { id: "PCIA-H202", name: "Humanidades II — Literatura Latinoamericana", credits: 2, semester: 4, prerequisites: ["PCIA-H102"], lineId: "cs-ai-humanidades", sequenceOrder: 2 },
        { id: "PCIA-H203", name: "Humanidades II — Historia de Colombia", credits: 2, semester: 4, prerequisites: ["PCIA-H103"], lineId: "cs-ai-humanidades", sequenceOrder: 2 },
      ],
    },
    {
      id: "cs-ai-optativas",
      title: "Optativas",
      description: "Secuencia de Optativas I, II y III. Cada nivel desbloquea el siguiente.",
      section: "optativas",
      isSequential: true,
      courses: [
        { id: "PCIA-O1", name: "Optativa I — Temas en IA", credits: 3, semester: 4, prerequisites: [], lineId: "cs-ai-optativas", sequenceOrder: 1 },
        { id: "PCIA-O2", name: "Optativa II — Temas Avanzados en IA", credits: 3, semester: 6, prerequisites: ["PCIA-O1"], lineId: "cs-ai-optativas", sequenceOrder: 2 },
        { id: "PCIA-O3", name: "Optativa III — Seminario de Investigacion IA", credits: 3, semester: 8, prerequisites: ["PCIA-O2"], lineId: "cs-ai-optativas", sequenceOrder: 3 },
      ],
    },
    {
      id: "cs-ai-electivas",
      title: "Electivas",
      description: "Electivas disciplinares y de libre eleccion disponibles.",
      section: "electivas",
      isSequential: false,
      courses: [
        { id: "PCIA-E001", name: "Analisis de Datos", credits: 3, semester: 4, prerequisites: ["PCIA2003"], lineId: "cs-ai-electivas" },
        { id: "PCIA-E002", name: "Desarrollo de Videojuegos", credits: 3, semester: 4, prerequisites: ["PCIA3001"], lineId: "cs-ai-electivas" },
        { id: "PCIA-E003", name: "Blockchain y Contratos Inteligentes", credits: 3, semester: 6, prerequisites: ["PCIA4003"], lineId: "cs-ai-electivas" },
        { id: "PCIA-E004", name: "Robotica Autonoma", credits: 3, semester: 7, prerequisites: ["PCIA5001"], lineId: "cs-ai-electivas" },
      ],
    },
    {
      id: "cs-ai-externas",
      title: "Externas",
      description: "Oferta de otros programas que aplica al plan curricular.",
      section: "externas",
      isSequential: false,
      courses: [
        { id: "EXT-DIS001", name: "Diseno UX/UI — Diseno Grafico", credits: 3, semester: 3, prerequisites: [], lineId: "cs-ai-externas" },
        { id: "EXT-MAT001", name: "Topologia — Matematicas", credits: 3, semester: 5, prerequisites: ["PCIA1003"], lineId: "cs-ai-externas" },
      ],
    },
  ],
};
