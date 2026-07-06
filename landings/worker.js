// Cloudflare Worker entry for the Yachtius landing.
//
// yachtius.com is the canonical public/marketing domain and serves the static
// Astro build (via the ASSETS binding). yachtius.app is kept attached only to
// 301-redirect to yachtius.com (preserving path + query) so there is a single
// canonical origin and one GA stream (G-TD04G2ERRS on .com). The stale
// yachtius.app GA web stream was retired 2026-07-06.
//
// `run_worker_first` (see wrangler.jsonc) makes this run before static-asset
// matching, so the redirect fires even for paths that exist as assets.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === "yachtius.app" || url.hostname === "www.yachtius.app") {
      url.hostname = "yachtius.com";
      url.protocol = "https:";
      url.port = "";
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
