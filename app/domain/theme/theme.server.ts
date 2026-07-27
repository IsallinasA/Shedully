import { createCookie } from "react-router";

export type Theme = "light" | "dark";
export type AppTheme = "schedully-light" | "schedully-dark";

const THEME_COOKIE_KEY = "schedully-theme";

const themeCookie = createCookie(THEME_COOKIE_KEY, {
  path: "/",
  sameSite: "lax",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  maxAge: 60 * 60 * 24 * 365,
});

function parseTheme(value: unknown): Theme {
  return value === "dark" ? "dark" : "light";
}

export function toAppTheme(theme: Theme): AppTheme {
  return theme === "dark" ? "schedully-dark" : "schedully-light";
}

export async function getThemeFromRequest(request: Request): Promise<Theme> {
  const cookieHeader = request.headers.get("Cookie");
  const parsed = await themeCookie.parse(cookieHeader);
  return parseTheme(parsed);
}

export async function commitTheme(theme: Theme): Promise<string> {
  return themeCookie.serialize(theme);
}
