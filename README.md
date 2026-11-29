# Al-Wosabe public site

Next.js bilingual public catalog. Mobile performance changes, reproducible validation, measurements and remaining production checks are documented in [docs/performance/REPORT.md](docs/performance/REPORT.md).

Deployment order: back up the database; apply the API's additive marketing/SEO migrations; deploy API; deploy Admin and Landing; configure providers and permissions; verify with the owner's platform tools. The API owns the delivery worker and encrypted secrets.

Copy the variable names in `.env.example` to your deployment configuration. `SITE_URL` is the server-only canonical origin. Set `SITE_INDEXABLE=true` only on the canonical production deployment and allow indexing in SEO settings. `API_URL` is used on the server and `NEXT_PUBLIC_API_URL` is the public API origin, with CORS configured on the API. Never expose provider tokens or preview signing keys through public environment variables.

`/sitemap.xml` is an index of numbered XML shards. SEO changes invalidate Next fetch tags immediately when the configured webhook succeeds. Redirect maps refresh within60 seconds; sitemap HTTP responses can be cached for300 seconds. Preview reads always bypass cache and exclude tracking.

Owner configuration, deployment and verification: `../OWNER_ACTIONS.md`. Full implementation inventory and limits: `../IMPLEMENTATION_REPORT.md`. Backend provider contracts and retention: `../al-wosabe-api/docs/MARKETING_BACKEND.md`.

## Public light theme

The public site uses a permanent light industrial theme, including navigation, hero/showcase, timeline, distribution map, branch dialogs, quote CTA, footer and internal pages. Semantic Tailwind v4 tokens in `src/app/globals.css` define page/surface colors, content, outlines and accessible orange text. Original ink and brand tokens retain their values; orange buttons keep dark text. The map SVG keeps its original geometry, and Arabic text anchors account for RTL. Logos display in their original colors. The hero divider is CSS rather than the former dark image.

This is a presentation change. API/data contracts, catalog variants, cart storage, checkout, SEO, locales, animations, Alexandria, dependencies and deployment configuration are retained. Catalog filters also have bilingual accessible names.

Validation commands:

```text
npm run build
npm run test:catalog-light
node --test scripts/performance/route-segment.test.mjs
node scripts/performance/fixture-api.mjs
node scripts/performance/regression.mjs http://127.0.0.1:3100
node scripts/performance/routes.mjs http://127.0.0.1:3100
node scripts/performance/motion.mjs http://127.0.0.1:3100
node scripts/performance/light-theme.mjs http://127.0.0.1:3100
node scripts/performance/theme-comparison.mjs http://127.0.0.1:3101 http://127.0.0.1:3100 3
```

Browser tools live outside application dependencies. Set `PERF_TOOLS_DIR` to an external package directory containing Playwright and `@axe-core/playwright` (plus Lighthouse and `chrome-launcher` for comparison), and `CHROME_PATH` if Chrome is elsewhere. Serve the production build on port 3100 with `API_URL=http://127.0.0.1:4100`, the existing `SITE_URL` and the media hostname already used by the API in `MEDIA_HOST`. Set `PERF_API_URL=http://127.0.0.1:4100` for the route check. The comparison uses an unchanged production build on port 3101 with the same API and media settings. These are local process settings; deployment environment files need no edits.

The fixture proxy permits only reads; quote submissions are intercepted in the browser. Regression checks use the current variant-aware cart contract and v2 storage. Theme checks cover Arabic/English, 390/768/1440px, light rendering even under a dark system preference, navigation states, on-canvas map labels, dialogs, overflow, homepage WCAG checks, and internal-page contrast/form labels. Existing CMS article HTML is retained; content-authoring issues such as a missing image alt attribute are outside the internal-page theme audit. Screenshots and JSON results are written under the ignored `artifacts/performance/` directory.

### Validation snapshot — 2026-11-29

Production build/TypeScript, 8 cart/localization tests, 3 route-segment tests, 6 SSR/UI/cart/consent cases, 20 route/SEO cases, all 44 light-theme cases and the motion regression passed. Homepage WCAG checks and internal-page contrast/form-label checks reported zero violations. Map path geometry is identical to baseline `b631a05`; data/API files and the Admin/API repositories have no changes.

Three retained Lighthouse runs per device, after warming both builds against the same read-only fixture API, produced these medians:

| Metric | Mobile before | Mobile after | Desktop before | Desktop after |
| --- | --- | --- | --- | --- |
| Performance | 85 | 80 | 99 | 100 |
| LCP | 3.951 s | 4.033 s | 0.837 s | 0.371 s |
| TBT | 192.5 ms | 298 ms | 38.2 ms | 22.6 ms |
| CLS | 0 | 0 | 0 | 0 |

These are local lab samples, not production field metrics. Mobile scores ranged 77–98 before and 79–81 after; the five-point median decrease is recorded rather than presented as a speed improvement. Compiled static CSS decreased from 63,955 to 56,885 bytes (11.1%); JavaScript changed from 826,825 to 827,238 bytes (+0.05%). No runtime dependencies were added.
