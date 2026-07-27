import { redirect } from "react-router";

import { getDataAdapter } from "~/domain/data";
import { requirePrivateRouteSession } from "~/layouts/private-layout/private-layout.utils";

type LoaderArgs = { request: Request };

export async function loader({ request }: LoaderArgs) {
  const sessionUser = await requirePrivateRouteSession(request);
  if (!sessionUser?.isAdmin) {
    return redirect("/login");
  }

  const adapter = getDataAdapter();
  const url = new URL(request.url);
  const query = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
  const [enrollments, courses] = await Promise.all([
    adapter.listLiquidatedEnrollments(sessionUser.programId),
    adapter.getCourses(sessionUser.programId),
  ]);
  const programStudents = await adapter.listStudentsByProgram(sessionUser.programId);

  const studentsById = new Map(
    programStudents.map((student) => [student.id, student.fullName]),
  );
  const courseNameById = new Map(courses.map((course) => [course.id, course.name]));
  const enrollmentCountByStudent = new Map<string, number>();
  for (const enrollment of enrollments) {
    enrollmentCountByStudent.set(
      enrollment.studentId,
      (enrollmentCountByStudent.get(enrollment.studentId) ?? 0) + 1,
    );
  }
  const roster = programStudents
    .filter((student) => {
      if (!query) return true;
      const haystack = `${student.id} ${student.fullName}`.toLowerCase();
      return haystack.includes(query);
    })
    .map((student) => ({
      id: student.id,
      fullName: student.fullName,
      approvedCredits: student.approvedCredits,
      liquidations: enrollmentCountByStudent.get(student.id) ?? 0,
    }));

  return {
    sessionUser,
    query,
    roster,
    enrollments: enrollments.map((enrollment) => ({
      ...enrollment,
      studentName: studentsById.get(enrollment.studentId) ?? enrollment.studentId,
      selections: enrollment.selections.map((selection) => ({
        ...selection,
        courseName:
          courseNameById.get(selection.courseId) ?? `Curso ${selection.courseId}`,
      })),
    })),
  };
}
