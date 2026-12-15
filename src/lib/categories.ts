/** Niche categories for tracked hashtags and watched accounts (shared by server and client). */
export const CATEGORIES = ["hospitality", "resort", "hotel", "restaurant", "cafe", "local"] as const;
export type Category = (typeof CATEGORIES)[number];
