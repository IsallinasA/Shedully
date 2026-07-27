import { redirect } from "react-router";
import type { Route } from "./+types/history";
import { getDataAdapter } from "~/domain/data";
import { computeRealSemester } from "~/domain/engine/academic-resolver";
import { buildHistoryView } from "~/domain/engine/history-resolver";
import { requirePrivateRouteSession } from "~/layouts/private-layout/private-layout.utils";

export async function loader({ request, params }: Route.LoaderArgs) {
  if (!params.programId) {
    throw new Response("La ruta del programa es obligatoria.", { status: 404 });
  }

  const sessionUser = await requirePrivateRouteSession(
    request,
    params.programId,
  );
  if (sessionUser.isAdmin) {
    throw redirect("/admin/program");
  }

  const adapter = getDataAdapter();
  const [student, program, courses, liquidatedEnrollment] = await Promise.all([
    adapter.getStudent(sessionUser.studentId),
    adapter.getProgram(params.programId),
    adapter.getCourses(params.programId),
    adapter.getLiquidatedEnrollment(sessionUser.studentId, params.programId),
  ]);

  if (!student || !program) {
    throw new Response("No encontrado", { status: 404 });
  }

  const realSemester = computeRealSemester(student, program);
  const finalGradeByCourseId = new Map<string, number>();
  for (const selection of liquidatedEnrollment?.selections ?? []) {
    if (typeof selection.finalGrade === "number") {
      finalGradeByCourseId.set(selection.courseId, selection.finalGrade);
    }
  }

  const historyView = buildHistoryView(
    student,
    program,
    courses,
    finalGradeByCourseId,
  );

  return {
    historyView,
    programName: program.name,
    realSemester,
    totalSemesters: program.creditsBySemester.length,
  };
}
