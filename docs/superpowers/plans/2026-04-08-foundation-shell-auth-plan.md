# Foundation Shell, Auth, and Protected Student Routes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert the starter React Router app into a polished DaisyUI-backed foundation with session-based login, a public landing page, and a protected student route shell.

**Architecture:** Keep all business logic in small domain helpers under `app/domain/`. Use one cookie session, a mock adapter, and route loaders/actions to separate public, authenticated, and program-scoped UI. All visible chrome should use DaisyUI components; Tailwind utilities are only for layout, spacing, and responsive behavior. This slice intentionally stops before admin CRUD, schedule optimization, pre-enrollment, and audit trails so the first plan stays testable and focused.

**Tech Stack:** React Router v7 SSR, TypeScript, Tailwind CSS v4, daisyUI 5, Vitest, jsdom, React Testing Library.

---

### Task 1: Add test harness and session primitives

**Files:**
- Modify: `package.json`
- Modify: `vite.config.ts`
- Create: `app/domain/types.ts`
- Create: `app/domain/data/adapter.ts`
- Create: `app/domain/data/index.ts`
- Create: `app/domain/data/session.server.ts`
- Create: `app/domain/data/session.server.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// app/domain/data/session.server.test.ts
import { describe, expect, it } from "vitest";
import {
  getPostLoginRedirectPath,
  parseSessionUser,
} from "./session.server";

describe("session helpers", () => {
  it("sends admins to /admin and students to their own program", () => {
    expect(
      getPostLoginRedirectPath({ isAdmin: true, programId: "cs-ai" }),
    ).toBe("/admin");
    expect(
      getPostLoginRedirectPath({ isAdmin: false, programId: "cs-ai" }),
    ).toBe("/cs-ai");
  });

  it("returns null for an empty session payload", () => {
    expect(parseSessionUser(null)).toBeNull();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run app/domain/data/session.server.test.ts`
Expected: FAIL because `session.server.ts` does not exist yet.

- [ ] **Step 3: Write the minimal implementation**

```ts
// app/domain/data/session.server.ts
import { createCookieSessionStorage } from "react-router";

export interface SessionUser {
  studentId: string;
  programId: string;
  isAdmin: boolean;
}

const sessionStorage = createCookieSessionStorage({
  cookie: {
    name: "schedully_session",
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secrets: ["development-secret"],
    secure: import.meta.env.PROD,
  },
});

export function getPostLoginRedirectPath(user: Pick<SessionUser, "programId" | "isAdmin">) {
  return user.isAdmin ? "/admin" : `/${user.programId}`;
}

export function parseSessionUser(value: unknown): SessionUser | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as Partial<SessionUser>;
  if (
    typeof candidate.studentId !== "string" ||
    typeof candidate.programId !== "string" ||
    typeof candidate.isAdmin !== "boolean"
  ) {
    return null;
  }

  return {
    studentId: candidate.studentId,
    programId: candidate.programId,
    isAdmin: candidate.isAdmin,
  };
}

export { sessionStorage };
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run app/domain/data/session.server.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add package.json vite.config.ts app/domain/types.ts app/domain/data/adapter.ts app/domain/data/index.ts app/domain/data/session.server.ts app/domain/data/session.server.test.ts
git commit -m "feat: add core session primitives"
```

---

### Task 2: Rework the public shell and login flow with DaisyUI

**Files:**
- Modify: `app/root.tsx`
- Modify: `app/app.css`
- Modify: `app/routes.ts`
- Modify: `app/routes/home.tsx`
- Create: `app/routes/login.tsx`
- Create: `app/routes/login.server.ts`
- Create: `app/routes/login.server.test.ts`
- Create: `app/routes/admin/index.tsx`

- [ ] **Step 1: Write the failing test**

```ts
// app/routes/login.server.test.ts
import { describe, expect, it } from "vitest";
import { parseLoginSubmission } from "./login.server";

describe("parseLoginSubmission", () => {
  it("normalizes a valid login submission", () => {
    expect(
      parseLoginSubmission({
        studentId: "20201234",
        programId: "cs-ai",
        isAdmin: false,
      }),
    ).toEqual({
      studentId: "20201234",
      programId: "cs-ai",
      isAdmin: false,
    });
  });

  it("rejects blank student ids", () => {
    expect(() =>
      parseLoginSubmission({
        studentId: " ",
        programId: "cs-ai",
        isAdmin: false,
      }),
    ).toThrow("Student ID is required");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run app/routes/login.server.test.ts`
