# Domain Engine + Enrollment Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement a domain engine that computes personalized, filtered, sequenced course sections from a student's academic history, and wire it into the enrollment dashboard via four vertical slices.

**Architecture:** Vertical slices — each engine module (academic-resolver → course-filter → sequence-manager) is written TDD-first and immediately wired to a visible UI change. All engine functions are pure (no async, no I/O, no React). The dashboard loader orchestrates: fetch data from adapter → call engine → pass result to component. Components render, never compute.

**Tech Stack:** React Router v7 SSR, TypeScript, Tailwind CSS v4, DaisyUI 5, Vitest, jsdom.

---

## File Map

| Action | Path | Responsibility |
|---|---|---|
| Modify | `app/domain/types.ts` | Add Course, AcademicRecord, CourseStatus, CourseWithStatus, DashboardSection; expand Student, CurriculumLine, Program; remove availableCourses |
| Modify | `app/domain/data/adapter.ts` | Add getCourses method to DataAdapter |
| Modify | `app/domain/data/mock/adapter.ts` | Implement getCourses by flattening program lines |
| Modify | `app/domain/data/mock/programs/cs-ai.ts` | Full CS-AI curriculum with real Course objects, creditsBySemester, isSequential |
| Modify | `app/domain/data/mock/programs/matematicas.ts` | Full Matemáticas curriculum with real Course objects |
| Modify | `app/domain/data/mock/students.ts` | 4 student profiles with full academicHistory |
| Create | `app/domain/engine/academic-resolver.ts` | computeRealSemester, getApprovedCourseIds, getFailedCourseIds |
| Create | `app/domain/engine/academic-resolver.test.ts` | Unit tests for resolver |
| Create | `app/domain/engine/course-filter.ts` | getCourseStatus, buildDashboardSections |
| Create | `app/domain/engine/course-filter.test.ts` | Unit tests for filter |
| Create | `app/domain/engine/sequence-manager.ts` | getNextInSequence |
| Create | `app/domain/engine/sequence-manager.test.ts` | Unit tests for sequence manager |
| Modify | `app/routes/$programId/_layout.tsx` | Add realSemester to loader, replace hardcoded semester calc |
| Modify | `app/routes/$programId/index.tsx` | Add loader, replace stub with engine-driven 4-section dashboard |

---

### Task 1: Expand the data model

**Files:**
- Modify: `app/domain/types.ts`
- Modify: `app/domain/data/adapter.ts`
- Modify: `app/domain/data/mock/adapter.ts`

- [ ] **Step 1: Replace `app/domain/types.ts`**

```ts
// app/domain/types.ts
export interface SessionUser {
  studentId: string;
  programId: string;
  isAdmin: boolean;
}

export type CurriculumSection =
  | "obligatorias"
  | "optativas"
  | "electivas"
  | "externas";

export interface Course {
  id: string;
  name: string;
  credits: number;
  semester: number;        // curriculum position (1–9)
  prerequisites: string[]; // courseIds that must be approved first
  lineId: string;          // which CurriculumLine this belongs to
  sequenceOrder?: number;  // sequential lines only: 1, 2, 3
}

export interface AcademicRecord {
  courseId: string;
  status: "approved" | "failed" | "in-progress";
}

export type CourseStatus =
  | "available"
  | "pending-retry"      // failed in a prior semester — highest priority
  | "blocked-prereq"     // prerequisites not met
  | "blocked-approved"   // already passed
  | "blocked-sequence";  // sequential line: prior level not yet approved

export interface CourseWithStatus {
  course: Course;
  status: CourseStatus;
  blockReason?: string; // e.g. "Requiere: Programación I"
}

export interface DashboardSection {
  section: CurriculumSection;
  courses: CourseWithStatus[]; // sorted: pending-retry → available → blocked-*
}

export interface CurriculumLine {
  id: string;
  title: string;
  description: string;
  section: CurriculumSection;
  isSequential: boolean;
  courses: Course[];
}

export interface Student {
  id: string;
  fullName: string;
  programId: string;
  approvedCredits: number;
  academicHistory: AcademicRecord[];
}

export interface Program {
  id: string;
  name: string;
  creditsBySemester: number[]; // e.g. [18, 17, 17, 18, ...] — one entry per semester
  curriculumLines: CurriculumLine[];
}
```

- [ ] **Step 2: Update `app/domain/data/adapter.ts`**

```ts
// app/domain/data/adapter.ts
import type { Course, Program, Student } from "../types";

export interface DataAdapter {
  getStudent(studentId: string): Promise<Student | null>;
  getProgram(programId: string): Promise<Program | null>;
  getPrograms(): Promise<Program[]>;
  getCourses(programId: string): Promise<Course[]>;
}
```

- [ ] **Step 3: Update `app/domain/data/mock/adapter.ts`**

```ts
// app/domain/data/mock/adapter.ts
import type { DataAdapter } from "../adapter";
import { csAiProgram } from "./programs/cs-ai";
import { matematicasProgram } from "./programs/matematicas";
import { mockStudents } from "./students";

const mockPrograms = [csAiProgram, matematicasProgram];
const studentsById = new Map(mockStudents.map((s) => [s.id, s]));
const programsById = new Map(mockPrograms.map((p) => [p.id, p]));

export const mockDataAdapter: DataAdapter = {
  async getStudent(studentId) {
    return studentsById.get(studentId) ?? null;
  },
  async getProgram(programId) {
    return programsById.get(programId) ?? null;
  },
  async getPrograms() {
    return mockPrograms;
  },
  async getCourses(programId) {
    const program = programsById.get(programId);
    if (!program) return [];
    return program.curriculumLines.flatMap((line) => line.courses);
  },
};
```

- [ ] **Step 4: Note on typecheck**

Do NOT run typecheck yet. After expanding `types.ts`, three files have errors:
- `app/domain/data/mock/programs/cs-ai.ts` — fixed in Task 2
- `app/domain/data/mock/programs/matematicas.ts` — fixed in Task 3
- `app/routes/$programId/_layout.tsx` — references removed `availableCourses`; fixed in Task 4
- `app/routes/$programId/index.tsx` — references removed `availableCourses`; fixed in Task 5

Typecheck will pass cleanly only after Task 5 is complete.

- [ ] **Step 5: Commit**

```bash
git add app/domain/types.ts app/domain/data/adapter.ts app/domain/data/mock/adapter.ts
git commit -m "feat: expand data model with Course, AcademicRecord, CourseStatus, DashboardSection"
```

---

### Task 2: Enrich CS-AI program with real course data

**Files:**
- Modify: `app/domain/data/mock/programs/cs-ai.ts`

- [ ] **Step 1: Replace `app/domain/data/mock/programs/cs-ai.ts`**

