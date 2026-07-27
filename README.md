# Schedully — Sistema Inteligente de Inscripción Académica

Schedully is a smart academic enrollment front-end built on top of institutional ERP systems (SAP) at Universidad Sergio Arboleda. It replaces the generic course listing experience with a personalized, curriculum-aware enrollment flow tailored to each student's real academic progress.

## The Problem

SAP's standard academic portal shows students the full course catalog with no filtering or personalization. Students must manually cross-reference their own academic history against the curriculum plan to figure out what to enroll in — a process prone to cognitive overload, enrollment errors, missed prerequisites, and sequence violations (e.g., enrolling in Humanidades II before Humanidades I).

These issues contribute to academic delays and, at scale, to Colombia's ~40% higher-education dropout rate.

## What Schedully Does

- **Filters the course catalog** to show only courses relevant to the student's current semester and pending subjects from prior periods
- **Validates prerequisites automatically** — a student cannot enroll in a course they haven't completed the prerequisites for
- **Enforces curricular sequences** — sequential courses (e.g., Humanidades I → II) unlock only after the prior course is passed, and only the correct continuation of the chosen elective is shown
- **Categorizes courses clearly** — mandatory, elective (disciplinary / free-choice), optional, and cross-program subjects are visually separated
- **Suggests optimal schedules** — recommends the best combination of courses and time slots based on the student's academic load and availability
- **Integrates with the institutional ERP** — reads academic history directly from SAP; no parallel data entry

## Tech Stack

- [React Router v7](https://reactrouter.com/) — full-stack framework with SSR
- TypeScript
- TailwindCSS v4 + daisyUI v5

## Foundation Routes

- `/` redirects to the student dashboard (protected; unauthenticated users are sent to `/login`)
- `/login` session login form
- `/admin` protected admin stub
- `/:programId` protected student schedule builder (index route)
- `/:programId/history` protected student academic history view

## Getting Started

### Install dependencies

```bash
npm install
```

### Development server

```bash
npm run dev
```

App runs at `http://localhost:5173`.

### Production build

```bash
npm run build
```

### Type checking

```bash
npm run typecheck
```

## Project Context

Developed as part of a project management and systems design course at Universidad Sergio Arboleda (Bogotá, Colombia). The system targets the university's existing SAP Academic Portal, acting as an intelligent middleware layer between the ERP's raw data and the student-facing enrollment UI.
