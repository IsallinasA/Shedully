import { describe, expect, it, vi } from "vitest";

import { requirePrivateRouteSession } from "./private-layout.utils";

const { mockGetSessionUser } = vi.hoisted(() => ({
  mockGetSessionUser: vi.fn(),
}));

vi.mock("~/domain/data/session.server", () => ({
  getSessionUser: mockGetSessionUser,
}));

describe("requirePrivateRouteSession", () => {
  it("redirects to login when no session exists", async () => {
    mockGetSessionUser.mockResolvedValueOnce(null);

    const request = new Request("http://localhost/cs-ai");

    await expect(requirePrivateRouteSession(request, "cs-ai")).rejects.toMatchObject(
      {
        status: 302,
      },
    );
  });

  it("redirects an admin to their own program when trying to access another program", async () => {
    mockGetSessionUser.mockResolvedValueOnce({
      studentId: "admin-cs-1",
      programId: "cs-ai",
      isAdmin: true,
      name: "Ana Admin",
    });

    const request = new Request("http://localhost/matematicas");

    try {
      await requirePrivateRouteSession(request, "matematicas");
      throw new Error("expected redirect");
    } catch (error) {
      expect(error).toBeInstanceOf(Response);
      if (error instanceof Response) {
        expect(error.status).toBe(302);
        expect(error.headers.get("Location")).toBe("/cs-ai");
      }
    }
  });
});
