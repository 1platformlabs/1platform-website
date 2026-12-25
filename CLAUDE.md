# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Project-specific guidance for the **1Platform marketing website** (`1platform.pro`).
See the root `../CLAUDE.md` for shared brand/API context.

## Project Overview

Marketing website + documentation site for **1Platform** — a unified platform that integrates 13+ business solutions through a single interconnected ecosystem. Core message: "One platform. Every solution." The full specification is in `../WEBSITE_PROMPT.md`.

## Tech Stack

- **[Astro](https://astro.build/) 7.4.2** — SSR with the Node standalone adapter; one long-lived process resolves the tenant from `Host` on every request
- **Islands architecture** — JS only ships for interactive components (`client:visible`, `client:load`)
- **Content Collections** — type-safe Markdown/MDX for blog and changelog (Zod-validated schemas)
- **Lenis** smooth scroll (npm package, initialized in `src/scripts/lenis-init.ts`)
- CSS uses modern features: variables, grid, flexbox, nesting. Scoped `<style>` per component + global CSS
- **Integrations:** `@astrojs/rss` and Astro View Transitions; sitemap/robots are request-aware routes because one build serves many tenants
- **Output:** `dist/server/entry.mjs` plus `dist/client/` assets; production runs the Node adapter behind nginx

## Development

```bash
npm run dev          # Dev server → http://localhost:4321 (hot reload)
npm run build        # Build → dist/server + dist/client (SSR output)
npm run preview      # Preview the built Node output locally
```

## Folder Structure

```
src/
  layouts/
    BaseLayout.astro                # HTML shell: <head>, nav, footer, Lenis, ViewTransitions
    BlogLayout.astro                # Blog post (extends Base, article schema, TOC)
    LegalLayout.astro               # Legal pages (extends Base, minimal)
  components/
    Header.astro, Footer.astro      # Site chrome (Header includes mobile menu with focus trap)
    Hero.astro                      # Left-aligned copy; `motif` prop mounts the schematic (home only)
    InterconnectDiagram.astro       # THE signature motif — inline SVG schematic, no JS
    Card.astro                      # The ONE card primitive (variants: default | lead | bare)
    Icon.astro + icons.ts           # The ONE icon set — add new icons to icons.ts
    Check.astro                     # The ONE yes/no mark, used by every table
    ProcessSpine.astro              # Numbered steps on a spine (replaced PipelineAnimation)
    ComparisonTable.astro           # Unified vs fragmented, by capability — no prices
    CodeBlock.astro                 # Code samples with copy button
    Breadcrumb.astro                # Breadcrumb nav + JSON-LD
    TOC.astro                       # Table of contents (blog)
    RelatedPosts.astro              # Related blog posts sidebar
    ShareButtons.astro              # Social share buttons
    BlogPostCard.astro              # Blog post preview card (used in blog index/category pages)
    Logo.astro                      # 1Platform brand logo
  pages/
    index.astro                     # Homepage → /
    solutions.astro                 # Solutions → /solutions/
    features.astro                  # Features → /features/
    pricing.astro                   # Pricing → /pricing/
    why-1platform.astro             # Differentiators → /why-1platform/
    about.astro, terms.astro, privacy.astro, cookies.astro, 404.astro
    compare/*.astro                 # Comparison pages → /compare/[slug]/
    blog/index.astro                # Blog index → /blog/
    blog/[...slug].astro            # Blog from content collection → /blog/[slug]/
    blog/category/[category].astro  # Category pages
    changelog/index.astro           # Changelog → /changelog/
    rss.xml.ts                      # RSS feed endpoint
  content/
    config.ts                       # Zod schemas for 2 collections
    blog/*.md                       # 5 blog posts (categories: seo-automation, ai-content, api-tutorials, product-updates)
    changelog/*.md                  # 2 changelog entries (categories: new-feature, improvement, bug-fix, api-change)
  styles/
    global.css                      # Reset, variables, typography, layout
    components.css                  # Shared component styles
  scripts/
    animations.ts                   # One reveal-on-scroll. No stagger, no counters — by design
    lenis-init.ts                   # Smooth scroll + anchor linking
public/
  robots.txt, favicon.svg, og/
  fonts/                            # Self-hosted WOFF2 (Space Grotesk / Inter / JetBrains Mono) + OFL licences
scripts/
  check-tells.sh                    # Design-system guard — run before every PR
  generate-og-images.py, generate-og-default.py
```

## Design system — approved infrastructure and tenant profiles

The public 1Platform profile uses self-hosted Manrope, navy chrome, white reading
surfaces and the approved infrastructure prototype. Canonical tokens live in
`src/styles/brand-tokens.json`: navy `#0d1c3a`, deep navy `#08152f`, blue `#2854a7`,
text `#172640`, secondary text `#5c697b`, secondary surface `#f2f5f7` and selection
`#edf2fa`. Developer mirrors these roles in `src/css/brand-tokens.json`.

The API's tenant content selects `site.theme.profile=infrastructure` for shared
chrome and `photographic.theme.layout=infrastructure` for the home; the existing
`photographic-service` manifest enum remains valid. Colors can be overridden by
`site.theme.<role>` content. Do not infer a profile from a hostname or brand name.
`global.css` retains the previous tokens for existing compositions; changing
those defaults would repaint unrelated tenants.

### Homes and interiors

1Platform uses `InfrastructureHome.astro`: API integration is the primary path,
Panel is a secondary tool. The hero starts automatically, pauses outside the
viewport or with a hidden document, resumes when visible and has a static
reduced-motion presentation. Capability switches are illustrative and never
provision services. Keep payment subscriptions, Tap to Phone charging, digital
advertising and WhatsApp sales marked according to their current availability.

Medipago retains its `PhotographicServiceHome.astro` composition, Manrope and
PanelInter demo, its own configured commercial destinations and GTQ calculator.
The collections demo distinguishes gross receipts before fees from the amount
available to withdraw; amounts are examples. No removed animation controls or
specialty label may return. `platform-commerce` and `service-lead` remain supported.

The same composition carries optional commerce blocks, each enabled only by the
tenant's content and validated by `src/lib/photographic-content.ts`: Delivery
and advertising verticals, optional store/email cards, `solutions.mode=uniform`
(content-sized equal rows, advertising below), solution shortcuts to closed anchors, the sales
route, configurable icons from a closed list, `calculator.mode=manual` (the
visitor types the percentage; no tenant rate is ever rendered) and
`theme.typeScale=compact`. A tenant without those keys renders unchanged. See
`docs/photographic-commerce-blocks.md`. The advertising channel's names live
only in `src/lib/advertising-channels.ts` and appear when staff configuration
`photographic.verticals.ads.mode` selects it; stored copy uses `{adsName}`,
`{adsNetwork1}`, `{adsNetwork2}` markers, so the API's provider guard is kept.

Blog, articles and the online-store interior opt into the approved photographic
interior through the same infrastructure profile. Other tenant profiles keep the
legacy renderers and require no new `interiors.*` content. Markdown bodies, dates,
translation keys and slugs are editorial source; never replace them with prototype
snapshots. The new archive has a featured article, category filters and short
summaries, with browser history and a server-rendered no-JavaScript path.

**Anti-patterns — do not reintroduce** (`scripts/check-tells.sh` enforces these):
aurora blobs, decorative gradient text, gradient icon tiles,
marquees of capability pills, animated vanity counters, per-index reveal cascades,
`transition: all`, emoji or entity glyphs as icons, hardcoded brand hexes,
`var(--token, #fallback)`, competitor brand names, fabricated prices or metrics.

### Content sites: what their owner switches on

A site with the `editorial-blog` template can carry ads, referral links, its own standard
pages, a theme, a directory and store products. All of it is DATA in the `modules` key of
the editorial read; nothing here names a customer or a topic.

- `src/lib/site-modules.ts` reads each block on its own: a rotten or unknown one is off and
  the page still renders. Never read `editorial.modules` directly.
- `src/lib/module-routes.ts` decides every address a module owns, and the middleware asks it
  twice (before the copy for `/ads.txt`, `/ir/<name>/` and `/sitemap-d-<n>.xml`; before the
  render for pages and the directory). Do not teach `isPublishedRequest` or
  `physicalRouteOf` about them: the second would serve the PLATFORM's legal page.
- A site without modules serves a byte-identical document
  (`tests/editorial-without-modules.spec.ts`): the modules' CSS is linked only when something
  draws with it, and the home's section components carry no `<style>`.
- Copy goes in `src/i18n/editorial.ts`, never through `t()`: a key missing from the API is a 503.
- A new folder in `public/`, page or redirect changes `src/data/reserved_site_paths.json`:
  run `node scripts/reserved-paths.mjs` and copy the file to the API.

## Motion

Restrained by design — over-animation was one of the tells this site was rebuilt to remove.

- **Lenis smooth scroll** on all pages (`src/scripts/lenis-init.ts`, imported in `BaseLayout`).
- **One reveal:** IntersectionObserver adds `.is-visible` to `.reveal` (a short fade-up).
  `animations.ts` deliberately supports **no** per-element or per-index delay.
- **Decorative motion** is limited to opacity, colour and transform changes in
  the editorial system. Photographic homes animate the hero with reduced-motion fallback and pause
  automatically offscreen; legacy commerce cards remain visible through their sequence;
  public pages never mount a canvas or WebGL runtime.
- **Hover:** cards firm their border and take a faint shadow — no lift. Link cues nudge
  their arrow 3px.
- **Primary easing:** `cubic-bezier(0.16, 1, 0.3, 1)` (ease-out-expo).
- **ALL animation** sits inside `@media (prefers-reduced-motion: no-preference)`, with a
  static fallback — including the motif, which collapses to a plain schematic.

## SEO Essentials

- **Canonical URLs:** `https://1platform.pro/[page]/` (HTTPS, no www, trailing slash)
- **Structured data:** JSON-LD per page type — see keyword map & schema map in WEBSITE_PROMPT.md
- **Meta tags:** Unique `<title>` (50-60 chars), meta description (150-160 chars), OG + Twitter cards per page
- **Headings:** One H1 per page, hierarchical H2→H3, never skip levels
- **Breadcrumbs:** Visible + `BreadcrumbList` JSON-LD on all pages except homepage
- **Sitemap:** generated per tenant by `src/pages/sitemap-0.xml.ts`; do not reintroduce the build-time `@astrojs/sitemap` integration
- **RSS:** Blog + changelog feeds via `@astrojs/rss` — endpoints in `src/pages/rss.xml.ts`
- **View Transitions:** `<ViewTransitions />` in `BaseLayout.astro` for smooth page transitions
- LCP < 2s, INP < 200ms, CLS < 0.1

## Navbar and footer harmony

The 1Platform website and Developer share Manrope, the seven tokens, logo,
round navy navbar and this order: Solutions / Soluciones, Infrastructure /
Infraestructura, AI / IA, Blog, Documentation / Documentación, Contact / Contacto.
The CTA is “Hablemos de su proyecto” in Spanish. Contact is the tenant's support
destination, configured for 1Platform as `https://wa.me/50253946564`.
Documentation opens `/docs/saas/1platform-api/getting-started`; the former
`/for-developers/` routes redirect there for this profile and are omitted from
its sitemap. Footer groups are Explore, Resources and 1Platform, with legal
links to published routes. Developer retains native search and technical
navigation; the website retains its real locale selector.

Website sources: `InfrastructureHeader.astro`, `InfrastructureFooter.astro`,
`site-chrome.css`, `site-chrome.ts` and the `components/site-chrome.ts` catalogue.
The original Header/Footer serve other profiles. Developer is a single public
1Platform identity and must never acquire tenant resolution.

External links read tenant destinations. `SITE_DESTINATION_ORIGINS` can map
specific HTTPS origins to configured QA or loopback origins for isolated review.
It does not invent destinations for tenants that lack them. Never ship prototype
localhost links or copy prototype `noindex,nofollow` to indexable public pages.

## Internationalisation

The site is bilingual. **English lives at the root and Spanish under `/es/`** — no English URL
carries a language prefix, because the ~26 English URLs are already indexed and re-prefixing them
would spend that history for nothing.

**Correction (2026-07-29) to the reason, not the layout.** The reason recorded here used to be that
the site "has no mechanism to redirect them (no `_redirects`, no `_headers`, and the document root's
`.htaccess` is excluded from the deploy rsync, so it is not ours to edit)". That stopped being true
when the cPanel channel replaced the rsync deploy: **`deploy/cpanel/htaccess/landing.htaccess` is
versioned in this repo and published as the document root's `.htaccess` with every release** — it is
where `DirectorySlash`, the real 404 and the `www` → apex 301 live, and it is never edited by hand on
the host. The URL layout above still stands, but on its own merits. Anything redirect- or
header-shaped now belongs in that file, under the hard rule documented in
`deploy/cpanel/README.md`: **it may not force HTTPS on the same host** (the Cloudflare zone is
`flexible`, so that loops); changing the host is fine, and `deploy/cpanel/assemble.sh` fails the
build on the difference.

