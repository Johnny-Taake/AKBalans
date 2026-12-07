# Offline animation sources

The production UI plays transparent animated WebP elements, not these source
scenes. Water normally remains live WebGL; the exceptional low-capability fallback is documented below.

- `../animations/top.js`: original top, lighting, shadows and exposure blur.
- `AnimatedAboutLogoSource.vue`: original ball orbit, grain, lighting and shadow.
- `../utils/ballLighting.ts`: one-time lighting decomposition used by the source.
- `../../render-brand.html`: development-only capture entry, omitted from Vite build.

Run from `frontend` with Chrome, FFmpeg (libwebp_anim), and puppeteer-core available:

```sh
npm run dev -- --host 127.0.0.1 --port 5187 --strictPort
# In another terminal:
node scripts/render-brand-elements.mjs
# Re-record only the about ball after changing logo-motion.css:
node scripts/render-brand-elements.mjs --ball-only
```

Set `PUPPETEER_MODULE` to an installed puppeteer-core ES module path if it is not
in node_modules. `CHROME_PATH`, `RENDER_URL`, and `RENDER_WORK` are configurable.
The recorder uses 30 fps, writes temporary PNG frames outside the repository,
and publishes complete files to `src/assets/recorded` after encoding.

The top is rendered at 1280×752 and cropped to x=152, y=160, width=754,
height=592. `RecordedTop.vue` places it back into this coordinate system and
scales the composition to cover its container. Update both if camera/framing changes.
The ball uses source viewBox 326 525 948 910 at 632×607. Its 9.8-second loop
includes the idle interval; identical idle frames are merged by the encoder.

Current files: top ≈1.7 MiB, ball ≈4.7 MiB, static top ≈13 KiB. Transparent
recordings reduce live rendering work, but cost more download bytes than the
procedural scene alone. No background photograph or stationary triangle is
repeated inside the recordings. Reduced-motion displays use static artwork.

## Exceptional water fallback

The normal hero still uses the original live water simulation. Before importing
Three.js, `water-capability.ts` checks WebGL2, the actual half-float framebuffer,
and a small allowlist of known weak Android GPUs (including Mi A2 Lite / Adreno
506). RAM, CPU count, screen size and browser age alone never select a recording.
Unknown devices keep the live scene. Confirmed initialization/render failures or
context loss also switch to the recording; if video cannot decode, the existing
static water image remains visible.

`recorded-water.ts` loads only the matching portrait/landscape MP4. It follows
the video's presented frame time for the two button jumps; pointer interactions
do not affect the water. The consultation button still opens its normal form.
Playback pauses offscreen and in hidden tabs. Reduced motion remains static.

To rebuild the clips from the **unchanged** live solver:

```sh
# With the dev server running, and puppeteer-core, Chrome and FFmpeg available:
node scripts/render-water-fallback.mjs
# Rebuild only the portrait clip when desktop composition has not changed:
node scripts/render-water-fallback.mjs --portrait-only
```

The same `PUPPETEER_MODULE`, `CHROME_PATH`, `RENDER_URL` and `RENDER_WORK`
environment variables as the brand recorder are supported. The recording is
18 seconds at 30 fps, in 768×432 and 432×768. The first pair of jumps starts
immediately at 0 seconds and finishes at 1.8 seconds, just like every repeat. Later idle pairs
are suppressed **only during recording**, allowing the solver to settle fully.
During the last quiet second the video blends to the frame at 0 seconds, which
is the repeat point. The two timings in `recorded-water.ts` must stay aligned
with the recorder if the source idle animation changes.

Open `/hero-preview.html` on the dev server to view the full hero with
**Запись / Живая вода / С начала** controls. This separate HTML entry is omitted
from production builds. Its Vue provider affects only its own component tree;
the application has no query parameter or persisted setting to force this mode.

The about logo fetches its unchanged WebP ahead of time, but creates the animated
image only when at least 60% of the logo is visible and the site loader has gone.
Its first appearance starts at frame zero; later visits do not restart the loop.

The Hero composition centres the headline and action at one-third and two-thirds
of the small viewport height, with intrinsic grid minimums for short screens.
Both recorded impacts are at two-thirds height; `water-recording-layout.ts` is
shared by the recorder and playback crop so they cannot drift independently.
Safari reserves the additional large-viewport area below this composition.
