import { LoginForm } from "./form";

export const metadata = { title: "sign in · teela social" };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-ink-3">teela social</p>
          <h1 className="mt-1 text-2xl font-semibold">sign in</h1>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
