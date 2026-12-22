/**
 * When the shop opens. Until then every page shows the coming-soon countdown.
 * Algeria is UTC+1 all year. Override without a code change with the
 * LAUNCH_AT environment variable (same ISO format).
 */
export const LAUNCH_AT = process.env.LAUNCH_AT ?? "2026-12-25T19:30:00+01:00";

export const launchTime = () => new Date(LAUNCH_AT).getTime();

export const isLaunched = () => Date.now() >= launchTime();

/** Cookie set by `?preview=<STORE_PREVIEW_KEY>` to see the real shop before launch. */
export const PREVIEW_COOKIE = "je_preview";
