// Ours: where the fonts and data files are served from. In Node there is no page, and nothing is fetched.
export const BASE = typeof location === 'undefined' ? 'file:///' : new URL((import.meta.env?.BASE_URL ?? '/') + 'sg-mrt/', location.href);
