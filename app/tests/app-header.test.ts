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
  Link: ({ to, children, ...props }: { to: string; children: React.ReactNode; [key: string]: unknown }) =>
    React.createElement("a", { href: to, ...props }, children),
}));

import { AppHeader } from "../layouts/components/app-header";

describe("AppHeader", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("renders hamburger button when navItems is provided", () => {
    const navItems = React.createElement("span", null, "Horario");
    render(React.createElement(AppHeader, { navItems }));
    screen.getByRole("button", { name: "Abrir menu" });
  });

  it("does not render hamburger button when navItems is not provided", () => {
    render(React.createElement(AppHeader, null));
    expect(screen.queryByRole("button", { name: "Abrir menu" })).toBeNull();
  });

  it("renders navItems inside the mobile dropdown", () => {
    const navItems = React.createElement("span", null, "Horario");
    render(React.createElement(AppHeader, { navItems }));
    const mobileDropdown = screen.getByTestId("mobile-nav");
    expect(mobileDropdown.textContent).toContain("Horario");
  });

  it("renders navItems inside the desktop nav container", () => {
    const navItems = React.createElement("span", null, "Historial");
    render(React.createElement(AppHeader, { navItems }));
    const desktopNav = screen.getByTestId("desktop-nav");
    expect(desktopNav.textContent).toContain("Historial");
  });

  it("always renders children in the right-side group regardless of navItems", () => {
    const child = React.createElement("span", { "data-testid": "session" }, "Franklin");
    render(React.createElement(AppHeader, null, child));
    screen.getByTestId("session");
  });

  it("renders children alongside navItems when both provided", () => {
    const navItems = React.createElement("span", null, "Horario");
    const child = React.createElement("span", { "data-testid": "session" }, "Franklin");
    render(React.createElement(AppHeader, { navItems }, child));
    screen.getByRole("button", { name: "Abrir menu" });
    screen.getByTestId("session");
  });
});
