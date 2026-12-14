# StudyTrack Performance Audit

Updated: 2026-12-15

## Scope

This is a local development-server baseline, not a production Lighthouse
environment. Landing-page timing was measured with the browser Performance API.
Route JavaScript sizes and route generation came from the production build.

## Landing-page browser baseline

| Metric | Result |
|---|---:|
| TTFB | 88 ms |
| DOM content loaded | 164 ms |
| Load event | 506 ms |
| Resource count | 7 |
| Layout CSS resource | 8,719 bytes |
| Main app resource | 1,775,034 bytes |

This run used the Next development server and therefore includes development
runtime overhead. It is a repeatability baseline, not a production Core Web
Vitals claim.

## Production route bundle sizes

| Route | Route type | First-load JS |
|---|---|---:|
| `/` | static | 106 kB |
| `/login` | dynamic | 174 kB |
| `/dashboard` | dynamic | 106 kB |
| `/analytics` | dynamic | 106 kB |
| `/calendar` | dynamic | 109 kB |
| `/goals` | dynamic | 188 kB |
| `/history` | dynamic | 192 kB |
| `/planner` | dynamic | 190 kB |
| `/session` | dynamic | 190 kB |
| `/settings` | dynamic | 188 kB |
| `/privacy` | static | 170 B route payload |

Shared first-load JavaScript: 103 kB. Largest reported route first loads are
history and planner/session/settings areas at 188–192 kB.

## Assets and rendering

- No content images were observed in the audited landing render.
- No console errors or failed application requests were observed in the public
  route pass.
- The landing page loaded 7 resources in the development browser baseline.
- Layout shift, Lighthouse field metrics, mobile CPU throttling, network
  throttling, API waterfalls, duplicate-request counts, dashboard cold load,
  analytics, and history loading are not yet measured.

## Optimization status

No optimization was made in this pass. The existing build already isolates
Windows production output and serializes webpack where needed. Before changing
code, Lighthouse and throttled mobile measurements are required so that
optimizations can have before-and-after evidence.

## Required follow-up

Run an authorized production environment or a production server with:

- Lighthouse mobile and desktop for `/`, `/dashboard`, `/analytics`, and
  `/history`.
- 4G/CPU 4x throttled landing and primary-journey passes.
- Resource, transfer-size, request-waterfall, and duplicate-request review.
- CLS and layout-shift attribution.
- Authenticated route cold loads using a dedicated test account.

## Browser follow-up status — 2026-12-15

Authenticated route navigation was exercised locally with the dedicated test
account. The integrated browser environment did not expose DevTools
throttling/Lighthouse controls or exact requested mobile viewport widths, so
CLS, CPU/network throttling, Lighthouse, and API-waterfall measurements remain
unperformed.
