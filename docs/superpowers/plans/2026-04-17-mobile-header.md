# Mobile-Responsive Header Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `AppHeader` accept a `navItems` prop so nav links go inside the hamburger on mobile and render inline on desktop, while session and theme toggle stay always visible.

**Architecture:** Add a `navItems?: ReactNode` slot to `AppHeader`. The component renders it in two places: inside the mobile hamburger dropdown and in a desktop-only flex row. `PrivateLayout` splits its current single `children` block into `navItems` (the two nav links) and `children` (the session dropdown). `PublicLayout` is untouched — no `navItems` means no hamburger.

**Tech Stack:** React, React Router v7, DaisyUI, Tailwind CSS v4, Vitest, @testing-library/react

---

## File Map

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `app/tests/app-header.test.ts` | Unit tests for conditional hamburger and navItems rendering |
| Modify | `app/layouts/components/app-header.tsx` | Add `navItems` prop, conditional hamburger, desktop nav row |
| Modify | `app/layouts/private-layout/private-layout.tsx` | Split nav links into `navItems`, session into `children` |

`app/layouts/public-layout/public-layout.tsx` — **no changes needed.**

---

## Task 1: Write failing tests for AppHeader

**Files:**
- Create: `app/tests/app-header.test.ts`

- [ ] **Step 1: Create the test file**

```ts
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import * as React from "react";

vi.mock("react-router", () => ({
  useRouteLoaderData: vi.fn().mockReturnValue({
    theme: "light",
    appTheme: "schedully-light",
  }),
  useFetcher: vi.fn().mockReturnValue({
    submit: vi.fn(),
    formData: null,
    state: "idle",
  }),
}));

import { AppHeader } from "../layouts/components/app-header";

describe("AppHeader", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("renders hamburger button when navItems is provided", () => {
    const navItems = React.createElement("span", null, "Horario");
    render(React.createElement(AppHeader, { navItems }));
    expect(screen.getByRole("button", { name: "Abrir menu" })).toBeDefined();
  });

  it("does not render hamburger button when navItems is not provided", () => {
    render(React.createElement(AppHeader, null));
    expect(screen.queryByRole("button", { name: "Abrir menu" })).toBeNull();
  });

  it("renders navItems inside the mobile dropdown", () => {
    const navItems = React.createElement("span", null, "Horario");
    const { container } = render(React.createElement(AppHeader, { navItems }));
    const mobileDropdown = container.querySelector("[data-testid='mobile-nav']");
    expect(mobileDropdown).toBeDefined();
    expect(mobileDropdown?.textContent).toContain("Horario");
  });

  it("renders navItems inside the desktop nav container", () => {
    const navItems = React.createElement("span", null, "Historial");
    const { container } = render(React.createElement(AppHeader, { navItems }));
    const desktopNav = container.querySelector("[data-testid='desktop-nav']");
    expect(desktopNav).toBeDefined();
    expect(desktopNav?.textContent).toContain("Historial");
  });

  it("always renders children in the right-side group regardless of navItems", () => {
    const child = React.createElement("span", { "data-testid": "session" }, "Franklin");
    render(React.createElement(AppHeader, { children: child }));
    expect(screen.getByTestId("session")).toBeDefined();
  });

  it("renders children alongside navItems when both provided", () => {
    const navItems = React.createElement("span", null, "Horario");
    const child = React.createElement("span", { "data-testid": "session" }, "Franklin");
    render(React.createElement(AppHeader, { navItems, children: child }));
    expect(screen.getByRole("button", { name: "Abrir menu" })).toBeDefined();
    expect(screen.getByTestId("session")).toBeDefined();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run app/tests/app-header.test.ts
```

Expected: all tests FAIL because `AppHeader` doesn't have a `navItems` prop yet and the `data-testid` attributes don't exist. If they pass, something is wrong.

---

## Task 2: Implement `navItems` prop in AppHeader

**Files:**
- Modify: `app/layouts/components/app-header.tsx`

- [ ] **Step 1: Replace the entire file with the updated implementation**

