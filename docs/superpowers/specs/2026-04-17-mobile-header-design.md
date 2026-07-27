# Mobile-Responsive Header Design

**Date:** 2026-04-17
**Status:** Approved

## Problem

The `AppHeader` component receives nav links and the session dropdown together as a single `children` prop. On mobile both items render inline in the right side of the header, which is crowded and unreadable. There is no way to route some children into the hamburger menu while keeping others always visible.

## Goal

- Nav links (Horario, Historial) go inside the hamburger drawer on mobile and render inline on desktop.
- Session dropdown and theme toggle are always visible on the right side regardless of breakpoint.
- The hamburger only appears when there are nav items to show (public layout stays clean).

## Approved Layout

| Element | Mobile | Desktop |
|---|---|---|
| Hamburger ☰ | visible, left | hidden |
| Logo | icon only, center | icon + wordmark, left |
| Nav links | inside ☰ drawer | inline between logo and right items |
| Session dropdown | always visible, right | always visible, right |
| Theme toggle | always visible, right | always visible, right |

## Component API Change — `AppHeader`

Add a `navItems?: ReactNode` prop alongside the existing `children` prop.

```tsx
interface AppHeaderProps {
  navItems?: ReactNode;   // nav links — hamburger on mobile, inline on desktop
  children?: ReactNode;  // always-visible right items (session, etc.)
}
```

- The hamburger `<div class="dropdown">` renders only when `navItems` is provided.
- On mobile the hamburger dropdown renders `navItems` as its content.
- On desktop `navItems` renders inline in a `flex` row between the logo and the right-side group.

## Changes Per File

### `app/layouts/components/app-header.tsx`

- Add `navItems` to `AppHeaderProps`.
- Wrap the existing hamburger block in `{navItems && ...}` so it only shows when there are nav items.
- Replace the hardcoded `<li><a href="/">Inicio</a></li>` in the dropdown with `{navItems}`.
- Add a desktop-only `<div class="hidden md:flex ...">` after the logo that renders `{navItems}` inline.
- Remove the `md:hidden` nav inside the existing hamburger that was meant for desktop (it was vestigial).

### `app/layouts/private-layout/private-layout.tsx`

- Extract the two `NavLink` items into a `navItems` JSX value and pass it via the new prop.
- Keep the session `<li className="dropdown dropdown-end">` block in `children`.
- Remove the `<nav className="menu menu-horizontal ...">` wrapper since `AppHeader` now handles the layout context.

### `app/layouts/public-layout/public-layout.tsx`

- No changes. Login button stays in `children`, no `navItems` passed, no hamburger rendered.

## Behaviour Notes

- Clicking a nav link inside the hamburger drawer will navigate and naturally collapse the DaisyUI dropdown (focus leaves the element).
- No JavaScript state is needed to open/close the drawer; DaisyUI's `dropdown` + `tabIndex` pattern handles it.
- The logo continues to show icon-only on mobile (`md:hidden`) and full logo on desktop (`hidden md:block`).
