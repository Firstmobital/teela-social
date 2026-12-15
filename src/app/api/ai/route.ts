import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { memberOr401 } from "@/lib/auth";
import { db } from "@/lib/db/sql";
import { BRAND_SYSTEM_PROMPT, OUTPUT_RULES } from "@/lib/ai/brand";
import { TASKS, TASK_KINDS, type TaskKind } from "@/lib/ai/tasks";
import { bestPostsBlock, itemBlock, keyDatesBlock, loadItem, postAuditBlock } from "@/lib/ai/context";
import { checkRate } from "@/lib/ai/rate-limit";
import { getChannels } from "@/lib/channels";
import { addDays, today } from "@/lib/time";
import { PILLARS } from "@/lib/db/types";

export const runtime = "nodejs";
export const maxDuration = 120;

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const EFFORT = (process.env.ANTHROPIC_EFFORT || "medium") as "low" | "medium" | "high";
// server-side refusal fallback: supported on these model families only
const FALLBACK_OK = /^claude-(sonnet-5-5|opus-5|fable-5)/.test(MODEL);

const Body = z.object({
  kind: z.enum(TASK_KINDS as [TaskKind, ...TaskKind[]]),
  itemId: z.string().uuid().optional(),
  mediaId: z.string().regex(/^\d+$/).optional(),
  params: z
    .object({
      channel: z.string().max(40).optional(),
      pillar: z.enum(PILLARS as [string, ...string[]]).optional(),
      hint: z.string().max(500).optional(),
    })
    .optional(),
});

// One line of JSON per event: {t:"delta",text} | {t:"status",text} | {t:"done",text?,data?,runId} | {t:"error",error}
type Event = { t: "delta" | "status"; text: string } | { t: "done"; text?: string; data?: unknown; runId: string } | { t: "error"; error: string };

function jsonError(status: number, error: string, headers: Record<string, string> = {}) {
  return Response.json({ error }, { status, headers });
}

export async function POST(req: Request) {
  const auth = await memberOr401("editor");
  if ("error" in auth) return auth.error;
  const viewer = auth.viewer;

  if (!process.env.ANTHROPIC_API_KEY) return jsonError(503, "ai isn't configured: ANTHROPIC_API_KEY is not set");
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "bad request");
  const { kind, itemId, mediaId, params } = parsed.data;
  const task = TASKS[kind];

  const rate = await checkRate(viewer.userId);
  if (!rate.ok)
    return jsonError(429, `that's ${rate.limit} ai runs this hour. try again in ${Math.ceil(rate.retryAfter / 60)} min.`, { "Retry-After": String(rate.retryAfter) });

  // ---- build context -------------------------------------------------------
  let context = "";
  let channel: string | null = null;
  if (task.needs === "item") {
    if (!itemId) return jsonError(400, "missing item");
    const item = await loadItem(itemId);
    if (!item) return jsonError(404, "item not found");
    channel = item.channel;
    context = itemBlock(item);
  } else if (task.needs === "media") {
    if (!mediaId) return jsonError(400, "missing post");
    const p = await postAuditBlock(mediaId);
    if (!p) return jsonError(404, "post not found");
    channel = p.channel;
    context = p.block;
  } else if (kind === "ideas") {
    const chans = await getChannels();
    channel = chans.some((c) => c.id === params?.channel) ? params!.channel! : "teela";
    const existing = await db()<{ title: string }[]>`
      select title from social.plan_items where channel = ${channel} order by created_at desc limit 40`;
    context = [
      `channel: ${channel}`,
      params?.pillar && `pillar: ${params.pillar}`,
      params?.hint && `hint from the team: ${params.hint}`,
      existing.length && `already planned (don't repeat):\n- ${existing.map((e) => e.title).join("\n- ")}`,
    ].filter(Boolean).join("\n");
  } else if (kind === "angles") {
    const t = today();
    const chans = await getChannels();
    channel = chans.some((c) => c.id === params?.channel) ? params!.channel! : "teela";
    context = `today is ${t} (asia/kolkata). window: ${t} to ${addDays(t, 14)}.\nchannels available: ${chans.map((c) => c.id).join(", ")}\n${await keyDatesBlock(t, addDays(t, 14))}`;
  }
  const examples = await bestPostsBlock(channel);

  // ---- log the run first (also what the rate limit counts) -----------------
  const [run] = await db()<{ id: string }[]>`
    insert into social.ai_runs (kind, plan_item_id, input, created_by)
    values (${kind}, ${itemId ?? null}, ${db().json({ itemId: itemId ?? null, mediaId: mediaId ?? null, params: params ?? {}, model: MODEL })}, ${viewer.userId})
    returning id`;

  const client = new Anthropic();
  const userText = [examples, context, `task: ${task.instruction}`].filter(Boolean).join("\n\n");
  const isJson = task.mode === "json";

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (e: Event) => controller.enqueue(enc.encode(JSON.stringify(e) + "\n"));
      let out = "";
      const finish = async (output: string) => {
        await db()`update social.ai_runs set output = ${output} where id = ${run.id}`.catch(() => {});
      };
      try {
        const stream = client.beta.messages.stream(
          {
            model: MODEL,
            max_tokens: 32000,
            system: [
              { type: "text", text: BRAND_SYSTEM_PROMPT },
              { type: "text", text: OUTPUT_RULES, cache_control: { type: "ephemeral" } },
            ],
            messages: [{ role: "user", content: userText }],
            output_config: {
              effort: EFFORT,
              ...(isJson ? { format: { type: "json_schema" as const, schema: z.toJSONSchema(task.schema) as Record<string, unknown> } } : {}),
            },
            ...(FALLBACK_OK ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
          },
          { signal: req.signal },
        );
        if (isJson) send({ t: "status", text: "thinking…" });
        for await (const ev of stream) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
            out += ev.delta.text;
            if (!isJson) send({ t: "delta", text: ev.delta.text });
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
          await finish("[refused]");
          send({ t: "error", error: "claude declined this one. try rewording the brief." });
          return;
        }
        if (final.stop_reason === "max_tokens") {
          await finish(out + "\n[truncated]");
          send({ t: "error", error: "the answer got cut off. try again." });
          return;
        }
        await finish(out);
        if (!isJson) return send({ t: "done", text: out, runId: run.id });

        let raw: unknown;
        try { raw = JSON.parse(out); } catch { return send({ t: "error", error: "got malformed json back. try again." }); }
        const v = task.schema.safeParse(raw);
        if (!v.success) return send({ t: "error", error: "the answer didn't match the expected shape. try again." });
        // enforce counts after validation
        const data = Object.fromEntries(
          Object.entries(v.data as Record<string, unknown[]>).map(([k, arr]) => [k, arr.slice(0, task.max)]),
        );
        send({ t: "done", data, runId: run.id });
      } catch (e) {
        if (req.signal.aborted) { await finish(out + "\n[cancelled]"); return; }
        const msg =
          e instanceof Anthropic.APIError && /credit balance/i.test(e.message) ? "the anthropic api account is out of credits. add credits at platform.claude.com → plans & billing, then try again." :
          e instanceof Anthropic.RateLimitError ? "anthropic is rate limiting us. wait a minute." :
          e instanceof Anthropic.AuthenticationError ? "the anthropic api key is invalid." :
          e instanceof Anthropic.BadRequestError ? `request rejected: ${e.message}` :
          e instanceof Anthropic.APIError ? `anthropic error ${e.status ?? ""}` :
          "something went wrong talking to claude.";
        await finish(`[error] ${msg}`);
        send({ t: "error", error: msg });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
