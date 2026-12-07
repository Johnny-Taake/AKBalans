import landscape from '@/assets/recorded/water-landscape.mp4';
import portrait from '@/assets/recorded/water-portrait.mp4';
import type { AnimationScene } from './types';
import { WATER_RECORDING_IMPACT } from './water-recording-layout';

// These times match scripts/render-water-fallback.mjs. Every cycle, including
// the first appearance, begins with the same pair of jumps on calm water.
export const WATER_LOOP_START = 0;
export function recordedWaterOffset(time: number): number {
  const elapsed = time - WATER_LOOP_START;
  return elapsed >= 0 && elapsed < 1.8 ? -3 * Math.sin(Math.PI * 2 * elapsed / .9) : 0;
}

export function createRecordedWater(host: HTMLElement, button: HTMLButtonElement): AnimationScene {
  const video = document.createElement('video');
  video.className = 'scene-background__recording';
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.disableRemotePlayback = true;
  video.setAttribute('aria-hidden', 'true');
  video.style.cssText = 'position:absolute;left:0;width:100%;max-width:none;object-fit:fill;visibility:hidden;pointer-events:none';
  host.append(video);
  const events = new AbortController();
  let disposed = false, wanted = false, buttonVisible = false, loaded = false;
  let frame = 0, frameIsVideo = false, offset = 0, source = '', restoreTime = 0;
  let resolveReady!: () => void, rejectReady!: (reason: Error) => void;
  const ready = new Promise<void>((resolve, reject) => { resolveReady = resolve; rejectReady = reject; });
  function setOffset(time: number) {
    offset = recordedWaterOffset(time);
    button.style.translate = `0 ${offset}px`;
  }
  function cancelFrame() {
    if (frameIsVideo) video.cancelVideoFrameCallback(frame);
    else cancelAnimationFrame(frame);
    frame = 0;
  }
  function followFrame() {
    cancelFrame();
    if (disposed || video.paused || !wanted) return;
    if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) {
      frameIsVideo = true;
      frame = video.requestVideoFrameCallback((_now, metadata) => {
        setOffset(metadata.mediaTime);
        followFrame();
      });
    } else {
      frameIsVideo = false;
      frame = requestAnimationFrame(() => { setOffset(video.currentTime); followFrame(); });
    }
  }
  function play() {
    if (!loaded || !wanted || !buttonVisible || disposed) return;
    // Keep a still frame if the browser forbids even muted inline playback.
    void video.play().then(followFrame).catch(() => { cancelFrame(); button.style.translate = ''; });
  }
  function pause() {
    video.pause();cancelFrame();offset = 0;button.style.translate = '';
  }
  function resize(width: number, height: number) {
    const rect = host.getBoundingClientRect(), target = button.getBoundingClientRect();
    const y = Math.max(.1, Math.min(.9, (target.top + target.height / 2 - rect.top - offset) / height));
    const orientation = width > height ? 'landscape' : 'portrait';
    const impactY = WATER_RECORDING_IMPACT[orientation];
    // Match the recording's impact to the actual button, including safe areas
    // and short layouts, using the same composition as the live scene.
    const videoHeight = height * Math.max(y / impactY, (1 - y) / (1 - impactY));
    video.style.height = `${videoHeight}px`;
    video.style.top = `${height * y - videoHeight * impactY}px`;
    const next = orientation === 'landscape' ? landscape : portrait;
    if (next === source) return;
    restoreTime = loaded ? video.currentTime : 0;
    loaded = false;pause();video.style.visibility = 'hidden';
    source = next;video.src = source;video.load();
  }
  video.addEventListener('loadeddata', () => {
    if (disposed) return;
    loaded = true;
    if (restoreTime > 0) video.currentTime = Math.min(restoreTime, video.duration - 1 / 30);
    video.style.visibility = 'visible';resolveReady();play();
  }, { signal: events.signal });
  video.addEventListener('playing', followFrame, { signal: events.signal });
  video.addEventListener('ended', () => {
    // The final frame was blended to this exact quiet frame during encoding.
    video.currentTime = WATER_LOOP_START;setOffset(WATER_LOOP_START);play();
  }, { signal: events.signal });
  video.addEventListener('error', () => {
    pause();video.style.visibility = 'hidden';rejectReady(new Error('Recorded water unavailable'));
  }, { signal: events.signal });
  const observer = new IntersectionObserver(([entry]) => {
    buttonVisible = !!entry && entry.intersectionRatio >= .8;
    if (buttonVisible) play();else pause();
  }, { threshold: [0, .8] });
  observer.observe(button);
  resize(host.clientWidth, host.clientHeight);
  return {
    ready, resize,
    render() { /* Video decoding owns the clock; never advance it from RAF. */ },
    resume() { wanted = true;play(); },
    pause() { wanted = false;pause(); },
    dispose() {
      disposed = true;wanted = false;pause();observer.disconnect();events.abort();
      video.removeAttribute('src');video.load();video.remove();
    },
  };
}