**One source of layout, two sources of text.** A page's markup lives once in
`src/page-content/<Name>.astro`; its copy lives beside it in `src/i18n/messages/pages/<slug>.ts`
with English and Spanish in the same file; and `src/pages/<slug>.astro` plus
`src/pages/es/<slug>.astro` are three-line shells that declare the two routes. Astro does not
generate the second tree from config — every `/es/` route exists because a file declares it.

- `useI18n(Astro.url.pathname)` returns `{ t, l, locale }`. `t()` translates and **throws** on an
  unknown key; there is no fallback to English, deliberately, because a silent fallback produces
  half-translated pages nobody notices. `l()` localises an internal path and passes absolute URLs,
  `mailto:` and fragments through untouched. **Every internal href goes through `l()`.**
- Message modules register themselves by existing (`import.meta.glob`), so no shared index file
  has to be edited to add a page. Two modules defining the same key fails the build.
- A key consumed through a CONTENT TABLE (the home's personas/modules/pricing/FAQ
  tables) is declared with `i18nKey('…')` from `src/i18n/key.ts` — the explicit
  marker `tests/i18n-catalogue.spec.ts` counts as a reference, since the
  extractor cannot follow a variable into `t()`.
- Parity is enforced twice: `defineMessages` types Spanish against English (a compile error), and
  `assertParity()` in `src/i18n/index.ts` throws during **every build**, because `astro build`
  does not typecheck and a guarantee that depends on remembering to run `npm run typecheck` is
  not one.
