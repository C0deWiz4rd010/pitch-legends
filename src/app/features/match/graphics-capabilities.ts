import type { GraphicsPrefs } from '../../core/graphics-prefs';

export interface GraphicsAdapter {
  software: boolean;
  integrated: boolean;
}

let adapter: GraphicsAdapter | undefined;

export function classifyGraphicsAdapter(renderer: string): GraphicsAdapter {
  const software = /swiftshader|llvmpipe|softpipe|software|basic render driver|\bwarp\b/i.test(renderer);
  const integrated = /intel.*(?:\bu?hd\b|iris|uhd graphics)|amd radeon(?:\(tm\))? graphics/i.test(renderer);
  return { software, integrated };
}

/** Read the adapter once. The hardware class matters before antialiasing and shader variants are chosen. */
export function graphicsAdapter(): GraphicsAdapter {
  if (adapter) return adapter;
  const gl = document.createElement('canvas').getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
  if (!gl) return { software: false, integrated: false };
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
  adapter = classifyGraphicsAdapter(name);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return adapter;
}

/** Phones and software rendering keep the lighter figures built in code. */
export function supportsModelledFigures(): boolean {
  return !usesSoftwareGraphics() && !(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
}

/** One answer for match, studio and portraits, so a player looks the same everywhere. */
export function wantsModelledFigures(prefs: GraphicsPrefs): boolean {
  return prefs.figures !== 'classic' && supportsModelledFigures();
}

export function usesSoftwareGraphics(): boolean {
  return graphicsAdapter().software;
}
