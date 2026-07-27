import {
  type RouteConfig,
  index,
  layout,
  route,
} from "@react-router/dev/routes";

export default [
  layout("layouts/public-layout/public-layout.tsx", [
    index("routes/home.tsx"),
    route("login", "routes/login/login.tsx"),
  ]),
  layout("layouts/private-layout/private-layout.tsx", [
    route("admin/program", "routes/admin/program/program.tsx"),
    route("admin/students", "routes/admin/students/students.tsx"),
    route("admin/import", "routes/admin/import/import.tsx"),
    route(":programId", "routes/$programId/schedule/schedule.tsx"),
    route(":programId/history", "routes/$programId/history/history.tsx"),
  ]),
  route("logout", "routes/logout.tsx"),
  route("theme", "routes/theme.ts"),
  route(
    ".well-known/appspecific/com.chrome.devtools.json",
    "routes/chrome-devtools-probe.ts",
  ),
] satisfies RouteConfig;
