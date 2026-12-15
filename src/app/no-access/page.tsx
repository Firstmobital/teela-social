export const metadata = { title: "no access · Social command center" };

export default async function NoAccess({ searchParams }: { searchParams: Promise<{ need?: string }> }) {
  const { need } = await searchParams;
  return (
    <main className="solo">
      <div className="card">
        <h1 style={{ fontSize: 36 }}>no access</h1>
        <p className="muted" style={{ margin: 0 }}>
          {need ? `this needs ${need} access. ask the owner to change your role.` : "you need a login for this workspace. ask the owner to add you."}
        </p>
        <form action="/auth/signout" method="post"><button>sign out</button></form>
      </div>
    </main>
  );
}
