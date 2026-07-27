import { redirect } from "react-router";

import { getDataAdapter } from "~/domain/data";
import { requirePrivateRouteSession } from "~/layouts/private-layout/private-layout.utils";
import { parsePensumImportJson } from "./import.utils";

type ActionArgs = { request: Request };

export async function action({ request }: ActionArgs) {
  const sessionUser = await requirePrivateRouteSession(request);
  if (!sessionUser?.isAdmin) {
    return redirect("/login");
  }

  const formData = await request.formData();
  const intent = formData.get("intent");
  const redirectTo = String(formData.get("redirectTo") ?? "/admin/import");
  const adapter = getDataAdapter();

  if (intent === "import-pensum") {
    const file = formData.get("pensumFile");
    if (file instanceof File) {
      if (!file.name.toLowerCase().endsWith(".json")) {
        return redirect(redirectTo);
      }
      const content = await file.text();
      const parsed = parsePensumImportJson(content, sessionUser.programId);
      if (parsed.ok) {
        await adapter.importProgramPensum(parsed.program);
      }
    }
  } else if (intent === "save-pensum-json") {
    const pensumJson = String(formData.get("pensumJson") ?? "");
    if (pensumJson) {
      const parsed = parsePensumImportJson(pensumJson, sessionUser.programId);
      if (parsed.ok) {
        await adapter.importProgramPensum(parsed.program);
      }
    }
  }

  return redirect(redirectTo);
}
