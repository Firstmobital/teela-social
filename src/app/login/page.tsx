import { LoginForm } from "./form";

export const metadata = { title: "sign in · Social command center" };

export default function LoginPage() {
  return (
    <main className="solo">
      <div className="card">
        <div className="brand"><div className="logo">t</div><div><b>teela</b><small className="muted">command center</small></div></div>
        <h1 style={{ fontSize: 36 }}>sign in</h1>
        <LoginForm />
      </div>
    </main>
  );
}