```ts
// app/domain/data/mock/programs/cs-ai.ts
import type { Program } from "~/domain/types";

export const csAiProgram: Program = {
  id: "cs-ai",
  name: "Ciencias de la Computacion e Inteligencia Artificial",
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
```

- [ ] **Step 2: Skip typecheck here**

CS-AI type errors are fixed. Matemáticas and route files still have errors — do not run typecheck yet.

- [ ] **Step 3: Commit**

```bash
git add app/domain/data/mock/programs/cs-ai.ts
git commit -m "feat: add full CS-AI curriculum with courses, prerequisites, and sequences"
```

---

### Task 3: Enrich Matemáticas program and student profiles

**Files:**
- Modify: `app/domain/data/mock/programs/matematicas.ts`
- Modify: `app/domain/data/mock/students.ts`

- [ ] **Step 1: Replace `app/domain/data/mock/programs/matematicas.ts`**

```ts
// app/domain/data/mock/programs/matematicas.ts
import type { Program } from "~/domain/types";

export const matematicasProgram: Program = {
  id: "matematicas",
  name: "Matematicas",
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
```

- [ ] **Step 2: Replace `app/domain/data/mock/students.ts`**

The four profiles and their academic histories:
- `20201234` Sofia — CS-AI semester 2 (18 cr approved, semester 1 complete)
- `20205678` Carlos — CS-AI semester 5 (75 cr, sems 1–4 + H-I + Opt-I, PCIA5001 failed)
- `20204567` Juan — Matemáticas semester 4 (48 cr, sems 1–3 complete)
- `20209999` Laura — CS-AI semester 8 (135 cr, most of program complete)

```ts
// app/domain/data/mock/students.ts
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
```

- [ ] **Step 3: Run existing tests**

Run: `npx vitest run`
Expected: All 7 existing tests still pass. Do not run typecheck yet — `_layout.tsx` and `index.tsx` still reference removed `availableCourses`. Both are fully replaced in Tasks 4 and 5.

- [ ] **Step 4: Commit**

```bash
git add app/domain/data/mock/programs/matematicas.ts app/domain/data/mock/students.ts
git commit -m "feat: add Matematicas curriculum and enrich student profiles with academic history"
```

---

### Task 4: academic-resolver (TDD) + layout semester badge

**Slice 2:** Engine computes real semester from approved credits. Layout shell displays it.

**Files:**
- Create: `app/domain/engine/academic-resolver.ts`
- Create: `app/domain/engine/academic-resolver.test.ts`
- Modify: `app/routes/$programId/_layout.tsx`

- [ ] **Step 1: Write the failing test**

```ts
// app/domain/engine/academic-resolver.test.ts
import { describe, expect, it } from "vitest";
import {
  computeRealSemester,
  getApprovedCourseIds,
  getFailedCourseIds,
} from "./academic-resolver";
import type { Program, Student } from "~/domain/types";

const csAiCredits = [18, 17, 17, 18, 17, 17, 18, 16, 17]; // sum=155, 9 sems

function makeStudent(overrides: Partial<Student> = {}): Student {
  return {
    id: "test",
    fullName: "Test Student",
    programId: "cs-ai",
    approvedCredits: 0,
    academicHistory: [],
    ...overrides,
  };
}

function makeProgram(creditsBySemester: number[]): Program {
  return {
    id: "cs-ai",
    name: "CS-AI",
    creditsBySemester,
    curriculumLines: [],
  };
}

describe("computeRealSemester", () => {
  it("returns semester 1 for a student with 0 approved credits", () => {
    const student = makeStudent({ approvedCredits: 0 });
    const program = makeProgram(csAiCredits);
    expect(computeRealSemester(student, program)).toBe(1);
  });

  it("returns semester 1 for 17 approved credits (not yet past first semester)", () => {
    const student = makeStudent({ approvedCredits: 17 });
    const program = makeProgram(csAiCredits);
    expect(computeRealSemester(student, program)).toBe(1);
  });

  it("returns semester 2 when exactly 18 credits approved (first semester complete)", () => {
    const student = makeStudent({ approvedCredits: 18 });
    const program = makeProgram(csAiCredits);
    expect(computeRealSemester(student, program)).toBe(2);
  });

  it("returns semester 5 for 75 approved credits (sems 1-4 plus extras)", () => {
    const student = makeStudent({ approvedCredits: 75 });
    const program = makeProgram(csAiCredits);
    expect(computeRealSemester(student, program)).toBe(5);
  });

  it("returns semester 8 for 135 approved credits", () => {
    const student = makeStudent({ approvedCredits: 135 });
    const program = makeProgram(csAiCredits);
    expect(computeRealSemester(student, program)).toBe(8);
  });

  it("returns last semester when credits exceed total", () => {
    const student = makeStudent({ approvedCredits: 999 });
    const program = makeProgram(csAiCredits);
    expect(computeRealSemester(student, program)).toBe(9);
  });

  it("works with Matematicas 8-semester program", () => {
    const student = makeStudent({ approvedCredits: 48 });
    const program = makeProgram([16, 16, 16, 16, 16, 16, 15, 16]);
    expect(computeRealSemester(student, program)).toBe(4);
  });
});

describe("getApprovedCourseIds", () => {
  it("returns a Set of approved courseIds", () => {
    const student = makeStudent({
      academicHistory: [
        { courseId: "PCIA1001", status: "approved" },
        { courseId: "PCIA1002", status: "failed" },
        { courseId: "PCIA1003", status: "in-progress" },
      ],
    });
    const result = getApprovedCourseIds(student);
    expect(result.has("PCIA1001")).toBe(true);
    expect(result.has("PCIA1002")).toBe(false);
    expect(result.has("PCIA1003")).toBe(false);
    expect(result.size).toBe(1);
  });

  it("returns empty Set when history is empty", () => {
    expect(getApprovedCourseIds(makeStudent()).size).toBe(0);
  });
});

describe("getFailedCourseIds", () => {
  it("returns a Set of failed courseIds", () => {
    const student = makeStudent({
      academicHistory: [
        { courseId: "PCIA5001", status: "failed" },
        { courseId: "PCIA1001", status: "approved" },
      ],
    });
    const result = getFailedCourseIds(student);
    expect(result.has("PCIA5001")).toBe(true);
    expect(result.has("PCIA1001")).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run app/domain/engine/academic-resolver.test.ts`
Expected: FAIL — module `./academic-resolver` not found.

- [ ] **Step 3: Implement `app/domain/engine/academic-resolver.ts`**

