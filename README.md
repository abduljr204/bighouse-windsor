# Big House: Painting & Mudding (demo)

Demo website for Big House Painting & Mudding in Windsor, Ontario. Static site, hosted on GitHub Pages.

## What's in it
- **Cinematic entrance** (`js/main.js`, `runIntro`): a canvas drywall wall with cracks that get mudded over, then a paint roller rolls fresh paint across the screen and the page assembles underneath. Horizontal on desktop, top-to-bottom on phones. Plays once per browser session; skipped for reduced-motion users. Tap or press a key to skip.
- **Before/after sliders** with a paint-roller handle: mouse drag, touch swipe (vertical scrolling still works), and arrow keys.
- **Scroll animations** (GSAP + ScrollTrigger): brush strokes under headings, photos rolled in from bare drywall, a fresh coat rolled across each section edge, cards assembling, counting stats.
- Mobile hamburger menu, floating "Get a free quote" + call buttons, quote form that opens a pre-filled text message.

## Files
- `index.html`, `css/style.css`, `js/main.js`
- `js/vendor/` – GSAP 3 and ScrollTrigger (self-hosted, no CDN)
- `img/` – optimized WebP photos and the drywall / paint textures

Built by Abdul BenHassan.
