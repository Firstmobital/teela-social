// Caption check used by the post audit (and later fed to the AI audit).
export const CTA_RE = /\b(comment|dm|book|link in bio|reserve|send this|tag|save|share|call|whatsapp|visit)\b/i;

export type CaptionCheck = { key: string; label: string; ok: boolean; detail: string };

export function checkCaption(caption: string | null): CaptionCheck[] {
  const text = (caption ?? "").trim();
  const first = text.split("\n")[0]?.trim() ?? "";
  const tags = text.match(/#[\p{L}\p{N}_]+/gu) ?? [];
  const letters = text.replace(/#[\p{L}\p{N}_]+/gu, "").match(/\p{L}/gu) ?? [];
  const lower = letters.filter((c) => c === c.toLowerCase() && c !== c.toUpperCase()).length;
  const cased = letters.filter((c) => c.toLowerCase() !== c.toUpperCase()).length;
  const lowerShare = cased ? lower / cased : null;
  const cta = text.match(CTA_RE)?.[0];
  return [
    { key: "cta", label: "call to action", ok: !!cta, detail: cta ? `has “${cta.toLowerCase()}”` : "no comment / dm / book / save / share ask" },
    { key: "opening", label: "opening line ≤ 90 chars", ok: first.length > 0 && first.length <= 90, detail: first ? `${first.length} chars` : "empty" },
    { key: "length", label: "length ≥ 40 chars", ok: text.length >= 40, detail: `${text.length} chars` },
    { key: "hashtags", label: "hashtags ≤ 10", ok: tags.length <= 10, detail: `${tags.length} hashtag${tags.length === 1 ? "" : "s"}` },
    {
      key: "voice",
      label: "voice: lowercase",
      ok: lowerShare != null && lowerShare > 0.9,
      detail: lowerShare == null ? "no letters" : `${Math.round(lowerShare * 100)}% lowercase`,
    },
  ];
}
