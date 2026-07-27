import { redirect } from "react-router";

import { getDataAdapter } from "~/domain/data";
import { requirePrivateRouteSession } from "~/layouts/private-layout/private-layout.utils";

type ActionArgs = { request: Request };

export async function action({ request }: ActionArgs) {
  const sessionUser = await requirePrivateRouteSession(request);
  if (!sessionUser?.isAdmin) {
    return redirect("/login");
  }

  const formData = await request.formData();
  const redirectTo = String(formData.get("redirectTo") ?? "/admin/students");
  const intent = formData.get("intent");
  if (intent !== "set-final-grade") {
    return redirect(redirectTo);
  }

  const studentId = String(formData.get("studentId") ?? "");
  const courseId = String(formData.get("courseId") ?? "");
  const rawGrade = formData.get("grade");
  const gradeValue = rawGrade !== null && rawGrade !== "" ? Number(rawGrade) : null;
  if (studentId && courseId && gradeValue !== null && Number.isFinite(gradeValue)) {
    const adapter = getDataAdapter();
    await adapter.assignFinalGrade({
      studentId,
      programId: sessionUser.programId,
      courseId,
      grade: gradeValue,
    });
  }

  return redirect(redirectTo);
}