Expected: FAIL because `login.server.ts` does not exist yet.

- [ ] **Step 3: Write the minimal implementation**

```ts
// app/routes/login.server.ts
export interface LoginSubmission {
  studentId: string;
  programId: string;
  isAdmin: boolean;
}

export function parseLoginSubmission(input: {
  studentId: string;
  programId: string;
  isAdmin: boolean;
}): LoginSubmission {
  const studentId = input.studentId.trim();
  const programId = input.programId.trim();

  if (!studentId) {
    throw new Error("Student ID is required");
  }

  if (!programId) {
    throw new Error("Program is required");
  }

  return {
    studentId,
    programId,
    isAdmin: input.isAdmin,
  };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run app/routes/login.server.test.ts`
Expected: PASS.

- [ ] **Step 5: Implement the route shell and styling**

Update `app/root.tsx` to:
- remove the Google Fonts dependency and the Inter font import,
- keep the HTML shell minimal,
- set a single DaisyUI theme on `<html>` such as `data-theme="corporate"`,
- preserve the `<Meta />`, `<Links />`, `<ScrollRestoration />`, and `<Scripts />` structure.

Update `app/app.css` to:
- keep `@import "tailwindcss";` and `@plugin "daisyui";`,
- remove the custom `@theme` font block,
- avoid body-level `bg-*` and `text-*` overrides unless a concrete layout problem appears later.

Update `app/routes/home.tsx` to become a DaisyUI landing page with:
- a `hero` section,
- a short product explanation,
- two buttons: one primary CTA to `/login` and one secondary CTA to a project overview section,
- one `card` or `alert` that explains the app is a curriculum-aware enrollment shell, not a generic catalog.

Create `app/routes/login.tsx` as a single-column DaisyUI form page with:
- a `card` container,
- `input` fields for student id and program id,
- a `checkbox` or `toggle` for admin access,
- a primary submit `btn`,
- a short `alert` for validation failures.

Create `app/routes/admin/index.tsx` as a simple protected destination stub that uses DaisyUI `hero` and `card` components so admin logins do not land on a 404 during this first slice.

Update `app/routes.ts` so the route tree explicitly registers:
- `/` → `routes/home.tsx`
- `/login` → `routes/login.tsx`
- `/admin` → `routes/admin/index.tsx`
- the existing Chrome devtools probe route remains unchanged.

- [ ] **Step 6: Run the app verification commands**

Run: `npm run typecheck`
Expected: PASS with no TypeScript errors.

Run: `npm run build`
Expected: PASS with a successful React Router production build.

- [ ] **Step 7: Commit**

```bash
git add app/root.tsx app/app.css app/routes.ts app/routes/home.tsx app/routes/login.tsx app/routes/login.server.ts app/routes/login.server.test.ts app/routes/admin/index.tsx
git commit -m "feat: add DaisyUI public shell and login flow"
```

---

### Task 3: Add the protected student program shell and mock adapter

**Files:**
- Create: `app/domain/data/mock/adapter.ts`
- Create: `app/domain/data/mock/students.ts`
- Create: `app/domain/data/mock/programs/cs-ai.ts`
- Create: `app/domain/data/mock/programs/matematicas.ts`
- Create: `app/routes/$programId/_layout.server.ts`
- Create: `app/routes/$programId/_layout.server.test.ts`
- Create: `app/routes/$programId/_layout.tsx`
- Create: `app/routes/$programId/index.tsx`
- Create: `app/routes/$programId/schedule.tsx`
- Create: `app/routes/$programId/history.tsx`
- Modify: `app/routes.ts`

- [ ] **Step 1: Write the failing test**

```ts
// app/routes/$programId/_layout.server.test.ts
import { describe, expect, it } from "vitest";
import { getProgramAccessRedirect } from "./_layout.server";

describe("getProgramAccessRedirect", () => {
  it("redirects logged-out users to /login", () => {
    expect(getProgramAccessRedirect(null, "cs-ai")).toBe("/login");
  });

  it("redirects a student to the session program when the URL is wrong", () => {
    expect(
      getProgramAccessRedirect(
        { programId: "matematicas", isAdmin: false },
        "cs-ai",
      ),
    ).toBe("/matematicas");
  });

  it("allows admins to keep browsing the requested program", () => {
    expect(
      getProgramAccessRedirect(
        { programId: "matematicas", isAdmin: true },
        "cs-ai",
      ),
    ).toBeNull();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run 'app/routes/$programId/_layout.server.test.ts'`