- Dates: `formatDate(date, locale)`. Never `toLocaleDateString('en-US')` — the guard rejects a
  pinned locale tag.
- Collections carry their locale in the **directory** (`src/content/blog/{en,es}/`), paired by a
  required `translationKey`. Read them only through `src/i18n/collections.ts`; a bare
  `getCollection` is unfiltered and will mix languages.
- **`hreflang` is the single source of truth for "a translation exists".** The same `alternates`
  map produces the `<head>` block, the language control's destinations, and the target the
  first-visit script redirects to. A page with no twin simply omits that locale, and all three do
  the right thing without any of them knowing why.
- Legal policies are the exception to the catalogue: their prose lives in a partial per language
  (`src/page-content/legal/*.{en,es}.astro`), because a legal text in two languages is two
  documents, not one document with substituted labels. Only title and description are catalogued.

Language selection on first visit happens in an inline blocking script in `BaseLayout.astro`,
emitted **after** the `hreflang` block it reads. Spanish and non-English browsers go to `/es/`;
English browsers stay; the `1p_lang` cookie always wins; and **`/es/` is never redirected**, which
protects shared links and keeps Googlebot — which renders JS as en-US — from being bounced out of
the Spanish tree.

Verify with `npm test` (the complete Playwright suite against the real `dist/server/entry.mjs`) and `npm run check`
(design-system guard plus its 24 self-tests).

