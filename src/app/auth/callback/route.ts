import { NextResponse, type NextRequest } from "next/server";
import { supabaseAuth } from "@/lib/supabase/server";
import { db } from "@/lib/db/sql";

// Magic-link landing: exchange the code, then bind the auth user to its members row.
export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const code = url.searchParams.get("code");
  const to = (path: string) => NextResponse.redirect(new URL(path, url.origin));
  if (!code) return to("/login");

  const supa = await supabaseAuth();
  const { data, error } = await supa.auth.exchangeCodeForSession(code);
  if (error || !data.user?.email) return to("/login");

  const email = data.user.email.toLowerCase();
  const bound = await db()`
    update social.members set user_id = ${data.user.id}
    where email = ${email} and (user_id is null or user_id = ${data.user.id})
    returning role`;
  if (bound.length === 0) {
    await supa.auth.signOut();
    return to("/no-access");
  }
  return to("/");
}
