// The address stands in astro.config.mjs and nowhere else.
export const host = () => new URL(import.meta.env.SITE).host;
