import * as React from "react";

import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
} from "react-router";

import { getThemeFromRequest, toAppTheme } from "~/domain/theme/theme.server";
import type { Route } from "./+types/root";
import "./app.css";

export const links: Route.LinksFunction = () => [];

export async function loader({ request }: Route.LoaderArgs) {
  const theme = await getThemeFromRequest(request);

  return {
    theme,
    appTheme: toAppTheme(theme),
  };
}

export function Layout({ children }: { children: React.ReactNode }) {
  const rootData = useRouteLoaderData("root") as
    | { appTheme: "schedully-light" | "schedully-dark" }
    | undefined;

  return (
    <html
      lang="es"
      data-theme={rootData?.appTheme ?? "schedully-light"}
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Ups!";
  let details = "Ocurrio un error inesperado.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404
        ? "No se encontro la pagina solicitada."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="min-h-screen bg-base-100 p-4 md:p-8">
      <div className="max-w-4xl mx-auto card bg-base-200 border border-base-content/20 shadow-sm">
        <div className="card-body gap-4">
          <h1 className="card-title text-2xl">{message}</h1>
          <p className="text-base-content/80">{details}</p>
          {stack && (
            <pre className="w-full p-4 overflow-x-auto rounded-box bg-base-300 border border-base-content/20 text-xs">
              <code>{stack}</code>
            </pre>
          )}
        </div>
      </div>
    </main>
  );
}
