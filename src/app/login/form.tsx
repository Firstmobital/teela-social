"use client";

import { useActionState } from "react";
import { signIn, type LoginState } from "./actions";

const inp = "w-full rounded-md border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {});
  return (
    <form action={action} className="space-y-3">
      <input name="email" type="email" required autoFocus autoComplete="username" placeholder="email" aria-label="email" className={inp} />
      <input name="password" type="password" required autoComplete="current-password" placeholder="password" aria-label="password" className={inp} />
      <button disabled={pending} className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-black disabled:opacity-60">
        {pending ? "signing in…" : "sign in"}
      </button>
      {state.error && <p className="text-sm text-bad" role="alert">{state.error}</p>}
    </form>
  );
}