```ts
// app/domain/engine/academic-resolver.ts
import type { Program, Student } from "~/domain/types";

/**
 * Determines the student's real current semester by walking creditsBySemester
 * cumulatively until the approved credits total is exceeded.
 * Example: [18, 17, 17, ...] with 75 approved credits → semester 5
 */
export function computeRealSemester(student: Student, program: Program): number {
  let cumulative = 0;
  for (let i = 0; i < program.creditsBySemester.length; i++) {
    cumulative += program.creditsBySemester[i];
    if (student.approvedCredits < cumulative) {
      return i + 1; // 1-indexed
    }
  }
  return program.creditsBySemester.length; // all semesters complete
}

/** Returns a Set of courseIds with status 'approved' in the student's history. */
export function getApprovedCourseIds(student: Student): Set<string> {
  return new Set(
    student.academicHistory
      .filter((r) => r.status === "approved")
      .map((r) => r.courseId),
  );
}

/** Returns a Set of courseIds with status 'failed' in the student's history. */
export function getFailedCourseIds(student: Student): Set<string> {
  return new Set(
    student.academicHistory
      .filter((r) => r.status === "failed")
      .map((r) => r.courseId),
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run app/domain/engine/academic-resolver.test.ts`
Expected: PASS — all 9 tests green.

- [ ] **Step 5: Wire realSemester into the layout loader and component**

Replace `app/routes/$programId/_layout.tsx` with the following. The only changes from the original are: (a) import and call `computeRealSemester` in the loader, (b) remove the hardcoded semester formula in the component, (c) add `realSemester` to the loader return and `ProgramLayoutContext`.

```tsx
// app/routes/$programId/_layout.tsx
import { Form, NavLink, Outlet, redirect, useFetcher, useRouteLoaderData } from "react-router";

import type { Route } from "./+types/_layout";
import { getDataAdapter } from "~/domain/data";
import { getSessionUser } from "~/domain/data/session.server";
import { computeRealSemester } from "~/domain/engine/academic-resolver";
import type { Program, Student } from "~/domain/types";
import { getProgramAccessRedirect } from "./_layout.server";

export interface ProgramLayoutContext {
  student: Student;
  program: Program;
  realSemester: number;
}

export async function loader({ request, params }: Route.LoaderArgs) {
  if (!params.programId) {
    throw new Response("La ruta del programa es obligatoria.", { status: 404 });
  }

  const sessionUser = await getSessionUser(request);
  const redirectPath = getProgramAccessRedirect(sessionUser, params.programId);
  if (redirectPath) {
    return redirect(redirectPath);
  }

  if (!sessionUser) {
    throw new Response("No autorizado", { status: 401 });
  }

  const adapter = getDataAdapter();
  const [student, program] = await Promise.all([
    adapter.getStudent(sessionUser.studentId),
    adapter.getProgram(params.programId),
  ]);

  if (!student || !program) {
    throw new Response("No se encontraron datos del panel del programa.", {
      status: 404,
    });
  }

  const realSemester = computeRealSemester(student, program);

  return { student, program, realSemester };
}

export default function ProgramLayout({ loaderData }: Route.ComponentProps) {
  const { student, program, realSemester } = loaderData;
  const totalSemesters = program.creditsBySemester.length;
  const initials = student.fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((chunk) => chunk[0]?.toUpperCase() ?? "")
    .join("");
  const themeFetcher = useFetcher<{
    theme: "light" | "dark";
    appTheme: "schedully-light" | "schedully-dark";
  }>();
  const rootData = useRouteLoaderData("root") as
    | { theme: "light" | "dark"; appTheme: "schedully-light" | "schedully-dark" }
    | undefined;
  const optimisticTheme = themeFetcher.formData?.get("theme");
  const activeTheme =
    optimisticTheme === "dark" || optimisticTheme === "light"
      ? optimisticTheme
      : (rootData?.theme ?? "light");
  const isDarkMode = activeTheme === "dark";

  return (
    <div className="min-h-screen bg-base-100">
      <div className="min-h-screen border border-base-content/20 overflow-hidden bg-base-100">
        <header className="navbar bg-base-200 border-b border-base-content/20 px-5 py-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 text-sm mb-1">
              <span className="font-bold text-primary text-xs md:text-sm">
                Schedully
              </span>
              <span className="text-base-content/70 text-xs">|</span>
              <span className="text-base-content/90 truncate text-xs md:text-sm">
                {program.name} · Semestre {realSemester} de {totalSemesters}
              </span>
            </div>
            <nav className="menu menu-horizontal p-0 gap-1">
              <li>
                <NavLink
                  to={`/${program.id}`}
                  end
                  className={({ isActive }) =>
                    isActive ? "btn btn-soft btn-primary" : "btn btn-ghost"
                  }
                >
                  Panel
                </NavLink>
              </li>
              <li>
                <NavLink
                  to={`/${program.id}/schedule`}
                  className={({ isActive }) =>
                    isActive ? "btn btn-soft btn-primary" : "btn btn-ghost"
                  }
                >
                  Horario
                </NavLink>
              </li>
              <li>
                <NavLink
                  to={`/${program.id}/history`}
                  className={({ isActive }) =>
                    isActive ? "btn btn-soft btn-primary" : "btn btn-ghost"
                  }
                >
                  Historial
                </NavLink>
              </li>
              <li>
                <NavLink
                  to={`/${program.id}/schedule`}
                  className="btn btn-ghost"
                >
                  Sugerencia
                </NavLink>
              </li>
            </nav>
          </div>
          <div className="flex-none flex items-center gap-2 ml-4">
            <label
              className="swap swap-rotate btn btn-ghost"
              aria-label="Cambiar tema"
            >
              <input
                type="checkbox"
                checked={isDarkMode}
                onChange={() => {
                  const formData = new FormData();
                  formData.set("theme", isDarkMode ? "light" : "dark");
                  themeFetcher.submit(formData, {
                    method: "post",
                    action: "/theme",
                  });
                }}
              />
              {isDarkMode ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-moon">
                  <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                  <path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-sun-high">
                  <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                  <path d="M14.828 14.828a4 4 0 1 0 -5.656 -5.656a4 4 0 0 0 5.656 5.656" />
                  <path d="M6.343 17.657l-1.414 1.414" />
                  <path d="M6.343 6.343l-1.414 -1.414" />
                  <path d="M17.657 6.343l1.414 -1.414" />
                  <path d="M17.657 17.657l1.414 1.414" />
                  <path d="M4 12h-2" />
                  <path d="M12 4v-2" />
                  <path d="M20 12h2" />
                  <path d="M12 20v2" />
                </svg>
              )}
            </label>
            <details className="dropdown dropdown-end">
              <summary className="btn gap-2 btn-ghost">
                <div className="avatar avatar-placeholder">
                  <div className="bg-primary text-primary-content w-8 rounded-full text-xs">
                    <span>{initials}</span>
                  </div>
                </div>
                <span className="hidden md:inline">{student.fullName}</span> ▾
              </summary>
              <ul className="menu dropdown-content bg-base-100 rounded-box z-10 w-60 p-2 shadow-sm border border-base-content/20">
                <Form method="post" action="/logout">
                  <li>
                    <button type="submit">Cerrar sesion</button>
                  </li>
                </Form>
              </ul>
            </details>
          </div>
        </header>

        <main className="p-4 md:p-5">
          <Outlet
            context={{ student, program, realSemester } satisfies ProgramLayoutContext}
          />
        </main>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Run typecheck and build**

Run: `npm run typecheck`
Expected: PASS.

Run: `npm run build`
Expected: PASS — production build succeeds.

- [ ] **Step 7: Commit**

```bash
git add app/domain/engine/academic-resolver.ts app/domain/engine/academic-resolver.test.ts app/routes/'$programId'/_layout.tsx
git commit -m "feat: add academic-resolver engine and wire real semester to layout navbar"
```

---

### Task 5: course-filter (TDD) + dashboard non-sequential sections

**Slice 3:** Engine filters courses per section. Dashboard renders Obligatorias, Electivas, Externas with real data. Optativas handled in Task 6.

**Files:**
- Create: `app/domain/engine/course-filter.ts`
- Create: `app/domain/engine/course-filter.test.ts`
- Modify: `app/routes/$programId/index.tsx`

- [ ] **Step 1: Write the failing test**

```ts
// app/domain/engine/course-filter.test.ts
import { describe, expect, it } from "vitest";
import { getCourseStatus, buildDashboardSections } from "./course-filter";
import type { Course, CurriculumLine, Program, Student } from "~/domain/types";