## Accessibility Requirements

- Semantic HTML: `<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<footer>`
- Skip-to-content link as first DOM element
- `:focus-visible` ring on ALL interactive elements — never `outline: none` alone
- `prefers-reduced-motion`: wrap all animations in media query, provide static fallbacks
- Images: descriptive `alt`, explicit `width`/`height`, decorative icons get `aria-hidden="true"`
- Forms: every input needs `<label>`, correct `type`/`inputmode`, `aria-live="polite"` for dynamic output
- Mobile: `viewport` meta (NEVER `user-scalable=no`), 48px min tap targets, `touch-action: manipulation`
- `<button>` for actions, `<a>` for navigation — never `<div onclick>`

## Performance Rules

- Images: Use Astro's `<Image />` component from `astro:assets` (auto WebP, srcset, lazy loading)
- Fonts: self-host WOFF2 in `public/fonts/`, preload the critical faces in `BaseLayout.astro`, `font-display: swap`, **4 families max** (display / text / mono / editorial serif), latin subsets, weights kept to what is actually used
- JS: zero by default on every page but the home — never add `client:*` to
  presentational components (the guard rejects it). The home has a **64 KB
  gzip** public-JS ceiling, enforced statically and by
  `tests/js-budget.spec.ts` over the network. Do not add WebGL or a new runtime
  dependency to cross that boundary.
