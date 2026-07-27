import { describe, it, expect, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import * as React from "react";

import { ErrorBoundary, loader } from "../root";
import type { Route } from "../+types/root";

describe("root.tsx", () => {
  afterEach(() => {
    // Clear the DOM between tests
    document.body.innerHTML = "";
  });

  describe("ErrorBoundary", () => {
    it("should render error UI with heading and description", () => {
      const mockError = new Error("Test error message");

      const element = React.createElement(ErrorBoundary, {
        error: mockError,
        params: {},
      } as Route.ErrorBoundaryProps);
      render(element);

      // In development mode, the actual error message is shown instead of the default message
      expect(screen.getByText("Ups!")).toBeDefined();
    });

    it("should render main element with correct styling", () => {
      const mockError = new Error("Test error");

      const element = React.createElement(ErrorBoundary, {
        error: mockError,
        params: {},
      } as Route.ErrorBoundaryProps);
      const { container } = render(element);

      const main = container.querySelector("main");
      expect(main).toBeDefined();
      expect(main?.className).toContain("min-h-screen");
      expect(main?.className).toContain("bg-base-100");
    });

    it("should render card component with error content", () => {
      const mockError = new Error("Test error");

      const element = React.createElement(ErrorBoundary, {
        error: mockError,
        params: {},
      } as Route.ErrorBoundaryProps);
      const { container } = render(element);

      const card = container.querySelector(".card");
      expect(card).toBeDefined();
      expect(card?.className).toContain("card");

      const cardBody = container.querySelector(".card-body");
      expect(cardBody).toBeDefined();
    });
  });

  describe("loader", () => {
    it("should load theme from request and return appTheme property", async () => {
      const mockRequest = new Request("http://localhost/");

      const result = await loader({
        request: mockRequest,
        params: {},
      } as Route.LoaderArgs);

      expect(result).toBeDefined();
      expect(result).toHaveProperty("theme");
      expect(result).toHaveProperty("appTheme");
    });

    it("should return valid appTheme values", async () => {
      const mockRequest = new Request("http://localhost/");

      const result = await loader({
        request: mockRequest,
        params: {},
      } as Route.LoaderArgs);

      const validThemes = ["schedully-light", "schedully-dark"];
      expect(validThemes).toContain(result.appTheme);
    });

    it("should return consistent data type", async () => {
      const mockRequest = new Request("http://localhost/");

      const result = await loader({
        request: mockRequest,
        params: {},
      } as Route.LoaderArgs);

      expect(typeof result.appTheme).toBe("string");
      expect(result.theme).toBeDefined();
    });
  });
});