function makeCourse(overrides: Partial<Course> = {}): Course {
  return {
    id: "C001",
    name: "Test Course",
    credits: 3,
    semester: 2,
    prerequisites: [],
    lineId: "line-obligatorias",
    ...overrides,
  };
}

function makeStudent(overrides: Partial<Student> = {}): Student {
  return {
    id: "test",
    fullName: "Test",
    programId: "cs-ai",
    approvedCredits: 18,
    academicHistory: [],
    ...overrides,
  };
}

function makeLine(overrides: Partial<CurriculumLine> = {}): CurriculumLine {
  return {
    id: "line-obligatorias",
    title: "Obligatorias",
    description: "",
    section: "obligatorias",
    isSequential: false,
    courses: [],
    ...overrides,
  };
}

function makeProgram(lines: CurriculumLine[]): Program {
  return {
    id: "cs-ai",
    name: "CS-AI",
    creditsBySemester: [18, 17, 17, 18, 17],
    curriculumLines: lines,
  };
}

describe("getCourseStatus", () => {
  it("returns blocked-approved when course is in approvedIds", () => {
    const course = makeCourse({ id: "C001" });
    const approved = new Set(["C001"]);
    const failed = new Set<string>();
    expect(getCourseStatus(course, approved, failed).status).toBe("blocked-approved");
  });

  it("returns pending-retry when course is in failedIds and not approved", () => {
    const course = makeCourse({ id: "C001" });
    const approved = new Set<string>();
    const failed = new Set(["C001"]);
    expect(getCourseStatus(course, approved, failed).status).toBe("pending-retry");
  });

  it("approved takes priority over failed", () => {
    const course = makeCourse({ id: "C001" });
    const approved = new Set(["C001"]);
    const failed = new Set(["C001"]);
    expect(getCourseStatus(course, approved, failed).status).toBe("blocked-approved");
  });

  it("returns blocked-prereq when a prerequisite is not approved; uses id as fallback in reason", () => {
    const course = makeCourse({ id: "C002", prerequisites: ["C001"] });
    const approved = new Set<string>();
    const failed = new Set<string>();
    const result = getCourseStatus(course, approved, failed);
    expect(result.status).toBe("blocked-prereq");
    // allCoursesById not provided → falls back to courseId in the reason string
    expect(result.blockReason).toBe("Requiere: C001");
  });

  it("uses course name when allCoursesById is provided", () => {
    const prereq = makeCourse({ id: "C001", name: "Programacion I" });
    const course = makeCourse({ id: "C002", prerequisites: ["C001"] });
    const allCoursesById = new Map([["C001", prereq]]);
    const result = getCourseStatus(course, new Set(), new Set(), allCoursesById);
    expect(result.status).toBe("blocked-prereq");
    expect(result.blockReason).toBe("Requiere: Programacion I");
  });

  it("includes all missing prerequisites in blockReason", () => {
    const course = makeCourse({ id: "C003", prerequisites: ["C001", "C002"] });
    const approved = new Set<string>();
    const failed = new Set<string>();
    const result = getCourseStatus(course, approved, failed);
    expect(result.status).toBe("blocked-prereq");
    expect(result.blockReason).toContain("C001");
    expect(result.blockReason).toContain("C002");
  });

  it("returns available when no prerequisites and not in approved/failed", () => {
    const course = makeCourse({ id: "C001", prerequisites: [] });
    const approved = new Set<string>();
    const failed = new Set<string>();
    expect(getCourseStatus(course, approved, failed).status).toBe("available");
  });

  it("returns available when all prerequisites are approved", () => {
    const course = makeCourse({ id: "C002", prerequisites: ["C001"] });
    const approved = new Set(["C001"]);
    const failed = new Set<string>();
    expect(getCourseStatus(course, approved, failed).status).toBe("available");
  });
});