```tsx
import type { ReactNode } from "react";
import { useFetcher, useRouteLoaderData } from "react-router";

interface AppHeaderProps {
  navItems?: ReactNode;
  children?: ReactNode;
}

interface RootThemeData {
  theme: "light" | "dark";
  appTheme: "schedully-light" | "schedully-dark";
}

export function AppHeader({ navItems, children }: AppHeaderProps) {
  const rootData = useRouteLoaderData("root") as RootThemeData | undefined;
  const themeFetcher = useFetcher<RootThemeData>();
  const optimisticTheme = themeFetcher.formData?.get("theme");

  const activeTheme =
    optimisticTheme === "dark" || optimisticTheme === "light"
      ? optimisticTheme
      : (rootData?.theme ?? "light");

  const isDarkMode = activeTheme === "dark";

  const toggleTheme = () => {
    const formData = new FormData();
    formData.set("theme", isDarkMode ? "light" : "dark");
    themeFetcher.submit(formData, {
      method: "post",
      action: "/theme",
    });
  };

  const ThemeToggle = (
    <label className="swap swap-rotate btn btn-ghost" aria-label="Cambiar tema">
      <input type="checkbox" checked={isDarkMode} onChange={toggleTheme} />
      {isDarkMode ? (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
          <path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008" />
        </svg>
      ) : (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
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
  );

  return (
    <header className="navbar bg-base-200 border-b border-base-content/20 px-5 py-2">
      <div className="flex w-full items-center justify-between gap-4">
        {navItems && (
          <div className="dropdown md:hidden">
            <button
              type="button"
              tabIndex={0}
              className="btn btn-ghost btn-circle"
              aria-label="Abrir menu"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                <path d="M4 6l16 0" />
                <path d="M4 12l16 0" />
                <path d="M4 18l16 0" />
              </svg>
            </button>
            <div
              tabIndex={0}
              data-testid="mobile-nav"
              className="dropdown-content z-50 mt-3 w-48 rounded-box border border-base-300 bg-base-100 p-2 shadow flex flex-col gap-1"
            >
              {navItems}
            </div>
          </div>
        )}

        <a
          href="/"
          className="mx-auto flex items-center gap-3 md:mx-0"
          aria-label="Schedully home"
        >
          <img
            src="/schedully_only_logo.png"
            alt="Schedully"
            className="h-10 w-auto md:hidden"
          />
          <img
            src="/schedully_logo.png"
            alt="Schedully"
            className="hidden h-10 w-auto md:block"
          />
        </a>

        {navItems && (
          <div
            data-testid="desktop-nav"
            className="hidden md:flex items-center gap-1"
          >
            {navItems}
          </div>
        )}

        <div className="flex items-center gap-2 sm:gap-4">
          {children}
          {ThemeToggle}
        </div>
      </div>
    </header>
  );
}
```

- [ ] **Step 2: Run tests to verify they pass**

```bash
npx vitest run app/tests/app-header.test.ts
```

Expected: all 6 tests PASS.

- [ ] **Step 3: Run full test suite to check for regressions**

```bash
npx vitest run
```

Expected: all existing tests pass.

- [ ] **Step 4: Commit**

```bash
git add app/layouts/components/app-header.tsx app/tests/app-header.test.ts
git commit -m "feat(header): add navItems prop for mobile hamburger and desktop nav"
```

---

## Task 3: Update PrivateLayout to use the new prop

**Files:**
- Modify: `app/layouts/private-layout/private-layout.tsx`

- [ ] **Step 1: Replace the AppHeader usage in private-layout.tsx**

Replace the entire `<AppHeader>...</AppHeader>` block (lines 23–67) with:

```tsx
<AppHeader
  navItems={
    <>
      <NavLink
        to={`/${maybeProgramId}`}
        end
        className={({ isActive }) =>
          isActive ? "btn btn-soft btn-primary" : "btn btn-ghost"
        }
      >
        Horario
      </NavLink>
      <NavLink
        to={`/${maybeProgramId}/history`}
        className={({ isActive }) =>
          isActive ? "btn btn-soft btn-primary" : "btn btn-ghost"
        }
      >
        Historial
      </NavLink>
    </>
  }
>
  <div className="dropdown dropdown-end">
    <button type="button" tabIndex={0} className="btn btn-ghost gap-2">
      <div className="avatar avatar-placeholder">
        <div className="bg-primary text-primary-content w-8 rounded-full text-xs">
          <span>{initials}</span>
        </div>
      </div>
      <span className="hidden md:inline">{displayName}</span>▾
    </button>
    <ul
      tabIndex={-1}
      className="menu dropdown-content bg-base-100 rounded-box z-20 w-60 p-2 shadow-sm border border-base-content/20"
    >
      <li>
        <Form method="post" action="/logout">
          <button type="submit">Cerrar sesion</button>
        </Form>
      </li>
    </ul>
  </div>
</AppHeader>
```

Also remove the unused `location` import and the `useLocation` call if they are no longer needed — check whether `useLocation` is used anywhere else in the file first.

- [ ] **Step 2: Run the full test suite**

```bash
npx vitest run
```

Expected: all tests pass.

- [ ] **Step 3: Commit**

```bash
git add app/layouts/private-layout/private-layout.tsx
git commit -m "feat(header): move nav links to navItems slot, session stays always-visible"
```