Expected: FAIL because `_layout.server.ts` does not exist yet.

- [ ] **Step 3: Write the minimal implementation**

```ts
// app/routes/$programId/_layout.server.ts
export interface ProgramAccessSession {
  programId: string;
  isAdmin: boolean;
}

export function getProgramAccessRedirect(
  session: ProgramAccessSession | null,
  requestedProgramId: string,
) {
  if (!session) {
    return "/login";
  }

  if (!session.isAdmin && session.programId !== requestedProgramId) {
    return `/${session.programId}`;
  }

  return null;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run 'app/routes/$programId/_layout.server.test.ts'`
Expected: PASS.

- [ ] **Step 5: Implement the protected program shell**

Create `app/domain/data/mock/adapter.ts` so the app has a typed default adapter that returns mock students and mock programs. Keep the adapter narrow for this slice: `getStudent`, `getProgram`, and `getPrograms` are enough for the student shell.

Create the mock program files with the minimum curriculum data needed to render the first protected experience:
- `app/domain/data/mock/programs/cs-ai.ts`
- `app/domain/data/mock/programs/matematicas.ts`

Create `app/routes/$programId/_layout.tsx` so it:
- reads the session from `session.server.ts`,
- uses `getProgramAccessRedirect(...)` for protection,
- loads the student, program, and line data from the mock adapter,
- renders a DaisyUI `navbar` + sidebar layout with a responsive container,
- shows the student name, program name, and a small progress summary in the shell.

Create `app/routes/$programId/index.tsx` as the first student dashboard surface with:
- a `card` per curriculum line,
- a friendly empty state when no courses are available yet,
- a primary CTA to `/[programId]/schedule`,
- enough layout structure that later enrollment logic can slot into the same shell without rewriting the page.

Create `app/routes/$programId/schedule.tsx` and `app/routes/$programId/history.tsx` as branded placeholder pages that use DaisyUI `card`, `alert`, and `btn` components so the route tree is complete even before the schedule engine and academic history are implemented.

Update `app/routes.ts` to register the student route tree explicitly:
- `/:programId` → `routes/$programId/index.tsx`
- `/:programId/schedule` → `routes/$programId/schedule.tsx`
- `/:programId/history` → `routes/$programId/history.tsx`
- `/:programId` layout wrapper → `routes/$programId/_layout.tsx`

- [ ] **Step 6: Run the verification commands**

Run: `npm run typecheck`
Expected: PASS with the new route files and typed adapter.

Run: `npm run build`
Expected: PASS with the protected shell included in the production build.

- [ ] **Step 7: Commit**

```bash
git add app/domain/data/mock/adapter.ts app/domain/data/mock/students.ts app/domain/data/mock/programs/cs-ai.ts app/domain/data/mock/programs/matematicas.ts 'app/routes/$programId/_layout.server.ts' 'app/routes/$programId/_layout.server.test.ts' 'app/routes/$programId/_layout.tsx' 'app/routes/$programId/index.tsx' 'app/routes/$programId/schedule.tsx' 'app/routes/$programId/history.tsx' app/routes.ts
git commit -m "feat: add protected student shell"
```

---

### Task 4: Verify the foundation slice and update the project notes

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Re-read the spec coverage**

Confirm this plan slice covers the spec areas it claims to cover:
- session-based login,
- public landing page,
- protected student route shell,
- DaisyUI-first styling rules,
- mock adapter foundation.

If anything is still missing, add the missing file or route to the tasks above before starting implementation.

- [ ] **Step 2: Update the README for the new foundation slice**

Add a short section that explains:
- the app now has `/`, `/login`, `/admin`, and `/:programId/*` routes,
- the UI uses Tailwind v4 plus DaisyUI 5,
- the recommended development commands remain `npm install`, `npm run dev`, `npm run typecheck`, and `npm run build`.

- [ ] **Step 3: Run the full verification set**

Run: `npm run typecheck`
Expected: PASS.

Run: `npm run build`
Expected: PASS.

Run: `npm run dev`
Expected: app starts cleanly and the browser can load `/`, `/login`, and `/:programId` without runtime errors.

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: record foundation shell workflow"
```

---

**Out of scope for this plan:** admin CRUD, schedule optimization, pre-enrollment, audit logging, SAP degradation handling, program versioning, concurrency controls, and release safety. Those should each get their own plan after this slice is working.
