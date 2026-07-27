import type { Session } from "react-router";
import { createCookieSessionStorage } from "react-router";

import type { SessionUser } from "../types";

const SESSION_USER_KEY = "sessionUser";

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret && process.env.NODE_ENV === "production") {
  throw new Error(
    "SESSION_SECRET environment variable is required in production",
  );
}

const sessionStorage = createCookieSessionStorage({
  cookie: {
    name: "schedully_session",
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secrets: [sessionSecret ?? "development-secret"],
    secure: process.env.NODE_ENV === "production",
  },
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function getPostLoginRedirectPath(
  user: Pick<SessionUser, "programId" | "isAdmin">,
): string {
  return user.isAdmin ? "/admin/program" : `/${user.programId}`;
}

export function parseSessionUser(value: unknown): SessionUser | null {
  if (!isRecord(value)) {
    return null;
  }

  if (
    typeof value.studentId !== "string" ||
    typeof value.programId !== "string" ||
    typeof value.isAdmin !== "boolean" ||
    typeof value.name !== "string"
  ) {
    return null;
  }

  return {
    studentId: value.studentId,
    programId: value.programId,
    isAdmin: value.isAdmin,
    name: value.name,
  };
}

export async function getSession(request: Request): Promise<Session> {
  return sessionStorage.getSession(request.headers.get("Cookie"));
}

export async function getSessionUser(
  request: Request,
): Promise<SessionUser | null> {
  const session = await getSession(request);
  return parseSessionUser(session.get(SESSION_USER_KEY));
}

export function setSessionUser(session: Session, user: SessionUser): void {
  session.set(SESSION_USER_KEY, user);
}

export function clearSessionUser(session: Session): void {
  session.unset(SESSION_USER_KEY);
}

export async function commitSession(session: Session): Promise<string> {
  return sessionStorage.commitSession(session);
}

export async function destroySession(session: Session): Promise<string> {
  return sessionStorage.destroySession(session);
}

export { sessionStorage };

const SELECTED_GROUP_IDS_KEY = "selectedGroupIds";

export function getSelectedGroupIds(session: Session): Record<string, string> {
  const value = session.get(SELECTED_GROUP_IDS_KEY);
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  const record = value as Record<string, unknown>;
  if (!Object.values(record).every((v) => typeof v === "string")) return {};
  return record as Record<string, string>;
}

export function setSelectedGroupIds(
  session: Session,
  ids: Record<string, string>,
): void {
  session.set(SELECTED_GROUP_IDS_KEY, ids);
}
