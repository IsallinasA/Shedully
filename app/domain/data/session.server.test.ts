import { describe, expect, it } from "vitest";

import { getPostLoginRedirectPath, parseSessionUser } from "./session.server";

describe("session helpers", () => {
  describe("getPostLoginRedirectPath", () => {
    it("sends admins to /admin/program", () => {
      expect(
        getPostLoginRedirectPath({ isAdmin: true, programId: "cs-ai" }),
      ).toBe("/admin/program");
    });

    it("sends students to their own program path", () => {
      expect(
        getPostLoginRedirectPath({ isAdmin: false, programId: "cs-ai" }),
      ).toBe("/cs-ai");
    });
  });

  describe("parseSessionUser", () => {
    it("returns null for null input", () => {
      expect(parseSessionUser(null)).toBeNull();
    });

    it("returns null for non-object input", () => {
      expect(parseSessionUser("string")).toBeNull();
      expect(parseSessionUser(42)).toBeNull();
      expect(parseSessionUser(true)).toBeNull();
    });

    it("returns null when studentId is missing", () => {
      expect(
        parseSessionUser({ programId: "cs-ai", isAdmin: false, name: "Ana" }),
      ).toBeNull();
    });

    it("returns null when programId is missing", () => {
      expect(
        parseSessionUser({ studentId: "20201234", isAdmin: false, name: "Ana" }),
      ).toBeNull();
    });

    it("returns null when isAdmin is missing", () => {
      expect(
        parseSessionUser({ studentId: "20201234", programId: "cs-ai", name: "Ana" }),
      ).toBeNull();
    });

    it("returns null when name is missing", () => {
      expect(
        parseSessionUser({ studentId: "20201234", programId: "cs-ai", isAdmin: false }),
      ).toBeNull();
    });

    it("returns null when name is not a string", () => {
      expect(
        parseSessionUser({ studentId: "20201234", programId: "cs-ai", isAdmin: false, name: 123 }),
      ).toBeNull();
    });

    it("returns a valid SessionUser when all required fields are present", () => {
      const payload = {
        studentId: "20201234",
        programId: "cs-ai",
        isAdmin: false,
        name: "Ana Garcia",
      };
      expect(parseSessionUser(payload)).toEqual(payload);
    });

    it("returns a valid SessionUser for an admin with a name", () => {
      const payload = {
        studentId: "admin",
        programId: "cs-ai",
        isAdmin: true,
        name: "Administrador",
      };
      expect(parseSessionUser(payload)).toEqual(payload);
    });
  });
});
