import type { ReactNode } from "react";
import { Link, useFetcher, useRouteLoaderData } from "react-router";

interface AppHeaderProps {
  navItems?: ReactNode;
  children?: ReactNode;
}

interface RootThemeData {
  theme: "light" | "dark";
  appTheme: "schedully-light" | "schedully-dark";
}

export function AppHeader({ navItems, children }: AppHeaderProps) {
  const rootData = useRouteLoaderData("root") as RootThemeData | undefined;
  const themeFetcher = useFetcher<RootThemeData>();
  const optimisticTheme = themeFetcher.formData?.get("theme");

  const activeTheme =
    optimisticTheme === "dark" || optimisticTheme === "light"
      ? optimisticTheme
      : (rootData?.theme ?? "light");

  const isDarkMode = activeTheme === "dark";

  const toggleTheme = () => {
    const formData = new FormData();
    formData.set("theme", isDarkMode ? "light" : "dark");
    themeFetcher.submit(formData, {
      method: "post",
      action: "/theme",
    });
  };

  const ThemeToggle = (
    <label className="swap swap-rotate btn btn-ghost" aria-label="Cambiar tema">
      <input type="checkbox" checked={isDarkMode} onChange={toggleTheme} />
      {isDarkMode ? (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
          <path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008" />
        </svg>
      ) : (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
          <path d="M14.828 14.828a4 4 0 1 0 -5.656 -5.656a4 4 0 0 0 5.656 5.656" />
          <path d="M6.343 17.657l-1.414 1.414" />
          <path d="M6.343 6.343l-1.414 -1.414" />
          <path d="M17.657 6.343l1.414 -1.414" />
          <path d="M17.657 17.657l1.414 1.414" />
          <path d="M4 12h-2" />
          <path d="M12 4v-2" />
          <path d="M20 12h2" />
          <path d="M12 20v2" />
        </svg>
      )}
    </label>
  );

  return (
    <header className="navbar bg-base-200 border-b border-base-content/20 px-5 py-2">
      <div className="flex w-full items-center justify-between gap-4">
        {navItems && (
          <div className="dropdown md:hidden">
            <button
              type="button"
              tabIndex={0}
              className="btn btn-ghost btn-circle"
              aria-label="Abrir menu"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                <path d="M4 6l16 0" />
                <path d="M4 12l16 0" />
                <path d="M4 18l16 0" />
              </svg>
            </button>
            <div
              tabIndex={0}
              data-testid="mobile-nav"
              className="dropdown-content z-50 mt-3 w-48 rounded-box border border-base-300 bg-base-100 p-2 shadow flex flex-col gap-1 [&>*]:justify-start"
              onClick={() => (document.activeElement as HTMLElement)?.blur()}
            >
              {navItems}
            </div>
          </div>
        )}

        <Link
          to="/"
          className="flex h-full items-center gap-3 flex-wrap"
          aria-label="Schedully home"
        >
          <img
            src="/schedully_only_logo.png"
            alt="Schedully"
            className="h-10 w-auto md:hidden"
          />
          <img
            src="/schedully_logo.png"
            alt="Schedully"
            className="hidden h-10 w-auto md:block"
          />
          <span className="badge badge-sm badge-neutral w-auto md:block hidden">
            PRE-ALPHA
          </span>
        </Link>

        {navItems && (
          <div
            data-testid="desktop-nav"
            className="hidden md:flex items-center gap-1"
          >
            {navItems}
          </div>
        )}

        <div className="flex items-center gap-2 sm:gap-4">
          {ThemeToggle}
          {children}
        </div>
      </div>
    </header>
  );
}
