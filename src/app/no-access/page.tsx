export const metadata = { title: "no access · teela social" };

export default async function NoAccess({ searchParams }: { searchParams: Promise<{ need?: string }> }) {
  const { need } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="max-w-sm space-y-4">
        <h1 className="text-2xl font-semibold">no access</h1>
        <p className="text-sm text-ink-2">
          {need
            ? `this needs ${need} access. ask the owner to change your role.`
            : "this is a private workspace and your email isn't on the list. ask the owner to add you."}
        </p>
        <form action="/auth/signout" method="post">
          <button className="text-sm text-ink-3 underline underline-offset-4">sign out</button>
        </form>
      </div>
    </main>
  );
}
