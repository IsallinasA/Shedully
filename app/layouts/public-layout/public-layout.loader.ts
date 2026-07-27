import { redirect } from "react-router";

import {
  getSessionUser,
  getPostLoginRedirectPath,
} from "~/domain/data/session.server";
import type { Route } from "./+types/public-layout";

export async function loader({ request }: Route.LoaderArgs) {
  const currentUrl = new URL(request.url);
  const sessionUser = await getSessionUser(request);
  if (sessionUser) {
    return redirect(getPostLoginRedirectPath(sessionUser));
  }

  if (currentUrl.pathname === "/") {
    return redirect("/login");
  }

  return null;
}
