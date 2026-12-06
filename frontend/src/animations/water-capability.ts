export type WaterMode = 'live' | 'known-low-end' | 'webgl-unavailable' | 'float-target-unavailable';

// Deliberately narrow: memory, core count, viewport and OS age alone are not
// evidence that this scene cannot run. Unknown hardware keeps the live scene.
export function isKnownWeakWaterDevice(userAgent: string, renderer = ''): boolean {
  if (!/Android/i.test(userAgent)) return false;
  if (/\bMi A2 Lite\b/i.test(userAgent)) return true;
  return /Adreno\s*(?:\(TM\))?\s*(?:304|305|306|308|405|505|506)\b/i.test(renderer)
    || /Mali[- ](?:400|450|T720|T820)\b/i.test(renderer)
    || /PowerVR\s+(?:GE8100|GE8300)\b/i.test(renderer);
}

export function chooseWaterMode(canvas: HTMLCanvasElement): WaterMode {
  if (isKnownWeakWaterDevice(navigator.userAgent)) return 'known-low-end';
  let gl: WebGL2RenderingContext | null = null;
  let mode: WaterMode = 'live';
  try {
    // Reuse this context in Three.js rather than allocating another GPU context.
    gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' });
    if (!gl || gl.isContextLost()) return 'webgl-unavailable';
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : '';
    if (isKnownWeakWaterDevice(navigator.userAgent, renderer)) {
      mode = 'known-low-end';
    } else {
      // Test the actual half-float render target required by the solver.
      gl.getExtension('EXT_color_buffer_float');
      gl.getExtension('EXT_color_buffer_half_float');
      const target = gl.createFramebuffer();
      const buffer = gl.createRenderbuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA16F, 1, 1);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, buffer);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) mode = 'float-target-unavailable';
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
      gl.deleteRenderbuffer(buffer);
      gl.deleteFramebuffer(target);
    }
  } catch {
    mode = 'webgl-unavailable';
  } finally {
    if (mode !== 'live') gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return mode;
}
