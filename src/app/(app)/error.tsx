"use client";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section>
      <div className="vh"><div><h1>something broke</h1><p>couldn&apos;t load this page.{error.digest ? ` ref ${error.digest}` : ""}</p></div></div>
      <button className="pri" onClick={reset}>try again</button>
    </section>
  );
}
