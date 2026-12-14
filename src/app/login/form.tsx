"use client";

import { useActionState } from "react";
import { sendMagicLink, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendMagicLink, { status: "idle" });

  if (state.status === "sent")
    return <p className="text-sm text-ink-2">check your inbox. the link signs you in on this device.</p>;

  return (
    <form action={action} className="space-y-3">
      <input
        name="email"
        type="email"
        required
        autoFocus
        placeholder="you@teela.in"
        className="w-full rounded-md border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent"
      />
      <button
        disabled={pending}
        className="w-full rounded-md bg-accent px-3 py-2 text-sm font-medium text-black disabled:opacity-60"
      >
        {pending ? "sending…" : "send magic link"}
      </button>
      {state.status === "no-access" && (
        <p className="text-sm text-ink-2">no access. this one's invite-only — ask the owner to add your email.</p>
      )}
      {state.status === "error" && <p className="text-sm text-red-400">{state.message}</p>}
    </form>
  );
}
