"use client";

import { useActionState } from "react";
import { signIn, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {});
  return (
    <form action={action} style={{ display: "grid", gap: 10 }}>
      <input name="email" type="email" required autoFocus autoComplete="username" placeholder="email" aria-label="email" />
      <input name="password" type="password" required autoComplete="current-password" placeholder="password" aria-label="password" />
      <button className="pri" disabled={pending}>{pending ? "signing in…" : "sign in"}</button>
      {state.error && <p className="err" role="alert" style={{ margin: 0 }}>{state.error}</p>}
    </form>
  );
}
