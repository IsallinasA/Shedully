import { redirect } from "react-router";
import type { Route } from "./+types/schedule";
import {
  commitSession,
  getSelectedGroupIds,
  getSession,
  setSelectedGroupIds,
} from "~/domain/data/session.server";
import { requirePrivateRouteSession } from "~/layouts/private-layout/private-layout.utils";
import { getDataAdapter } from "~/domain/data";
import { computeRealSemester } from "~/domain/engine/academic-resolver";
import { suggestSchedule } from "~/domain/engine/schedule-optimizer";
import {
  buildScheduleSections,
  canSelectGroup,
  isActionableCourse,
} from "./schedule.utils";

export async function action({ request, params }: Route.ActionArgs) {
  if (!params.programId) {
    throw new Response("La ruta del programa es obligatoria.", { status: 404 });
  }

  const sessionUser = await requirePrivateRouteSession(
    request,
    params.programId,
  );
  if (sessionUser.isAdmin) {
    return redirect("/admin/program");
  }

  const session = await getSession(request);
  const formData = await request.formData();
  const intent = formData.get("intent");
  const adapter = getDataAdapter();
  const existingLiquidation = await adapter.getLiquidatedEnrollment(
    sessionUser.studentId,
    params.programId,
  );

  if (existingLiquidation) {
    const url = new URL(request.url);
    return redirect(url.pathname, {
      headers: { "Set-Cookie": await commitSession(session) },
    });
  }

  if (intent === "pick-group") {
    const courseId = formData.get("courseId");
    const groupId = formData.get("groupId");
    if (
      typeof courseId === "string" &&
      courseId.length > 0 &&
      typeof groupId === "string" &&
      groupId.length > 0
    ) {
      const currentSelected = getSelectedGroupIds(session);
      const allGroups = await adapter.getCourseGroups(params.programId);
      const canSelect = canSelectGroup(
        courseId,
        groupId,
        currentSelected,
        allGroups,
      );
      if (canSelect.ok) {
        setSelectedGroupIds(session, {
          ...currentSelected,
          [courseId]: groupId,
        });
      }
    }
  } else if (intent === "remove-course") {
    const courseId = formData.get("courseId");
    if (typeof courseId === "string" && courseId.length > 0) {
      const current = { ...getSelectedGroupIds(session) };
      delete current[courseId];
      setSelectedGroupIds(session, current);
    }
  } else if (intent === "clear-schedule") {
    setSelectedGroupIds(session, {});
  } else if (intent === "liquidate-schedule") {
    const currentIds = getSelectedGroupIds(session);
    const result = await adapter.liquidateEnrollment({
      studentId: sessionUser.studentId,
      programId: params.programId,
      period: "2026-1",
      selectedGroupIds: currentIds,
    });
    if (result.ok) {
      setSelectedGroupIds(session, {});
    }
  } else if (intent === "suggest-schedule") {
    const mode = formData.get("mode");
    if (mode === "full" || mode === "fill") {
      const [student, program, allGroups, courses] = await Promise.all([
        adapter.getStudent(sessionUser.studentId),
        adapter.getProgram(params.programId),
        adapter.getCourseGroups(params.programId),
        adapter.getCourses(params.programId),
      ]);

      if (student && program) {
        const realSemester = computeRealSemester(student, program);
        const curriculumSections = buildScheduleSections(
          student,
          program,
          courses,
          realSemester,
        );
        const availableCourses = curriculumSections.flatMap((section) =>
          section.lines.flatMap((line) =>
            line.courses.filter(isActionableCourse),
          ),
        );

        if (mode === "full") {
          const suggested = suggestSchedule(availableCourses, allGroups);
          setSelectedGroupIds(
            session,
            Object.fromEntries(suggested.map((g) => [g.courseId, g.id])),
          );
        } else {
          const currentIds = getSelectedGroupIds(session);
          const pinnedGroups = allGroups.filter(
            (g) => currentIds[g.courseId] === g.id,
          );
          const unassignedCourses = availableCourses.filter(
            (c) => currentIds[c.course.id] === undefined,
          );
          const suggested = suggestSchedule(
            unassignedCourses,
            allGroups,
            pinnedGroups,
          );
          setSelectedGroupIds(
            session,
            Object.fromEntries(suggested.map((g) => [g.courseId, g.id])),
          );
        }
      }
    }
  }

  const url = new URL(request.url);
  return redirect(url.pathname, {
    headers: { "Set-Cookie": await commitSession(session) },
  });
}
