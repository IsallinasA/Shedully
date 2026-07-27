import { redirect } from "react-router";

import { getSessionUser } from "~/domain/data/session.server";

export async function requirePrivateRouteSession(
  request: Request,
  programId?: string,
) {
  const sessionUser = await getSessionUser(request);
  if (!sessionUser) {
    const currentUrl = new URL(request.url);
    const redirectTo = `${currentUrl.pathname}${currentUrl.search}`;
    throw redirect(`/login?redirectTo=${encodeURIComponent(redirectTo)}`);
  }

  if (programId && sessionUser.programId !== programId) {
    throw redirect(`/${sessionUser.programId}`);
  }

  return sessionUser;
}
