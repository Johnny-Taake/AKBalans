# Offline animation sources

The production UI plays transparent animated WebP elements, not these source
scenes. Water remains live WebGL and is deliberately excluded from recording.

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
