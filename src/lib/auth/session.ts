import { SignJWT, jwtVerify } from "jose";
import type { RoleName } from "@/lib/constants";

/** Session token helpers. No Node-only or database imports, so this is safe to use from proxy.ts. */

export const SESSION_COOKIE = "duk_session";
/** Requests carrying this header (background polling) do not extend the idle timeout. */
export const BACKGROUND_HEADER = "x-duk-background";

export interface SessionPayload {
  sub: string;
  username: string;
  role: RoleName;
  mustChangePassword: boolean;
}

export function idleMinutes(): number {
  const n = Number(process.env.SESSION_IDLE_MINUTES);
  return Number.isFinite(n) && n > 0 ? n : 15;
}

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be set to a random string of at least 32 characters");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ username: payload.username, role: payload.role, mcp: payload.mustChangePassword })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${idleMinutes()}m`)
    .sign(secretKey());
}

export async function verifySession(token: string | undefined | null): Promise<(SessionPayload & { iat: number }) | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.username !== "string" || typeof payload.role !== "string") return null;
    return {
      sub: payload.sub,
      username: payload.username,
      role: payload.role as RoleName,
      mustChangePassword: payload.mcp === true,
      iat: payload.iat ?? 0,
    };
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: idleMinutes() * 60,
  };
}
