/** Cloudflare Worker bindings for the GCC site. */
export interface Env {
  ASSETS: Fetcher;
  PCO_APP_ID?: string;
  PCO_SECRET?: string;
  /** Set to `"true"` in `.dev.vars` to serve fixture data without PCO credentials. */
  PCO_USE_MOCK?: string;
}
