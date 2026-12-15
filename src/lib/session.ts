import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db/sql";

export const SESSION_COOKIE = "ts_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

let secret: string | null = null;
async function getSecret() {
  if (secret) return secret;
  const rows = await db()<{ session_secret: string }[]>`select session_secret from social.settings limit 1`;
  if (!rows[0]?.session_secret) throw new Error("session secret missing");
  return (secret = rows[0].session_secret);
}

/** Ties a session to the current password: changing the password ends old sessions. */
export function passwordTag(hash: string | null) {
  return createHash("sha256").update(hash ?? "").digest("base64url").slice(0, 16);
}

type Payload = { id: string; exp: number; v: string };

async function sign(p: Payload) {
  const body = Buffer.from(JSON.stringify(p)).toString("base64url");
  const mac = createHmac("sha256", await getSecret()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export async function readSession(): Promise<Payload | null> {
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const [body, mac] = raw.split(".");
  if (!body || !mac) return null;
  const want = Buffer.from(createHmac("sha256", await getSecret()).update(body).digest("base64url"));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString()) as Payload;
    return p.exp > Date.now() / 1000 ? p : null;
  } catch {
    return null;
  }
}

export async function startSession(memberId: string, passwordHash: string) {
  const token = await sign({ id: memberId, exp: Math.floor(Date.now() / 1000) + MAX_AGE, v: passwordTag(passwordHash) });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
