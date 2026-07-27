import type { CareerAdmin, SessionUser, Student } from "~/domain/types";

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
    throw new Error("El codigo de estudiante es obligatorio");
  }

  if (!programId) {
    throw new Error("El programa es obligatorio");
  }

  return {
    studentId,
    programId,
    isAdmin: input.isAdmin,
  };
}

export function getSafeRedirectPath(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return null;
  }

  return value;
}

type LoginResolution = { sessionUser: SessionUser } | { error: string };

export function resolveLoginIdentity(
  submission: LoginSubmission,
  student: Student | null,
  careerAdmin: CareerAdmin | null,
): LoginResolution {
  if (submission.isAdmin) {
    if (!careerAdmin || careerAdmin.programId !== submission.programId) {
      return {
        error:
          "No se encontro un administrador de carrera para ese codigo y programa.",
      };
    }

    return {
      sessionUser: {
        studentId: careerAdmin.id,
        programId: careerAdmin.programId,
        isAdmin: true,
        name: careerAdmin.fullName,
      },
    };
  }

  if (!student) {
    return {
      error: "No se encontro el codigo de estudiante en los datos simulados.",
    };
  }

  if (student.programId !== submission.programId) {
    return {
      error:
        "El estudiante no pertenece al programa seleccionado para esta sesion.",
    };
  }

  return {
    sessionUser: {
      studentId: student.id,
      programId: student.programId,
      isAdmin: false,
      name: student.fullName,
    },
  };
}

export function meta() {
  return [
    { title: "Schedully | Ingreso" },
    {
      name: "description",
      content: "Ingresa para acceder a tu panel de inscripcion.",
    },
  ];
}