- CSS: scoped `<style>` per component + global CSS. Astro bundles and minifies automatically
- Animations: only `transform`/`opacity`, never `transition: all`

## Copy Conventions

- Active voice, second person, use numerals
- **Sentence case for headings.** Exceptions: the brand line "One Platform. Every Solution.",
  proper product names ("Online Store", "Electronic Invoicing"), and CTA button labels
- Curly quotes, ellipsis `…`, non-breaking spaces before units
- Specific CTA labels: "Get Started Free", "View API Docs" — never "Click Here"
- **Never state a number you cannot source.** No competitor prices, no traction metrics, no
  "replaces N tools" count. Claims are qualitative and checkable, or they are cut

## Messaging Strategy

- **Core message:** "One platform. Every solution."
- **Pillars:** Unified Platform, AI-Powered Pipeline, End-to-End Ecosystem, Scalable by Design, Interconnected Services
- **Pattern:** Comparison framed as unified vs fragmented — by capability and experience, never by invented competitor pricing. Header, page and footer CTAs are derived from the tenant's configured destinations; omit them when the destination is absent rather than inventing a link.
- **"Replaces" positioning:** Each solution names generic tool categories it replaces (never competitor brand names)
- **Infrastructure narrative:** Build a platform, connect existing systems and incorporate AI. Content and SEO remain editorial capabilities, not the primary commercial pitch. Atlas and Bowerbird are independent products by 1Platform Labs.

## Restrictions (NEVER)

- Never use `client:*` on presentational components; the home's JS budget is
  64 KB gzip (rule 14) and every other page stays effectively zero
- Never expose provider names on client-facing pages (only in Privacy Policy)
- Never `outline: none` without replacement focus indicator
- Never `user-scalable=no` or `maximum-scale=1`
- Never `transition: all` — list specific properties
- Never skip heading levels (H1 → H3 without H2)
- Never `<div onclick>` — use `<button>` or `<a>`
- Never put content images in `public/` — use `src/assets/` + `<Image />`
- Never animate without `@media (prefers-reduced-motion: no-preference)` wrapper

## Verification (after implementation)

GitHub Actions only builds and publishes (`.github/workflows/prod.yml`, on
`push: [main]` / manual). There is NO pull-request CI: typecheck, build,
design/provider guards, functional Playwright, the container-pinned visual
comparison, the byte-for-byte baseline, gitleaks, SonarCloud and the served-claims
scan run locally (`/local-checks`) before the PR and again on the final SHA from
`/deploy-prod`. Run the gates locally before opening a PR:

```bash
npm run build            # Must succeed, zero errors — BEFORE check (rule 14 measures dist/)
npm run check            # Design-system/provider guard + its negative self-tests
npm test                 # Playwright tests against dist/server/entry.mjs
npm run typecheck        # astro check
npm run test:visual      # visual baseline, compared in the Playwright container
npm run check:baseline -- --explain   # byte-for-byte non-regression of 1platform.pro
npm run test:branding-content         # per-tenant content preparation
bash deploy/cpanel/activate-graft.test.sh   # deploy channel gate (needs GNU mv)
SERVED_CLAIMS_TARGET=prod npx playwright test -c playwright.served-claims.config.ts   # served claims over PROD
# Lighthouse (local): Performance 90+ on the home (95+ elsewhere), A11y 100, SEO 100
# Media: node scripts/capture-product-media.mjs --check (OCR gate; MEDIA_REQUIRED=1 pre-merge)
# Test keyboard nav: Tab, Enter, Escape on all pages
# Test prefers-reduced-motion: all animation has a static fallback
```

## Version

Versioned in `package.json`; `prod.yml` auto-bumps it on merge to `main`, so **never bump
it by hand** — update `CHANGELOG.md` only.

## Path Aliases (tsconfig.json)

- `@layouts/*` → `src/layouts/*`
- `@components/*` → `src/components/*`
- `@styles/*` → `src/styles/*`
- `@scripts/*` → `src/scripts/*`
- `@content/*` → `src/content/*`
- `@assets/*` → `src/assets/*`
