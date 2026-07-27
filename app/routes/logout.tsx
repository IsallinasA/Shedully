import { redirect } from "react-router";

import type { Route } from "./+types/logout";
import { destroySession, getSession } from "~/domain/data/session.server";

export async function loader({ request }: Route.LoaderArgs) {
  const session = await getSession(request);
  return redirect("/login", {
    headers: {
      "Set-Cookie": await destroySession(session),
    },
  });
}

export async function action({ request }: Route.ActionArgs) {
  const session = await getSession(request);
  return redirect("/login", {
    headers: {
      "Set-Cookie": await destroySession(session),
    },
  });
}

export default function Logout() {
  return null;
}
