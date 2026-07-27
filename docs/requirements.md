# Schedully — Requirements & System Design Reference

Extracted from project documents in `/docs/papers/`. Source of truth for design and implementation decisions.

---

## 1. Problem Statement

The SAP Academic Portal at Universidad Sergio Arboleda displays the **entire course catalog** to every student with no personalization. The student must manually interpret their own academic history to figure out what to enroll in.

### Root Causes

| Category | Deficiency |
|---|---|
| No personalization | System does not know which semester the student is actually in |
| No personalization | Does not recognize already-approved courses |
| No personalization | Does not detect courses pending from prior semesters |
| No personalization | Does not block courses already completed |
| No trazability | No automatic continuity between Humanidades I → Humanidades II |
| No trazability | No sequential relationship between Optativa I, II, III |
| No trazability | No automatic prerequisite validation |
| Information overload | Entire catalog shown with no filters |
| Information overload | No visual separation by course type |
| Information overload | Student must mentally compute their own curricular plan |

### Effects

| Timeframe | Consequence |
|---|---|
| Short-term | Confusion, stress, time loss, wrong course selection |
| Medium-term | Academic delays, administrative rework, enrollment cancellations, office saturation |
| Long-term | Low institutional quality perception, inefficient academic management, dropout contribution |

---

## 2. Solution — What Schedully Is

An **intelligent front-end middleware** that sits between the SAP ERP and the student. It reads the student's full academic history from SAP and returns a personalized, filtered, sequenced view of only the courses relevant to that student for the current semester.

---

## 3. Target Users

- Undergraduate students at Universidad Sergio Arboleda (Bogotá) who use the SAP Academic Portal
- All programs and semesters
- Future expansion: other Colombian/Latin American universities using SAP or similar ERPs

---

## 4. Functional Requirements

### 4.1 Semester Identification
- Automatically determine the student's **real current semester** based on approved credits and pending courses (not just the calendar semester)

### 4.2 Course Blocking
- **Block visually** any course the student has already passed — it cannot be selected
- Show a clear reason when a course is unavailable (already passed, prerequisites not met, sequence not yet unlocked)

### 4.3 Display Priority Order
1. Mandatory courses pending from prior semesters (highest priority)
2. Mandatory courses for the current semester
3. Sequential optativas (next in sequence only)
4. Disciplinary electives
5. Free-choice electives
6. External courses from other programs

### 4.4 Course Classification Sections
The UI must present four clearly separated sections:

| Section | Contents |
|---|---|
| **Obligatorias** | Mandatory courses for current or prior semesters |
| **Optativas** | Sequential optional courses (I → II → III, one unlocked at a time) |
| **Electivas** | Disciplinary electives and free-choice electives |
| **Externas** | Courses from other programs that can satisfy a curricular requirement |

### 4.5 Humanidades Sequence (critical business rule)
- If the student has **not yet taken** any Humanidades course → show **only Humanidades I** options
- Once Humanidades I is approved → show **only the specific Humanidades II** that continues the chosen elective (not all Humanidades II options)
- Same logic applies to Optativas I → II → III

### 4.6 Prerequisite Validation
- Validate all prerequisites in real time **before** allowing enrollment
- Surface clear, actionable feedback when a prerequisite is missing

### 4.7 Optimal Schedule Suggestion
- Analyze available groups (sections/time slots) for relevant courses
- Propose the **best combination** with no schedule conflicts
- Factor in academic load

### 4.8 Pre-enrollment Proposal (electives)
- Allow students to submit a **pre-enrollment request** for an elective
- Request goes to the school/faculty for approval before final enrollment

---

## 5. Non-Functional Requirements

| Requirement | Detail |
|---|---|
| **Responsive** | Works on desktop and mobile |
| **UX** | Follows User-Centered Design (UCD) principles |
| **Cognitive load** | Segmented information, clear visual hierarchy, immediate feedback |
| **Integration** | Reads from SAP; does not replace or duplicate SAP data |
| **Auditability** | All enrollment actions must be traceable (legal/compliance) |
| **Data privacy** | Complies with Colombian data protection regulations |
| **Scalability** | Architecture must support future multi-institution deployment |

---

## 6. SAP Integration Points

The system reads from three SAP data modules:

| Module | Data consumed |
|---|---|
| Academic history | Approved courses, credits earned, failed/pending courses, chosen electives |
| Course catalog | Available courses per semester, prerequisites, course type, section |
| Group scheduling | Available sections, time slots, classroom, professor |

---

## 7. Business Rules

1. An approved course → **always blocked**, cannot be re-enrolled
2. A course with unmet prerequisites → **blocked**, prerequisite shown
3. Humanidades: only show H-I until approved; then show only the specific H-II continuation
4. Optativas: sequential — unlock I first, then II only after I, then III only after II
5. External courses from other programs appear only in the **Externas** section, labeled clearly
6. Schedule suggestion must produce **zero time conflicts**
7. All blocking decisions are derived from SAP data — no manual overrides in the UI

---

## 8. System Architecture (conceptual)

```
┌─────────────────────────────────────────┐
│           Student Browser               │
│  React Router v7 + TypeScript + Tailwind│
└────────────────┬────────────────────────┘
                 │ HTTP / API
┌────────────────▼────────────────────────┐
│         Schedully Backend               │
│  - Academic history resolver            │
│  - Course filter & sequencing engine    │
│  - Prerequisite validator               │
│  - Schedule optimizer                   │
└────────────────┬────────────────────────┘
                 │ SAP integration layer
┌────────────────▼────────────────────────┐
│       SAP Academic Portal (ERP)         │
│  - Academic history module              │
│  - Course catalog module                │
│  - Group scheduling module              │
└─────────────────────────────────────────┘
```

---

## 9. Key Screens / Views

| Screen | Purpose |
|---|---|
| Enrollment dashboard | Personalized course list, split into the 4 sections, with status indicators |
| Course detail | Prerequisites, time slots, available groups, pre-enrollment option |
| Schedule preview | Visual timetable of selected courses, conflict highlighting |
| Suggested route | Recommended course+group combination for the semester |
| History summary | What the student has approved, what's pending, current semester position |

---

## 10. Market & Scope

| Segment | Priority |
|---|---|
| Universidad Sergio Arboleda | **Immediate** — built directly on their SAP Portal |
| Other SAP-based Colombian universities | **Future** — architecture must be extensible |
| Latin American SAP-based institutions | **Long-term** |

---

## 11. Project Alignment

| ODS | How Schedully contributes |
|---|---|
| ODS 4 — Quality Education | Reduces enrollment errors that cause academic delays and dropout |
| ODS 9 — Innovation | Modernizes a legacy administrative process with intelligent UX |
| ODS 10 — Reduced Inequalities | Levels the information gap between students who know how to navigate SAP and those who don't |
| ODS 16 — Strong Institutions | Adds auditability and transparency to enrollment |

---

## 12. Validation

A market survey was conducted on **March 6, 2026** via Google Forms targeting undergraduate students at Universidad Sergio Arboleda Bogotá campus. Key survey dimensions:

- Current enrollment difficulty (very easy / easy / difficult / very difficult)
- Frequency of erroneous enrollments
- Ability to self-identify pending courses
- Perceived utility of: course categorization, schedule auto-suggestion, academic route recommendation
- Open-ended: pain points and desired features
