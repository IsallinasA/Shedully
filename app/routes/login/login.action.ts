import { redirect } from "react-router";

import type { Route } from "./+types/login";
import { getDataAdapter } from "~/domain/data";
import {
  commitSession,
  getPostLoginRedirectPath,
  getSession,
  setSessionUser,
} from "~/domain/data/session.server";
import {
  getSafeRedirectPath,
  parseLoginSubmission,
  resolveLoginIdentity,
} from "./login.utils";

interface ActionData {
  error: string;
  studentId: string;
  programId: string;
  isAdmin: boolean;
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const studentId = String(formData.get("studentId") ?? "");
  const programId = String(formData.get("programId") ?? "");
  const isAdmin = formData.get("isAdmin") === "on";
  const callbackPath = getSafeRedirectPath(
    new URL(request.url).searchParams.get("redirectTo"),
  );

  let submission;
  try {
    submission = parseLoginSubmission({
      studentId,
      programId,
      isAdmin,
    });
  } catch (error) {
    if (error instanceof Error) {
      return {
        error: error.message,
        studentId,
        programId,
        isAdmin,
      } satisfies ActionData;
    }
    throw error;
  }

  const adapter = getDataAdapter();
  const [student, careerAdmin] = await Promise.all([
    submission.isAdmin ? Promise.resolve(null) : adapter.getStudent(submission.studentId),
    submission.isAdmin
      ? adapter.getCareerAdmin(submission.studentId, submission.programId)
      : Promise.resolve(null),
  ]);

  const resolvedIdentity = resolveLoginIdentity(submission, student, careerAdmin);
  if ("error" in resolvedIdentity) {
    return {
      error: resolvedIdentity.error,
      studentId: submission.studentId,
      programId: submission.programId,
      isAdmin: submission.isAdmin,
    } satisfies ActionData;
  }

  const session = await getSession(request);
  setSessionUser(session, resolvedIdentity.sessionUser);

  const postLoginRedirect =
    callbackPath ?? getPostLoginRedirectPath(submission);

  return redirect(postLoginRedirect, {
    headers: {
      "Set-Cookie": await commitSession(session),
    },
  });
}
