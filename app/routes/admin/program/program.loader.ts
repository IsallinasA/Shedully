import { redirect } from "react-router";

import { getDataAdapter } from "~/domain/data";
import { requirePrivateRouteSession } from "~/layouts/private-layout/private-layout.utils";
import { buildPensumEditablePayload } from "./program.utils";

type LoaderArgs = { request: Request };

export async function loader({ request }: LoaderArgs) {
  const sessionUser = await requirePrivateRouteSession(request);
  if (!sessionUser?.isAdmin) {
    return redirect("/login");
  }

  const adapter = getDataAdapter();
  const currentProgram = await adapter.getProgram(sessionUser.programId);

  return {
    sessionUser,
    pensumJson: currentProgram
      ? JSON.stringify(buildPensumEditablePayload(currentProgram), null, 2)
      : "",
  };
}
