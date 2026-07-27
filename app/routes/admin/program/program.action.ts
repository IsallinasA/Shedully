import { redirect } from "react-router";

import { getDataAdapter } from "~/domain/data";
import { requirePrivateRouteSession } from "~/layouts/private-layout/private-layout.utils";
import { parsePensumImportJson } from "../import/import.utils";

type ActionArgs = { request: Request };

export async function action({ request }: ActionArgs) {
  const sessionUser = await requirePrivateRouteSession(request);
  if (!sessionUser?.isAdmin) {
    return redirect("/login");
  }

  const formData = await request.formData();
  const redirectTo = String(formData.get("redirectTo") ?? "/admin/program");
  const intent = formData.get("intent");
  if (intent !== "save-pensum-json") {
    return redirect(redirectTo);
  }

  const pensumJson = String(formData.get("pensumJson") ?? "");
  if (pensumJson) {
    const parsed = parsePensumImportJson(pensumJson, sessionUser.programId);
    if (parsed.ok) {
      const adapter = getDataAdapter();
      await adapter.importProgramPensum(parsed.program);
    }
  }

  return redirect(redirectTo);
}
