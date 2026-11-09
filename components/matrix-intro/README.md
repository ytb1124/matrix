# MATRIX introduction

Adapted from the supplied `matrix-intro/src/intro` prototype (“무대가 완성되기까지”).
The original delivery and its design references remain in the supplied folder.

- `app/about/page.tsx` composes the introduction with the existing `SiteHeader` and
  `SiteFooter`. The home page reuses that page.
- `MatrixIntro.module.css` isolates the page's styles. White surfaces, existing
  typography, restrained button shapes and the MATRIX logo match the live site.
- `scene/palette.ts` mirrors the CSS palette for the lazy-loaded Three.js scene.
- `timelineStore.ts` accounts for the 64px shared sticky header and the intro's
  own end, so the footer does not change the final scene's timing.
- `content/links.ts` uses local routes. `lib/intro-data.ts` reads current registered
  venues and approved, public, consenting engineers on the server for each request.
  `content/data.ts` defines only the public presentation fields. No fictional
  fallback data is used; empty results and failed reads have distinct states.
- Unknown capacities stay unknown, and seat/standing figures keep their labels.
  Specification metadata describes venue-level provenance, without claiming
  that an individual field was verified or inventing a confirmation date.
- Venue rows use registered photos in cover/sort order; comparisons show the
  selected venue covers. Public engineer rows use their registered profile images.
  `IntroPhoto` reserves image space, loads lazily and tries the next venue image
  after a load failure. Missing images use neutral icons, never stock photos.
- The logo is the existing `/matrix-logo.png`. Documents, geometry and textures
  are generated locally by the supplied artwork code. No remote media is needed.
- Hero and finale use `IntroActions`: a Kakao login CTA reuses the site's OAuth
  helper and returns to `/account`. Signed-in visitors see profile management.
  The login page remains the fallback before auth initializes or after a failure.
- The hero groups venue and engineer buttons below its headline and description,
  with venue browsing emphasized and account access styled as a secondary link.
  `showExplore={false}` keeps those links from repeating beside the login CTA.
- Three.js and its RoomEnvironment helper are MIT licensed. The delivered
  original artwork is authorized for use within this project by its asset notes.

## Review

- `/` and `/about`: complete introduction.
- `/about?webgl=off`: two-dimensional fallback.
- `/about?motion=reduce`: reduced-motion rendering.
- `/about?quality=low`: reduced rendering quality; mobile selects this by default.

The normal readable document is server-rendered. Scroll enhancement activates on
mount; 3D loads separately. Leaving the page releases observers, event handlers
and scene resources. The shared site's authentication and data access are unchanged.

## Mobile flow

Mobile and desktop use the same scroll timeline, 64 tiles, grid alignment, logo flip,
connection signals, selection highlights and stage finale. Portrait framing fits
the aligned grid to 86% of viewport width, above the story copy. Landscape keeps
the side-by-side composition. There is no separate mobile step selector.

Mobile quality uses one instanced draw for the 64 tile bodies, skips environment
map generation and shadow passes, and starts with a pixel ratio capped at 1.25.
Slow frames can lower resolution to 0.85 without removing scene stages. The cap
survives viewport resizes. Touch ripples fire on short taps, not scroll starts.
Exploration lists scroll with the document rather than inside a pinned panel.

For deployment checks, `?perf=1` exposes a rolling 90-frame sample in the canvas
`data-performance` attribute (FPS, maximum frame interval, draw calls and pixel ratio).
No overlay or telemetry is enabled for ordinary visitors. Browser measurements
reflect the current device, not a guarantee for every phone.

Portrait story copy has an opaque surface sized by its content. The longer trust
section reserves space for the full-size grid, then scrolls its copy in the document.
Its text and controls remain available throughout the mobile scroll range; desktop
reveal timing is restored outside portrait phone layouts.
