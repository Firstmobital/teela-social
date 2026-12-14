"use client";

import { useAi } from "@/components/ai/use-ai";
import { AiOutput, CopyButton } from "@/components/ai/result";

export function AiAudit({ mediaId, canEdit }: { mediaId: string; canEdit: boolean }) {
  const ai = useAi();
  if (!canEdit) return <p className="text-sm text-ink-3">the ai audit needs editor access.</p>;
  return (
    <div>
      <button disabled={ai.status === "running"} onClick={() => void ai.run({ kind: "audit_post", mediaId })}
        className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-black disabled:opacity-50">
        ✦ {ai.status === "done" ? "audit again" : "audit this post"}
      </button>
      <AiOutput status={ai.status} text={ai.text} error={ai.error} note={ai.note} onStop={ai.stop} />
      {ai.status === "done" && <div className="mt-2"><CopyButton text={ai.text} /></div>}
    </div>
  );
}
