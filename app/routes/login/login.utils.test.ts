import { describe, expect, it } from "vitest";

import type { CareerAdmin, Student } from "~/domain/types";
import { resolveLoginIdentity } from "./login.utils";

const baseStudent: Student = {
  id: "20201234",
  fullName: "Sofia Ramirez",
  programId: "cs-ai",
  approvedCredits: 0,
  academicHistory: [],
};

const baseAdmin: CareerAdmin = {
  id: "admin-cs-1",
  fullName: "Ana Admin",
  programId: "cs-ai",
};

describe("resolveLoginIdentity", () => {
  it("returns a student session payload when student belongs to selected program", () => {
    const result = resolveLoginIdentity(
      { studentId: "20201234", programId: "cs-ai", isAdmin: false },
      baseStudent,
      null,
    );

    expect(result).toEqual({
      sessionUser: {
        studentId: "20201234",
        programId: "cs-ai",
        isAdmin: false,
        name: "Sofia Ramirez",
      },
    });
  });

  it("returns an error when a student exists but belongs to another program", () => {
    const result = resolveLoginIdentity(
      { studentId: "20201234", programId: "matematicas", isAdmin: false },
      baseStudent,
      null,
    );

    expect(result).toEqual({
      error:
        "El estudiante no pertenece al programa seleccionado para esta sesion.",
    });
  });

  it("returns an error when admin login is requested but admin is missing", () => {
    const result = resolveLoginIdentity(
      { studentId: "admin-cs-1", programId: "cs-ai", isAdmin: true },
      null,
      null,
    );

    expect(result).toEqual({
      error:
        "No se encontro un administrador de carrera para ese codigo y programa.",
    });
  });

  it("returns an admin session payload when admin belongs to selected program", () => {
    const result = resolveLoginIdentity(
      { studentId: "admin-cs-1", programId: "cs-ai", isAdmin: true },
      null,
      baseAdmin,
    );

    expect(result).toEqual({
      sessionUser: {
        studentId: "admin-cs-1",
        programId: "cs-ai",
        isAdmin: true,
        name: "Ana Admin",
      },
    });
  });
});