describe("buildDashboardSections", () => {
  it("excludes courses beyond realSemester + 1", () => {
    const line = makeLine({
      courses: [
        makeCourse({ id: "C1", semester: 2 }),
        makeCourse({ id: "C2", semester: 4 }), // excluded: 4 > 2+1
      ],
    });
    const student = makeStudent();
    const program = makeProgram([line]);
    const courses = line.courses;
    const sections = buildDashboardSections(student, program, courses, 2);
    const obligSection = sections.find((s) => s.section === "obligatorias");
    expect(obligSection?.courses).toHaveLength(1);
    expect(obligSection?.courses[0].course.id).toBe("C1");
  });

  it("sorts courses: pending-retry first, then available, then blocked", () => {
    const line = makeLine({
      courses: [
        makeCourse({ id: "C1", semester: 2, prerequisites: ["MISSING"] }),
        makeCourse({ id: "C2", semester: 2, prerequisites: [] }),
        makeCourse({ id: "C3", semester: 2, prerequisites: [] }),
      ],
    });
    const student = makeStudent({
      academicHistory: [{ courseId: "C3", status: "failed" }],
    });
    const program = makeProgram([line]);
    const courses = line.courses;
    const sections = buildDashboardSections(student, program, courses, 2);
    const obligSection = sections.find((s) => s.section === "obligatorias")!;
    expect(obligSection.courses[0].status).toBe("pending-retry");  // C3
    expect(obligSection.courses[1].status).toBe("available");       // C2
    expect(obligSection.courses[2].status).toBe("blocked-prereq");  // C1
  });

  it("returns sections in display order: obligatorias → optativas → electivas → externas", () => {
    const obligLine = makeLine({ id: "l1", section: "obligatorias", courses: [makeCourse({ id: "C1", semester: 1 })] });
    const electLine = makeLine({ id: "l2", section: "electivas", courses: [makeCourse({ id: "C2", semester: 1, lineId: "l2" })] });
    const student = makeStudent({ approvedCredits: 0 });
    const program = makeProgram([electLine, obligLine]); // intentionally reversed
    const courses = [...obligLine.courses, ...electLine.courses];
    const sections = buildDashboardSections(student, program, courses, 1);
    const sectionTypes = sections.map((s) => s.section);
    expect(sectionTypes.indexOf("obligatorias")).toBeLessThan(sectionTypes.indexOf("electivas"));
  });

  it("skips sequential lines (delegates to sequence-manager, returns empty placeholder)", () => {
    const seqLine = makeLine({
      id: "seq",
      section: "optativas",
      isSequential: true,
      courses: [makeCourse({ id: "C1", semester: 2, sequenceOrder: 1 })],
    });
    const student = makeStudent();
    const program = makeProgram([seqLine]);
    const courses = seqLine.courses;
    const sections = buildDashboardSections(student, program, courses, 2);
    // Sequential lines produce an empty courses array until sequence-manager is plugged in
    const optSection = sections.find((s) => s.section === "optativas");
    expect(optSection?.courses).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run app/domain/engine/course-filter.test.ts`
Expected: FAIL — module `./course-filter` not found.

- [ ] **Step 3: Implement `app/domain/engine/course-filter.ts`**

```ts
// app/domain/engine/course-filter.ts
import type {
  Course,
  CourseStatus,
  CourseWithStatus,
  CurriculumSection,
  DashboardSection,
  Program,
  Student,
} from "~/domain/types";

const SECTION_ORDER: CurriculumSection[] = [
  "obligatorias",
  "optativas",
  "electivas",
  "externas",
];

const STATUS_SORT_ORDER: Record<CourseStatus, number> = {
  "pending-retry": 0,
  available: 1,
  "blocked-prereq": 2,
  "blocked-approved": 3,
  "blocked-sequence": 4,
};

/**
 * Determines the status of a single course for a given student.
 * Called only for non-sequential lines — sequential lines are handled by sequence-manager.
 *
 * Priority order:
 *   1. approved → blocked-approved
 *   2. failed   → pending-retry
 *   3. prereq missing → blocked-prereq (with reason listing missing course names/ids)
 *   4. otherwise → available
 */
export function getCourseStatus(
  course: Course,
  approvedIds: Set<string>,
  failedIds: Set<string>,
  allCoursesById?: Map<string, Course>,
): { status: CourseStatus; blockReason?: string } {
  if (approvedIds.has(course.id)) {
    return { status: "blocked-approved" };
  }

  if (failedIds.has(course.id)) {
    return { status: "pending-retry" };
  }

  const missingPrereqs = course.prerequisites.filter(
    (prereqId) => !approvedIds.has(prereqId),
  );

  if (missingPrereqs.length > 0) {
    const names = missingPrereqs.map((id) => {
      const found = allCoursesById?.get(id);
      return found ? found.name : id;
    });
    return {
      status: "blocked-prereq",
      blockReason: `Requiere: ${names.join(", ")}`,
    };
  }

  return { status: "available" };
}

/**
 * Builds the four dashboard sections from student + program + courses.
 *
 * - Excludes courses where course.semester > realSemester + 1
 * - Non-sequential lines: applies getCourseStatus per course
 * - Sequential lines: returns empty array (sequence-manager will be plugged in Task 6)
 * - Sections returned in display order: obligatorias → optativas → electivas → externas
 * - Courses within each section sorted: pending-retry → available → blocked-*
 */
export function buildDashboardSections(
  student: Student,
  program: Program,
  courses: Course[],
  realSemester: number,
): DashboardSection[] {
  const approvedIds = new Set(
    student.academicHistory
      .filter((r) => r.status === "approved")
      .map((r) => r.courseId),
  );
  const failedIds = new Set(
    student.academicHistory
      .filter((r) => r.status === "failed")
      .map((r) => r.courseId),
  );
  const allCoursesById = new Map(courses.map((c) => [c.id, c]));
  const maxSemester = realSemester + 1;

  // Group lines by section type
  const linesBySection = new Map<CurriculumSection, typeof program.curriculumLines[0][]>();
  for (const line of program.curriculumLines) {
    const existing = linesBySection.get(line.section) ?? [];
    existing.push(line);
    linesBySection.set(line.section, existing);
  }

  const sections: DashboardSection[] = [];

  for (const section of SECTION_ORDER) {
    const lines = linesBySection.get(section) ?? [];
    const sectionCourses: CourseWithStatus[] = [];

    for (const line of lines) {
      if (line.isSequential) {
        // Placeholder — sequence-manager will fill this in Task 6
        continue;
      }

      const lineCourses = courses.filter(
        (c) => c.lineId === line.id && c.semester <= maxSemester,
      );

      for (const course of lineCourses) {
        const { status, blockReason } = getCourseStatus(
          course,
          approvedIds,
          failedIds,
          allCoursesById,
        );
        sectionCourses.push({ course, status, blockReason });
      }
    }

    sectionCourses.sort(
      (a, b) => STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status],
    );

    sections.push({ section, courses: sectionCourses });
  }

  return sections;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run app/domain/engine/course-filter.test.ts`
Expected: PASS — all tests green.

- [ ] **Step 5: Replace `app/routes/$programId/index.tsx` with engine-driven dashboard**

```tsx
// app/routes/$programId/index.tsx
import { redirect, useOutletContext, useRouteLoaderData } from "react-router";
import type { Route } from "./+types/index";
import { getDataAdapter } from "~/domain/data";
import { getSessionUser } from "~/domain/data/session.server";
import { computeRealSemester } from "~/domain/engine/academic-resolver";
import { buildDashboardSections } from "~/domain/engine/course-filter";
import type { CourseStatus, CurriculumSection, DashboardSection } from "~/domain/types";
import type { ProgramLayoutContext } from "./_layout";

export async function loader({ request, params }: Route.LoaderArgs) {
  const sessionUser = await getSessionUser(request);
  if (!sessionUser) return redirect("/login");

  const adapter = getDataAdapter();
  const [student, program, courses] = await Promise.all([
    adapter.getStudent(sessionUser.studentId),
    adapter.getProgram(params.programId!),
    adapter.getCourses(params.programId!),
  ]);

  if (!student || !program) {
    throw new Response("No encontrado", { status: 404 });
  }

  const realSemester = computeRealSemester(student, program);
  const sections = buildDashboardSections(student, program, courses, realSemester);

  return { sections, realSemester, approvedCredits: student.approvedCredits };
}

// — UI constants —

const sectionLabel: Record<CurriculumSection, string> = {
  obligatorias: "Obligatorias",
  optativas: "Optativas",
  electivas: "Electivas",
  externas: "Externas",
};

const sectionAccentDark: Record<CurriculumSection, string> = {
  obligatorias: "bg-[#dc2626]",
  optativas: "bg-[#7c3aed]",
  electivas: "bg-[#0891b2]",
  externas: "bg-[#059669]",
};

const sectionAccentLight: Record<CurriculumSection, string> = {
  obligatorias: "bg-red-600",
  optativas: "bg-violet-600",
  electivas: "bg-cyan-600",
  externas: "bg-emerald-600",
};

const sectionBadgeDark: Record<CurriculumSection, string> = {
  obligatorias: "bg-[#1a3a1a] text-[#7ee787] border border-[#2d6a4f]",
  optativas: "bg-[#2a1a4a] text-[#d2a6ff] border border-[#6a3a9f]",
  electivas: "bg-[#0a2a3a] text-[#7dd3fc] border border-[#0369a1]",
  externas: "bg-[#052e1a] text-[#6ee7b7] border border-[#065f46]",
};

const sectionBadgeLight: Record<CurriculumSection, string> = {
  obligatorias: "bg-red-50 text-red-700 border border-red-200",
  optativas: "bg-violet-50 text-violet-700 border border-violet-200",
  electivas: "bg-cyan-50 text-cyan-700 border border-cyan-200",
  externas: "bg-emerald-50 text-emerald-700 border border-emerald-200",
};

type StatusBadgeInfo = { label: string; className: string };

function getStatusBadge(status: CourseStatus, isDark: boolean): StatusBadgeInfo {
  switch (status) {
    case "pending-retry":
      return { label: "Pendiente", className: "badge-error" };
    case "available":
      return { label: "Disponible", className: "badge-success badge-soft" };
    case "blocked-prereq":
      return { label: "Bloqueado", className: "badge-warning badge-soft" };
    case "blocked-approved":
      return { label: "Aprobado", className: isDark ? "bg-base-300 text-base-content/50" : "bg-base-200 text-base-content/40" };
    case "blocked-sequence":
      return { label: "Secuencia bloqueada", className: "badge-ghost" };
  }
}

function SectionBlock({
  section,
  isDark,
}: {
  section: DashboardSection;
  isDark: boolean;
}) {
  const accentClass = isDark
    ? sectionAccentDark[section.section]
    : sectionAccentLight[section.section];
  const badgeClass = isDark
    ? sectionBadgeDark[section.section]
    : sectionBadgeLight[section.section];

  const availableCount = section.courses.filter(
    (c) => c.status === "available" || c.status === "pending-retry",
  ).length;

  return (
    <article className="space-y-3">
      <header className="flex items-center gap-3">
        <div className={`w-1 h-5 rounded-full ${accentClass}`} />
        <h2 className="font-bold text-sm uppercase tracking-wide">
          {sectionLabel[section.section]}
        </h2>
        <span className={`badge badge-sm ${badgeClass}`}>
          {availableCount} disponibles
        </span>
      </header>

      {section.courses.length === 0 ? (
        <p className="text-sm text-base-content/60 pl-4">
          No hay cursos de esta categoria disponibles para tu semestre actual.
        </p>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
          {section.courses.map(({ course, status, blockReason }) => {
            const badge = getStatusBadge(status, isDark);
            const isBlocked =
              status === "blocked-approved" || status === "blocked-sequence";
            const isPending = status === "pending-retry";

            return (
              <div
                key={course.id}
                className={`card bg-base-100 border transition-shadow ${
                  isPending
                    ? "border-error/60"
                    : isBlocked
                      ? "border-base-content/10 opacity-50"
                      : "border-base-content/20 hover:shadow-md"
                }`}
              >
                <div className="card-body p-4 gap-2">
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-mono text-xs text-base-content/60">
                      {course.id}
                    </span>
                    <span className={`badge badge-sm shrink-0 ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>
                  <h3
                    className={`font-semibold text-sm leading-snug ${
                      status === "blocked-approved"
                        ? "line-through text-base-content/40"
                        : ""
                    }`}
                  >
                    {course.name}
                  </h3>
                  <p className="text-xs text-base-content/70">
                    {course.credits}cr · Sem. {course.semester}
                  </p>
                  {blockReason && (
                    <p className="text-xs text-warning">{blockReason}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}

export default function ProgramDashboard({ loaderData }: Route.ComponentProps) {
  const { sections, realSemester, approvedCredits } = loaderData;
  const { student, program } = useOutletContext<ProgramLayoutContext>();
  const rootData = useRouteLoaderData("root") as
    | { theme: "light" | "dark" }
    | undefined;
  const isDark = rootData?.theme === "dark";

  const totalCredits = program.creditsBySemester.reduce((a, b) => a + b, 0);

  return (
    <section className="grid xl:grid-cols-[1fr_260px] gap-4 xl:gap-0 xl:divide-x xl:divide-base-content/20">
      {/* Main content — stacked sections */}
      <div className="space-y-6 xl:pr-4">
        {sections.map((section) => (
          <SectionBlock key={section.section} section={section} isDark={isDark} />
        ))}
      </div>

      {/* Sidebar */}
      <aside className="space-y-4 xl:pl-4">
        <div className="card bg-base-100 border border-base-content/20">
          <div className="card-body p-4 gap-3">
            <h2 className="text-xs tracking-wide uppercase text-base-content/75 font-semibold">
              Resumen academico
            </h2>
            <div className="flex justify-between text-sm">
              <span className="text-base-content/80">Semestre actual</span>
              <span className="font-semibold">{realSemester} de {program.creditsBySemester.length}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-base-content/80">Creditos aprobados</span>
              <span className="font-semibold text-success">
                {approvedCredits} / {totalCredits}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-base-300 overflow-hidden">
              <div
                className="h-full bg-success rounded-full transition-all"
                style={{ width: `${Math.min(100, (approvedCredits / totalCredits) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="card bg-base-100 border border-base-content/20">
          <div className="card-body p-4 gap-2 text-sm">
            <h2 className="text-xs tracking-wide uppercase text-base-content/75 font-semibold">
              Cursos disponibles
            </h2>
            {sections.map((s) => {
              const count = s.courses.filter(
                (c) => c.status === "available" || c.status === "pending-retry",
              ).length;
              return (
                <div key={s.section} className="flex justify-between">
                  <span className="text-base-content/80">{sectionLabel[s.section]}</span>
                  <span className="font-medium">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    </section>
  );
}
```

- [ ] **Step 6: Run typecheck and build**

Run: `npm run typecheck`
Expected: PASS.

Run: `npm run build`
Expected: PASS.

- [ ] **Step 7: Run all tests**

Run: `npx vitest run`
Expected: All tests pass (9 resolver + 7 filter + 7 original = 23 tests).

- [ ] **Step 8: Commit**

```bash
git add app/domain/engine/course-filter.ts app/domain/engine/course-filter.test.ts app/routes/'$programId'/index.tsx
git commit -m "feat: add course-filter engine and wire enrollment dashboard with 4 stacked sections"
```

---

### Task 6: sequence-manager (TDD) + complete Optativas section

**Slice 4:** Sequential lines (Humanidades, Optativas) now rendered. Dashboard is fully functional.

**Files:**
- Create: `app/domain/engine/sequence-manager.ts`
- Create: `app/domain/engine/sequence-manager.test.ts`
- Modify: `app/domain/engine/course-filter.ts` (plug in sequence-manager)

- [ ] **Step 1: Write the failing test**

```ts
// app/domain/engine/sequence-manager.test.ts
import { describe, expect, it } from "vitest";
import { getNextInSequence } from "./sequence-manager";
import type { CurriculumLine } from "~/domain/types";

function makeHumanidadesLine(): CurriculumLine {
  return {
    id: "cs-ai-humanidades",
    title: "Humanidades",
    description: "",
    section: "optativas",
    isSequential: true,
    courses: [
      { id: "H101", name: "Humanidades I — Filosofia", credits: 2, semester: 2, prerequisites: [], lineId: "cs-ai-humanidades", sequenceOrder: 1 },
      { id: "H102", name: "Humanidades I — Literatura", credits: 2, semester: 2, prerequisites: [], lineId: "cs-ai-humanidades", sequenceOrder: 1 },
      { id: "H201", name: "Humanidades II — Filosofia Contemporanea", credits: 2, semester: 4, prerequisites: ["H101"], lineId: "cs-ai-humanidades", sequenceOrder: 2 },
      { id: "H202", name: "Humanidades II — Literatura Latinoamericana", credits: 2, semester: 4, prerequisites: ["H102"], lineId: "cs-ai-humanidades", sequenceOrder: 2 },
    ],
  };
}

function makeOptativasLine(): CurriculumLine {
  return {
    id: "cs-ai-optativas",
    title: "Optativas",
    description: "",
    section: "optativas",
    isSequential: true,
    courses: [
      { id: "O1", name: "Optativa I", credits: 3, semester: 4, prerequisites: [], lineId: "cs-ai-optativas", sequenceOrder: 1 },
      { id: "O2", name: "Optativa II", credits: 3, semester: 6, prerequisites: ["O1"], lineId: "cs-ai-optativas", sequenceOrder: 2 },
      { id: "O3", name: "Optativa III", credits: 3, semester: 8, prerequisites: ["O2"], lineId: "cs-ai-optativas", sequenceOrder: 3 },
    ],
  };
}

describe("getNextInSequence — Humanidades", () => {
  it("shows all sequenceOrder=1 as available when none are approved", () => {
    const line = makeHumanidadesLine();
    const approved = new Set<string>();
    const result = getNextInSequence(line, approved);

    const order1 = result.filter((c) => c.course.sequenceOrder === 1);
    const order2 = result.filter((c) => c.course.sequenceOrder === 2);

    expect(order1).toHaveLength(2);
    expect(order1.every((c) => c.status === "available")).toBe(true);
    expect(order2.every((c) => c.status === "blocked-sequence")).toBe(true);
  });

  it("when H-I Filosofia is approved, shows only H-II Filosofia as available", () => {
    const line = makeHumanidadesLine();
    const approved = new Set(["H101"]); // took Filosofia

    const result = getNextInSequence(line, approved);

    const h101 = result.find((c) => c.course.id === "H101")!;
    const h102 = result.find((c) => c.course.id === "H102")!;
    const h201 = result.find((c) => c.course.id === "H201")!;
    const h202 = result.find((c) => c.course.id === "H202")!;

    expect(h101.status).toBe("blocked-approved");
    expect(h102.status).toBe("blocked-approved"); // also blocked-approved because sequence moved past order 1
    expect(h201.status).toBe("available"); // prereq H101 met
    expect(h202.status).toBe("blocked-prereq"); // prereq H102 not met
  });

  it("marks all as blocked-approved when both H-I and H-II are complete", () => {
    const line = makeHumanidadesLine();
    const approved = new Set(["H101", "H201"]);

    const result = getNextInSequence(line, approved);
    expect(result.every((c) => c.status === "blocked-approved")).toBe(true);
  });
});

describe("getNextInSequence — Optativas", () => {
  it("shows Optativa I as available when none taken", () => {
    const line = makeOptativasLine();
    const approved = new Set<string>();
    const result = getNextInSequence(line, approved);

    expect(result.find((c) => c.course.id === "O1")!.status).toBe("available");
    expect(result.find((c) => c.course.id === "O2")!.status).toBe("blocked-sequence");
    expect(result.find((c) => c.course.id === "O3")!.status).toBe("blocked-sequence");
  });

  it("shows Optativa II as available when Optativa I is approved", () => {
    const line = makeOptativasLine();
    const approved = new Set(["O1"]);
    const result = getNextInSequence(line, approved);

    expect(result.find((c) => c.course.id === "O1")!.status).toBe("blocked-approved");
    expect(result.find((c) => c.course.id === "O2")!.status).toBe("available");
    expect(result.find((c) => c.course.id === "O3")!.status).toBe("blocked-sequence");
  });

  it("shows Optativa III as available when I and II are approved", () => {
    const line = makeOptativasLine();
    const approved = new Set(["O1", "O2"]);
    const result = getNextInSequence(line, approved);

    expect(result.find((c) => c.course.id === "O3")!.status).toBe("available");
  });

  it("marks all as blocked-approved when all three levels complete", () => {
    const line = makeOptativasLine();
    const approved = new Set(["O1", "O2", "O3"]);
    const result = getNextInSequence(line, approved);
    expect(result.every((c) => c.status === "blocked-approved")).toBe(true);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run app/domain/engine/sequence-manager.test.ts`
Expected: FAIL — module `./sequence-manager` not found.

- [ ] **Step 3: Implement `app/domain/engine/sequence-manager.ts`**

```ts
// app/domain/engine/sequence-manager.ts
import type { CourseWithStatus, CurriculumLine } from "~/domain/types";

/**
 * Computes the courses to show for a sequential line (Humanidades or Optativas).
 *
 * Algorithm:
 *   1. Find the highest sequenceOrder that has at least one course in approvedIds.
 *      This is maxApprovedOrder (0 if nothing approved).
 *   2. The "next" order = maxApprovedOrder + 1.
 *   3. For each course:
 *      - sequenceOrder < nextOrder AND in approvedIds → blocked-approved
 *      - sequenceOrder < nextOrder AND NOT in approvedIds → blocked-approved
 *        (all prior-level options count as done once the sequence has advanced)
 *      - sequenceOrder === nextOrder:
 *          prereqs all met → available
 *          prereqs missing → blocked-prereq (H-II filtering happens here naturally)
 *      - sequenceOrder > nextOrder → blocked-sequence
 */
export function getNextInSequence(
  line: CurriculumLine,
  approvedIds: Set<string>,
): CourseWithStatus[] {
  const courses = line.courses.filter((c) => c.sequenceOrder !== undefined);

  // Find the highest sequence order that has been approved
  const maxApprovedOrder = courses.reduce((max, course) => {
    if (approvedIds.has(course.id) && (course.sequenceOrder ?? 0) > max) {
      return course.sequenceOrder!;
    }
    return max;
  }, 0);

  const nextOrder = maxApprovedOrder + 1;

  return courses.map((course) => {
    const order = course.sequenceOrder!;

    // Prior levels: all count as blocked-approved once sequence has advanced past them
    if (order < nextOrder) {
      return { course, status: "blocked-approved" as const };
    }

    // Current level: check prerequisites (this is how H-II filtering works —
    // only the H-II that continues the chosen H-I has its prereq met)
    if (order === nextOrder) {
      const missingPrereqs = course.prerequisites.filter(
        (prereqId) => !approvedIds.has(prereqId),
      );

      if (missingPrereqs.length > 0) {
        // For H-II: another H-I track was chosen, so this branch is irrelevant
        return { course, status: "blocked-prereq" as const };
      }

      return { course, status: "available" as const };
    }

    // Future levels: locked until current level is approved
    return { course, status: "blocked-sequence" as const };
  });
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run app/domain/engine/sequence-manager.test.ts`
Expected: PASS — all 9 tests green.

- [ ] **Step 5: Update the stale sequential-line test in `course-filter.test.ts`**

The test `"skips sequential lines (delegates to sequence-manager, returns empty placeholder)"` was a transitional placeholder. Now that sequence-manager is plugged in, replace it with a test that verifies the real behavior:

Find and replace this test in `app/domain/engine/course-filter.test.ts`:

```ts
  it("skips sequential lines (delegates to sequence-manager, returns empty placeholder)", () => {
    const seqLine = makeLine({
      id: "seq",
      section: "optativas",
      isSequential: true,
      courses: [makeCourse({ id: "C1", semester: 2, sequenceOrder: 1 })],
    });
    const student = makeStudent();
    const program = makeProgram([seqLine]);
    const courses = seqLine.courses;
    const sections = buildDashboardSections(student, program, courses, 2);
    // Sequential lines produce an empty courses array until sequence-manager is plugged in
    const optSection = sections.find((s) => s.section === "optativas");
    expect(optSection?.courses).toHaveLength(0);
  });
```

Replace with:

```ts
  it("sequential lines delegate to sequence-manager and return course statuses", () => {
    const seqLine = makeLine({
      id: "seq",
      section: "optativas",
      isSequential: true,
      courses: [
        makeCourse({ id: "C1", semester: 2, sequenceOrder: 1 }),
        makeCourse({ id: "C2", semester: 3, sequenceOrder: 2, prerequisites: ["C1"] }),
      ],
    });
    const student = makeStudent();
    const program = makeProgram([seqLine]);
    const courses = seqLine.courses;
    const sections = buildDashboardSections(student, program, courses, 2);
    const optSection = sections.find((s) => s.section === "optativas")!;
    // C1 is sequenceOrder 1, no prereqs, no approved history → available
    // C2 is sequenceOrder 2, semester 3 > realSemester+1=3... semester 3 <= 3 so included
    // C2 is blocked-sequence because C1 not yet approved
    expect(optSection.courses.some((c) => c.course.id === "C1" && c.status === "available")).toBe(true);
    expect(optSection.courses.some((c) => c.course.id === "C2" && c.status === "blocked-sequence")).toBe(true);
  });
```

- [ ] **Step 6: Plug sequence-manager into `course-filter.ts`**

Open `app/domain/engine/course-filter.ts`. Add the import and replace the `continue` stub with a real call:

```ts
// At the top of course-filter.ts, add:
import { getNextInSequence } from "./sequence-manager";
```

Replace this block inside `buildDashboardSections`:

```ts
      if (line.isSequential) {
        // Placeholder — sequence-manager will fill this in Task 6
        continue;
      }
```

With:

```ts
      if (line.isSequential) {
        const seqCourses = getNextInSequence(line, approvedIds);
        // Apply the realSemester filter to sequential results too
        const filtered = seqCourses.filter((c) => c.course.semester <= maxSemester);
        sectionCourses.push(...filtered);
        continue;
      }
```

- [ ] **Step 7: Run all tests**

Run: `npx vitest run`
Expected: All tests pass. Verify count includes sequence-manager tests.

Run: `npm run typecheck`
Expected: PASS.

Run: `npm run build`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add app/domain/engine/sequence-manager.ts app/domain/engine/sequence-manager.test.ts app/domain/engine/course-filter.ts app/domain/engine/course-filter.test.ts
git commit -m "feat: add sequence-manager engine and complete Optativas/Humanidades section on dashboard"
```

---

### Task 7: Final verification

**Files:** none

- [ ] **Step 1: Run the full test suite**

Run: `npx vitest run`
Expected: All tests pass.

- [ ] **Step 2: Run typecheck and build**

Run: `npm run typecheck && npm run build`
Expected: Both pass with no errors.

- [ ] **Step 3: Smoke-test all four student profiles manually**

Run: `npm run dev`

Log in as each student ID and verify the dashboard shows the expected content:

| Login | Expect |
|---|---|
| `20201234` (Sofia) | Navbar: "Semestre 2 de 9". Sem 2 obligatorias all green. Sem 3 obligatorias blocked-prereq. H-I options (3 choices) available. |
| `20205678` (Carlos) | Navbar: "Semestre 5 de 9". PCIA5001 shown as red "Pendiente". H-II Filosofia available, H-II Literatura/Historia blocked-prereq. Optativa II available. |
| `20204567` (Juan) | Navbar: "Semestre 4 de 9". All sem 4 Matematicas courses available. Sem 5 blocked-prereq. H-I two choices available. |
| `20209999` (Laura) | Navbar: "Semestre 8 de 9". Most obligatorias dimmed/struck-through as Aprobado. Optativa III available. Sem 8 courses available. |

- [ ] **Step 4: Commit**

```bash
git add .
git commit -m "feat: domain engine and enrollment dashboard — all four student profiles verified"
```
