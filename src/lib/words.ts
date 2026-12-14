// Caption word analysis for trends: which words show up in posts that reach more.
const STOP = new Set(
  (`a about above after again against all am an and any are aren't as at be because been before being below between both but by
can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had hadn't has hasn't
have haven't having he he'd he'll he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in into is
isn't it it's its itself let's me more most mustn't my myself no nor not of off on once only or other ought our ours ourselves
out over own same shan't she she'd she'll she's should shouldn't so some such than that that's the their theirs them themselves
then there there's these they they'd they'll they're they've this those through to too under until up very was wasn't we we'd
we'll we're we've were weren't what what's when when's where where's which while who who's whom why why's with won't would
wouldn't you you'd you'll you're you've your yours yourself yourselves just also get got like one two us im dont thats its
it’s don’t i’m you’re we’re can’t isn’t let’s here’s that’s there’s what’s ill ive youre were really still even much many
every any thing things make made way well yes oh ok okay via amp new now know see go going come back time day days`).split(/\s+/),
);

export function tokens(caption: string | null): string[] {
  const text = (caption ?? "")
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#@][\p{L}\p{N}_.]+/gu, " ") // hashtags and mentions are tracked separately
    .replace(/[’']/g, "'");
  const words = text.match(/\p{L}[\p{L}']*\p{L}|\p{L}/gu) ?? [];
  return [...new Set(words.map((w) => w.replace(/'s$/, "")).filter((w) => w.length >= 3 && !STOP.has(w)))];
}

export function hashtags(caption: string | null): string[] {
  return [...new Set(((caption ?? "").toLowerCase().match(/#[\p{L}\p{N}_]+/gu) ?? []).map((t) => t.slice(1)))];
}

export type WordStat = { word: string; posts: number; avgReach: number; vsMedian: number | null };

/** Words used in ≥ minPosts posts, ranked by the average reach of the posts using them. */
export function wordStats(posts: { caption: string | null; reach: number | null }[], minPosts = 2, median: number | null = null): WordStat[] {
  const by = new Map<string, number[]>();
  for (const p of posts) {
    if (p.reach == null) continue;
    for (const w of tokens(p.caption)) by.set(w, [...(by.get(w) ?? []), p.reach]);
  }
  return [...by]
    .filter(([, r]) => r.length >= minPosts)
    .map(([word, r]) => {
      const avgReach = r.reduce((a, b) => a + b, 0) / r.length;
      return { word, posts: r.length, avgReach, vsMedian: median ? avgReach / median : null };
    })
    .sort((a, b) => b.avgReach - a.avgReach || b.posts - a.posts);
}
