"use client";

/**
 * Picture preview for an instagram post/reel link, using instagram's own embed
 * (the only way they allow other sites to show a post). Cropped to the media:
 * the embed's header (avatar + name) is pushed up out of view. Clicking opens the post.
 * Stories and private posts can't be embedded.
 */
export function igEmbedUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  const m = url.match(/instagram\.com\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]+)/i);
  if (!m) return null;
  const kind = m[1].toLowerCase() === "p" ? "p" : m[1].toLowerCase() === "tv" ? "tv" : "reel";
  return `https://www.instagram.com/${kind}/${m[2]}/embed/`;
}

export function IgPreview({ url, height = 300 }: { url: string; height?: number }) {
  const src = igEmbedUrl(url);
  if (!src) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="igthumb" style={{ height }} aria-label="open on instagram">
      <iframe src={src} title="instagram preview" loading="lazy" scrolling="no" tabIndex={-1} referrerPolicy="strict-origin-when-cross-origin" />
      <span className="igopen">open ↗</span>
    </a>
  );
}
