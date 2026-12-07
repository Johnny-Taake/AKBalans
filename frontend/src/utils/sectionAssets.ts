import texture from '@/assets/images/background-texture.webp';
import stones from '@/assets/images/Stones.webp';
import logo from '@/assets/images/logo_texture.webp';
import plate from '@/assets/images/logo-recess-plate.webp';
import water from '@/animations/assets/hero-water-fallback.jpg';

// Discover CSS/SVG images before their asynchronously imported components mount.
// Keep recordings, WebGL and third-party maps out of this small static cache.
const assets: Record<string, string[]> = {
  about: [texture, logo, plate],
  advantages: [texture, stones],
  hero: [water],
};
const images = new Map<string, { image: HTMLImageElement; ready: Promise<void> }>();
export function prepareSectionAssets(id: string): Promise<void> {
  return Promise.all((assets[id] || []).map(url => {
    const cached = images.get(url);
    if (cached) return cached.ready;
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    const ready = image.decode().catch(() => { images.delete(url); });
    images.set(url, { image, ready });
    return ready;
  })).then(() => {});
}
