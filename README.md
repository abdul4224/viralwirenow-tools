# ViralWireNow — Micro-Tools Site (Phase 1)

Static micro-tools website replacing the Blogger news site at
www.viralwirenow.com. Plain HTML/CSS/JS, **no build step, no paid
services, no external APIs**. Every tool runs in the visitor's browser.

> Design refresh 2027-01-01: modern design system in `assets/css/site.css`
> (sticky glass header, gradient hero, SVG tool icons, category-coloured
> cards, dark/light). NOTE: `../micro-tools-site-generator.py` still emits
> the old design — do not regenerate from it without porting the new CSS
> and SVG icons first, or the refresh will be lost.

## What's here

- `index.html` — homepage tools hub (search + category filter)
- `tools/index.html` — all-tools hub
- `tools/<slug>/index.html` — 12 Phase 1 tools:
  compress-image-to-kb, cgpa-to-percentage-calculator,
  marks-percentage-calculator, age-calculator,
  days-between-dates-calculator, percentage-calculator, word-counter,
  case-converter, password-generator, qr-code-generator,
  emi-loan-calculator, number-to-words-converter
- `about/ contact/ privacy-policy/ disclaimer/ terms/ blog/` — trust pages
- `assets/css/site.css`, `assets/js/tools.js` (pure logic, Node-testable),
  `assets/js/site.js` (UI wiring), `assets/js/qrcode.js`
  (vendored QR generator by Kazuhiko Arase, MIT licence — see file header)
- `sitemap.xml`, `robots.txt`, `_headers`, `_redirects`, `404.html`
- **No `ads.txt`** — intentionally absent. No Monetag ads.txt line exists
  (checked in the Monetag dashboard 2026-12-30; ads.txt does not block
  Monetag). Never invent a publisher line. If Monetag ever issues one,
  add it exactly as given.
- **Monetag tags are installed** (2027-01-01): the exact existing
  ViralWireNow zone snippets, verified from the live Blogger theme head,
  are in every HTML page head, once each — zones `12180694` and
  `12181797` (`nap5k.com/tag.min.js`) and Vignette `12181805`
  (`n6wxm.com/vignette.min.js`). No other ad code, no direct link.
  NOTE: these tags also fire on the GitHub Pages staging URL after
  upload — that is Hazik's own staging, acceptable, but never click
  the ads there or anywhere. Local tests must not load the external
  ad scripts (structural/grep checks only).
- **`sw.js` still to fetch at launch:** get the push service worker
  from the Monetag dashboard and place it at the site root; confirm
  which zone is the Push zone there first. (Current Blogger `/sw.js`
  404s, so there is nothing to copy from the live site.)

## Deploy free on Cloudflare Pages (from GitHub)

1. Push this folder to a repo in the **abdul4224** GitHub account
   (e.g. `viralwirenow-tools`), branch `main`.
2. Cloudflare dashboard → Workers & Pages → Create → Pages →
   Connect to Git → select the repo. Framework preset: **None**.
   Build command: *(leave empty)*. Build output directory: `/`
   (the repo root, if this folder is the repo root).
3. Deploy. You get a free `*.pages.dev` preview URL — test every tool
   there first. Keep the preview `noindex` until launch if desired
   (Cloudflare Access or a temporary robots rule), then remove.
4. Add custom domain `www.viralwirenow.com` in the Pages project
   (requires the domain's DNS zone to be on Cloudflare — free plan is
   enough; no paid plan needed for Pages, custom domains, `_redirects`
   or `_headers` at this scale).
5. Apex `viralwirenow.com` → `www` via a Cloudflare Redirect Rule
   (301), not `_redirects`.

Everything above is on free tiers: GitHub free, Cloudflare Pages free.
Do not enable any paid add-on.

## Migration checklist (Blogger → this site) — do in order

- [ ] Hazik's explicit approval for the domain switch (exact date/time).
- [ ] Backup: Blogger theme XML + full blog export (Settings → Manage
      blog → Back up content); keep Blogger blog intact as rollback.
- [x] URL inventory done 2027-01-01: 60 sitemap articles + Blogger
      pages/labels are in `_redirects` as explicit 301s (genuine tool
      match or `/blog/`; see `../redirect-map.md`). Re-check the
      sitemap right before the switch for any newer articles and add
      them first. Keep redirects ≥ 1 year. GitHub Pages ignores
      `_redirects`; production Cloudflare Pages applies it.
- [ ] Lower DNS TTL (e.g. 300s) a day before the switch.
- [x] Exact Monetag snippets installed in every page head
      (2027-01-01, zones above, once each).
- [ ] At launch: fetch dashboard `sw.js`, confirm push zone identity
      there, place `sw.js` at root; verify all zones in Monetag
      dashboard after deploy. Do not click own ads.
- [ ] Remove the staging `X-Robots-Tag: noindex` block from
      `_headers` before the domain switch (it is there only so the
      staging preview is not indexed).
- [ ] Confirm Search Console verification survives (keep the DNS TXT
      record / HTML tag if used); submit new `sitemap.xml`; request
      indexing for homepage + top tools; watch Coverage for 2–4 weeks.
- [ ] Check every old URL returns 200 or a single 301 to a live page;
      check HTTPS, www canonical, trust pages, 404 page.
- [ ] Update social profiles' website links if the URL form changed
      (keep `https://www.viralwirenow.com` — no change expected).
- [ ] Monitor Monetag impressions and Search Console clicks weekly;
      checkpoint vs plan: tools indexed within ~14 days, impressions
      growing by week 4.

## Add a new tool

1. Add pure logic to `assets/js/tools.js` (export it) + a Node test.
2. Copy an existing `tools/<slug>/index.html`; update title, meta,
   canonical, H1, form, formula/example/limits/FAQ, related links,
   `data-tool` on `<body>`, and the JSON-LD (no fake ratings).
3. Wire the UI in `assets/js/site.js` under the new `data-tool` name.
4. Add a card to homepage + `/tools/` hub (or regenerate), add the URL
   to `sitemap.xml`, link it from 2–3 related tools.
5. Test locally (below), then commit — Cloudflare Pages auto-deploys.

## Test locally

```bash
cd micro-tools-site
python3 -m http.server 8000        # then open http://localhost:8000
node tests/tools.test.js           # logic tests (if tests/ is present)
```

Note: the generator script used to build these pages is not part of the
deploy; pages are plain static files and can be edited directly.
