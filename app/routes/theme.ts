import type { Route } from "./+types/theme";
import { commitTheme, toAppTheme } from "~/domain/theme/theme.server";

export function loader() {
  throw new Response("Método no permitido", { status: 405 });
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const nextTheme = formData.get("theme") === "dark" ? "dark" : "light";

  return new Response(
    JSON.stringify({
      theme: nextTheme,
      appTheme: toAppTheme(nextTheme),
    }),
    {
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": await commitTheme(nextTheme),
      },
    },
  );
}

export default function ThemeActionRoute() {
  return null;
}
