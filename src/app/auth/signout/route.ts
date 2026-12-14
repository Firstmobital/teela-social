import { NextResponse, type NextRequest } from "next/server";
import { supabaseAuth } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const supa = await supabaseAuth();
  await supa.auth.signOut();
  return NextResponse.redirect(new URL("/login", req.nextUrl.origin), { status: 303 });
}
