import logo from '@/assets/images/logo_texture.webp';

let cached: Promise<{ light: string; grain: string }> | undefined;

// Decompose once, not per frame. Inverse soft-light preserves the source
// appearance at rest; only the fine detail layer rotates during animation.
export function prepareBallLighting() {
  return cached ??= (async () => {
    const image = new Image();
    image.src = logo;
    await image.decode();
    const full = document.createElement('canvas');
    full.width = full.height = 1600;
    const context = full.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(image, 0, 0, 1600, 1600);
    const source = context.getImageData(546, 916, 508, 514);
    context.clearRect(0, 0, 1600, 1600);
    context.filter = 'blur(18px)';
    context.drawImage(image, 0, 0, 1600, 1600);
    const lighting = context.getImageData(546, 916, 508, 514);
    const crop = document.createElement('canvas');
    crop.width = 508; crop.height = 514;
    const output = crop.getContext('2d')!;
    for (let i = 0; i < source.data.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const b = lighting.data[i + c]! / 255;
        const original = source.data[i + c]! / 255;
        const d = b <= .25 ? ((16*b - 12)*b + 4)*b : Math.sqrt(b);
        const denominator = original <= b ? 2*b*(1-b) : 2*(d-b);
        source.data[i+c] = Math.round(255 * Math.max(0, Math.min(1,
          .5 + (original-b)/Math.max(.001, denominator))));
      }
      source.data[i+3] = 255;
    }
    // A subtle fixed fill light on the lower third softens the dark rim.
    // Apply after extracting grain so texture contrast stays unchanged.
    for (let y = 0; y < 514; y++) {
      const t = Math.max(0, Math.min(1, (y / 513 - .65) / .35));
      const lift = 16 * t * t * (3 - 2 * t);
      for (let x = 0; x < 508; x++) {
        const i = (y * 508 + x) * 4;
        for (let c = 0; c < 3; c++) {
          lighting.data[i + c] = Math.min(255, lighting.data[i + c]! + lift);
        }
      }
    }
    output.putImageData(lighting, 0, 0);
    const light = crop.toDataURL();
    output.putImageData(source, 0, 0);
    return { light, grain: crop.toDataURL() };
  })();
}
