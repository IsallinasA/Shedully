---
description: Schedully AI agent best practices
alwaysApply: true
applyTo: "**"
---

# Schedully AI Agent Best Practices

These rules define the default engineering standard for all AI agents working in this repository.

## 1. Core engineering principles

1. Preserve behavior unless the task explicitly requires a change.
2. Prefer small, focused changes over broad refactors.
3. Reuse existing patterns and helpers before adding new abstractions.
4. Keep TypeScript strict and avoid `any`/unsafe assertions.
5. Surface errors explicitly; do not hide failures with silent fallbacks.

## 2. React Router framework rules

1. Follow React Router Framework mode conventions (`app/routes.ts`, route modules, `root.tsx`).
2. Use route-module exports intentionally (`loader`, `action`, `ErrorBoundary`, `headers`, etc.) where relevant.
3. Prefer typed route props (`Route.ComponentProps`, generated `+types`) for route data and params.
4. Keep route boundaries clear: route-level data in route modules, shared UI logic in components/utilities.
5. Do not introduce alternate routing approaches that conflict with current config-based routing.

## 3. Tailwind CSS v4 rules

1. Keep Tailwind configured through CSS-first v4 setup (`@import "tailwindcss";`), not `tailwind.config.js`.
2. Use complete, statically detectable class names; do not build class names dynamically with string fragments.
3. Prefer utility composition and existing project patterns before adding custom CSS.
4. Keep responsive behavior explicit using responsive variants (`sm:`, `md:`, `lg:`, etc.).

## 4. daisyUI v5 rules

1. Keep daisyUI configured in CSS via `@plugin "daisyui"` and use official v5 class names only.
2. Prefer daisyUI semantic colors (`primary`, `base-100`, `base-content`, etc.) over hardcoded color scales for themed UI.
3. Use Tailwind utilities for layout/spacing refinements, and use `!` overrides only as a last resort.
4. Build with component classes first (`btn`, `card`, `input`, `table`, etc.), then add minimal utility classes.
5. Respect existing theme strategy and avoid ad-hoc theme forcing unless required by task scope.

## 5. UI consistency and accessibility

1. Keep visual language consistent (spacing, sizing, typography, interaction states).
2. Ensure keyboard accessibility, focus visibility, and semantic HTML for interactive elements.
3. Preserve readability/contrast across themes and states.
4. Favor reusable UI patterns over one-off styling.

## 6. Quality gate before finishing

1. Confirm changed behavior matches the request exactly.
2. Ensure no unrelated files or patterns were altered unnecessarily.
3. Keep docs aligned when conventions or behavior change.
4. Leave the codebase in a clean, understandable state for the next contributor.
