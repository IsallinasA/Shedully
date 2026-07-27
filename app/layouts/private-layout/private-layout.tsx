import { Form, NavLink, Outlet, useLocation } from "react-router";
import type { Route } from "./+types/private-layout";
import { AppHeader } from "~/layouts/components/app-header";

export { loader } from "./private-layout.loader";

export default function PrivateLayout({ loaderData }: Route.ComponentProps) {
  const { sessionUser } = loaderData;
  const location = useLocation();

  const programMatch = location.pathname.match(/^\/([^/]+)(?:\/|$)/);
  const maybeProgramId = programMatch?.[1] ?? "";
  const displayName = sessionUser.name.trim() || "Usuario";
  const initials =
    displayName
      .split(/\s+/)
      .map((part: string) => part[0]?.toUpperCase() ?? "")
      .join("")
      .slice(0, 2) || "US";

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader
        navItems={
          sessionUser.isAdmin ? (
            <>
              <NavLink
                to="/admin/program"
                className={({ isActive }) =>
                  isActive ? "btn btn-soft btn-primary" : "btn btn-ghost"
                }
              >
                Programa
              </NavLink>
              <NavLink
                to="/admin/students"
                className={({ isActive }) =>
                  isActive ? "btn btn-soft btn-primary" : "btn btn-ghost"
                }
              >
                Estudiantes
              </NavLink>
              <NavLink
                to="/admin/import"
                className={({ isActive }) =>
                  isActive ? "btn btn-soft btn-primary" : "btn btn-ghost"
                }
              >
                Importar
              </NavLink>
            </>
          ) : (
            <>
              <NavLink
                to={`/${maybeProgramId}`}
                end
                className={({ isActive }) =>
                  isActive ? "btn btn-soft btn-primary" : "btn btn-ghost"
                }
              >
                Horario
              </NavLink>
              <NavLink
                to={`/${maybeProgramId}/history`}
                className={({ isActive }) =>
                  isActive ? "btn btn-soft btn-primary" : "btn btn-ghost"
                }
              >
                Historial
              </NavLink>
            </>
          )
        }
      >
        <div className="dropdown dropdown-end">
          <button type="button" tabIndex={0} className="btn btn-ghost gap-2">
            <div className="avatar avatar-placeholder">
              <div className="bg-primary text-primary-content w-8 rounded-full text-xs">
                <span>{initials}</span>
              </div>
            </div>
            <span className="hidden md:inline">{displayName}</span>▾
          </button>
          <Form
            id="logout-form"
            method="post"
            action="/logout"
            className="hidden"
          />
          <ul
            tabIndex={-1}
            className="menu dropdown-content bg-base-100 rounded-box z-20 w-60 p-2 shadow-sm border border-base-content/20"
          >
            <li>
              <button
                type="submit"
                form="logout-form"
                className="w-full text-left"
              >
                Cerrar sesion
              </button>
            </li>
          </ul>
        </div>
      </AppHeader>

      <div className="flex flex-1 justify-center">
        <Outlet />
      </div>
    </div>
  );
}
