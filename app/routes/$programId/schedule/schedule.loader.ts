import { data, redirect } from "react-router";
import type { Route } from "./+types/schedule";
import { getDataAdapter } from "~/domain/data";
import {
  commitSession,
  getSelectedGroupIds,
  getSession,
  setSelectedGroupIds,
} from "~/domain/data/session.server";
import { computeRealSemester } from "~/domain/engine/academic-resolver";
import { detectConflicts } from "~/domain/engine/schedule-optimizer";
import {
  buildScheduleSections,
  isActionableCourse,
  sanitizeSelectedGroupIds,
  sameSelectedGroupIds,
} from "./schedule.utils";
import type { LoaderData } from "./schedule.utils";
import { requirePrivateRouteSession } from "~/layouts/private-layout/private-layout.utils";

function hasPendingFinalGrades(
  liquidatedEnrollment: Awaited<
    ReturnType<ReturnType<typeof getDataAdapter>["getLiquidatedEnrollment"]>
  >,
): boolean {
  if (!liquidatedEnrollment) {
    return false;
  }

  return liquidatedEnrollment.selections.some(
    (selection) => typeof selection.finalGrade !== "number",
  );
}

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

  const session = await getSession(request);
  const adapter = getDataAdapter();
  const [student, program, allGroups, courses, liquidatedEnrollment] =
    await Promise.all([
      adapter.getStudent(sessionUser.studentId),
      adapter.getProgram(params.programId),
      adapter.getCourseGroups(params.programId),
      adapter.getCourses(params.programId),
      adapter.getLiquidatedEnrollment(sessionUser.studentId, params.programId),
    ]);

  if (!student || !program) {
    throw new Response("No encontrado", { status: 404 });
  }

  const realSemester = computeRealSemester(student, program);
  const curriculumSections = buildScheduleSections(
    student,
    program,
    courses,
    realSemester,
  );
  const availableCourses = curriculumSections.flatMap((section) =>
    section.lines.flatMap((line) => line.courses.filter(isActionableCourse)),
  );
  const availableCourseIds = new Set(
    availableCourses.map((entry) => entry.course.id),
  );

  const isLiquidated =
    Boolean(liquidatedEnrollment) || hasPendingFinalGrades(liquidatedEnrollment);
  let selectedGroupIds =
    isLiquidated && liquidatedEnrollment
      ? Object.fromEntries(
          liquidatedEnrollment.selections.map((entry) => [
            entry.courseId,
            entry.groupId,
          ]),
        )
      : getSelectedGroupIds(session);
  let shouldPersistSelection = false;

  const sanitizedSelectedGroupIds = sanitizeSelectedGroupIds(
    selectedGroupIds,
    availableCourseIds,
    allGroups,
  );

  if (!sameSelectedGroupIds(selectedGroupIds, sanitizedSelectedGroupIds)) {
    selectedGroupIds = sanitizedSelectedGroupIds;
    shouldPersistSelection = true;
  }

  if (shouldPersistSelection && !isLiquidated) {
    setSelectedGroupIds(session, selectedGroupIds);
  }

  const groupsByCourseId: Record<string, typeof allGroups> = {};
  for (const group of allGroups) {
    if (!groupsByCourseId[group.courseId]) {
      groupsByCourseId[group.courseId] = [];
    }
    groupsByCourseId[group.courseId].push(group);
  }

  const pickedGroups = [] as typeof allGroups;
  for (const [courseId, groupId] of Object.entries(selectedGroupIds)) {
    const group = allGroups.find(
      (entry) => entry.id === groupId && entry.courseId === courseId,
    );
    if (group && availableCourseIds.has(courseId)) {
      pickedGroups.push(group);
    }
  }

  const conflicts = detectConflicts(pickedGroups);

  const semesterCredits =
    program.creditsBySemester[
      Math.min(realSemester - 1, program.creditsBySemester.length - 1)
    ] ?? 0;

  const loaderData: LoaderData = {
    curriculumSections,
    availableCourses,
    groupsByCourseId,
    selectedGroupIds,
    pickedGroups,
    conflicts,
    semesterCredits,
    isLiquidated,
  };

  if (shouldPersistSelection && !isLiquidated) {
    return data(loaderData, {
      headers: {
        "Set-Cookie": await commitSession(session),
      },
    });
  }

  return loaderData;
}
