import type { Route } from "./+types/private-layout";
import { requirePrivateRouteSession } from "./private-layout.utils";

export async function loader({ request, params }: Route.LoaderArgs) {
  const sessionUser = await requirePrivateRouteSession(
    request,
    params.programId,
  );
  return { sessionUser };
}
