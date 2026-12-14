import { z } from "zod";
import { FORMATS, PILLARS } from "../db/types";

// Every AI action the app can run. "text" tasks stream; "json" tasks return
// zod-validated data (wire schemas carry no count limits; counts are enforced after parsing).

export const HooksOut = z.object({ hooks: z.array(z.string()) });
export const ShotsOut = z.object({ shots: z.array(z.string()) });
export const IdeasOut = z.object({
  ideas: z.array(z.object({
    title: z.string(),
    format: z.enum(FORMATS as [string, ...string[]]),
    pillar: z.enum(PILLARS as [string, ...string[]]),
    why: z.string(),
  })),
});
export const AnglesOut = z.object({
  angles: z.array(z.object({
    title: z.string(),
    why_now: z.string(),
    format: z.enum(FORMATS as [string, ...string[]]),
    channel: z.string(),
  })),
});

type Base = { label: string; needs: "item" | "media" | "none"; instruction: string };
export const TASKS = {
  // develop · write
  hooks:          { label: "draft hooks",   needs: "item", mode: "json", schema: HooksOut, max: 6,
                    instruction: "write 6 distinct hooks for this post (the first line of a caption or the first second of a reel / slide 1 of a carousel). vary the angle: confession, hot take, specific detail, question, contrast. each under 90 characters. lowercase." },
  script:         { label: "draft script",  needs: "item", mode: "text",
                    instruction: "write the script. for a carousel: slide-by-slide (slide 1 is the hook, 6–9 slides, last slide a soft cta). for a reel: beat-by-beat with what's on screen, voiceover/on-screen text and rough seconds. for a static or text post: the copy. use the chosen hook if there is one." },
  caption:        { label: "write caption", needs: "item", mode: "text",
                    instruction: "write the instagram caption (or linkedin post if the channel is linkedin). opening line under 90 characters that earns the 'more' tap, a body that pays it off, one clear call to action (comment / dm / save / share / book), max 5 hashtags at the end. lowercase." },
  shots:          { label: "plan shots",    needs: "item", mode: "json", schema: ShotsOut, max: 15,
                    instruction: "write a shot list to film this: 6–12 specific, filmable shots in order (subject, framing, movement, light). keep it doable by one person with a phone and a gimbal at the property." },
  // develop · improve
  sharpen_hook:   { label: "sharpen hook",  needs: "item", mode: "text",
                    instruction: "rewrite the chosen hook (or the best hook option) 3 ways, each sharper and more specific. one per line, no numbering." },
  tighten_script: { label: "tighten script", needs: "item", mode: "text",
                    instruction: "tighten the script: cut every line that doesn't earn its place, keep the structure, keep the voice. return the full revised script." },
  fix_caption:    { label: "fix caption",   needs: "item", mode: "text",
                    instruction: "fix the caption: stronger opening line under 90 characters, one clear cta, max 5 hashtags, lowercase, no hospitality clichés. return the full revised caption only." },
  // develop · repurpose
  to_carousel:    { label: "→ carousel",    needs: "item", mode: "text",
                    instruction: "repurpose this into an instagram carousel: 6–9 slides, slide 1 is the hook, one idea per slide, short on-slide text, then a caption." },
  to_reel:        { label: "→ reel",        needs: "item", mode: "text",
                    instruction: "repurpose this into a 20–40 second reel: beat-by-beat with on-screen text and voiceover, plus a caption." },
  to_linkedin:    { label: "→ linkedin",    needs: "item", mode: "text",
                    instruction: "repurpose this into a founder-story linkedin post written by the founder in first person: a specific moment, what it taught, no hashtag soup (max 3), no 'i'm humbled'. sentence case is fine on linkedin." },
  // research
  research:       { label: "research this", needs: "item", mode: "text",
                    instruction: "research notes for this post, as plain-text sections: angles (3–5), hooks (3), what to borrow (from how great accounts handle this kind of post, described generally, no invented stats or quotes), what to avoid. concise bullet points. these are ideas, not facts." },
  // ideas
  ideas:          { label: "give me 5 ideas", needs: "none", mode: "json", schema: IdeasOut, max: 5,
                    instruction: "give 5 post ideas for the requested channel (and pillar/hint, if any). each: a short working title, a format, a pillar and one line on why it would work for this audience. favour carousels unless a reel is clearly better." },
  // trends
  angles:         { label: "timely angles", needs: "none", mode: "json", schema: AnglesOut, max: 8,
                    instruction: "suggest 5–8 timely post angles for the next two weeks using the key dates, the season in jaipur / the aravallis, and what has worked. these are ideas from your own knowledge, not live trend data; don't claim anything is trending." },
  // audit
  audit_post:     { label: "audit this post", needs: "media", mode: "text",
                    instruction: "audit this live post honestly: why it did or didn't beat its channel's median, what the hook and caption did well or badly, and 3 concrete changes for next time. short sections, plain text, no flattery." },
} as const satisfies Record<string, Base & ({ mode: "text" } | { mode: "json"; schema: z.ZodType; max: number })>;

export type TaskKind = keyof typeof TASKS;
export const TASK_KINDS = Object.keys(TASKS) as TaskKind[];
