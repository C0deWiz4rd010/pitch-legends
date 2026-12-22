import { Injectable, InjectionToken, inject } from '@angular/core';
import { Player } from '../../models/player.model';
import { Team } from '../../models/team.model';
import { KitDesign } from '../../models/visual.model';
import { HAIR_COLORS, SKIN_COLORS, resolvePlayerLook } from '../player-appearance';
import { createPixelRamp, kitVisualSignature } from '../kit-visuals';
import { EYE_COLORS, HAIR_CATALOG } from '../../data/player-look-catalog';
import { mixHex } from '../visual-identity';
import { GraphicsPrefsService } from './graphics-prefs.service';

export const PORTRAIT_RENDERER_LOADER = new InjectionToken<() => Promise<typeof import('../../features/match/footballer-portrait')>>('Portrait renderer loader', {
  providedIn: 'root', factory: () => () => import('../../features/match/footballer-portrait'),
});

@Injectable({ providedIn: 'root' })
export class PortraitService {
  private readonly loadRenderer = inject(PORTRAIT_RENDERER_LOADER);
  private readonly graphics = inject(GraphicsPrefsService);
  private renderer?: Promise<typeof import('../../features/match/footballer-portrait')>;
  private readonly cache = new Map<string, string>();
  private cacheBytes = 0;

  private readonly inFlight = new Map<string, { promise: Promise<string>; consumers: (() => boolean)[] }>();
  private epoch = 0;

  portrait(player: Player, team?: Team, signal?: AbortSignal): Promise<string> {
    return this.image(player, portraitKit(player, team), false, signal);
  }

  /** Gallery thumbnails share the look without a GPU readback for each tile. */
  thumbnail(player: Player, team?: Team): string {
    return playerFallbackPortrait(player, portraitKit(player, team), false);
  }

  figure(player: Player, kit: KitDesign, signal?: AbortSignal): Promise<string> {
    return this.image(player, kit, true, signal);
  }

  /** Finish/cancel menu work and release its context before preparing the pitch. */
  async releaseGraphics(): Promise<void> {
    await Promise.all([...this.inFlight.values()].map(job => job.promise));
    const module = await this.renderer;
    module?.disposePortraitRenderer();
  }

  private image(player: Player, kit: KitDesign, full: boolean, signal?: AbortSignal): Promise<string> {
    if (signal?.aborted) return Promise.resolve('');
    const prefs = this.graphics.prefs();
    const key = `three-v3|${prefs.figures ?? 'modelled'}|${full}|${player.id}|${JSON.stringify(player.visuals)}|${JSON.stringify(player.appearanceOverride)}|${player.equipment?.look ?? ''}|${player.positionGroup}|${player.kitNumber}|${kitVisualSignature(kit)}`;
    const cached = this.cache.get(key);
    if (cached) return Promise.resolve(cached);
    const active = this.inFlight.get(key);
    if (active) { active.consumers.push(() => !signal?.aborted); return active.promise; }
    const epoch = this.epoch;
    const consumers = [() => !signal?.aborted];
    const needed = () => epoch === this.epoch && consumers.some(consumer => consumer());
    const renderer = this.renderer ??= this.loadRenderer().catch(error => {
      this.renderer = undefined;
      throw error;
    });
    const job = renderer
      .then(module => needed() ? module.footballerPortrait(player, kit, full, needed, prefs) : '')
      .catch(() => {
        if (!needed()) return '';
        return playerFallbackPortrait(player, kit, full);
      }).then(uri => {
        if (epoch === this.epoch) {
          if (uri) {
            const bytes = uri.length * 2;
            if (bytes <= 16 * 1024 * 1024) {
              while (this.cache.size >= 256 || this.cacheBytes + bytes > 16 * 1024 * 1024) {
                const oldest = this.cache.keys().next().value!;
                this.cacheBytes -= this.cache.get(oldest)!.length * 2;
                this.cache.delete(oldest);
              }
              this.cacheBytes += bytes;
              this.cache.set(key, uri);
            }
          }
          this.inFlight.delete(key);
        }
        return uri;
      });
    this.inFlight.set(key, { promise: job, consumers });
    return job;
  }

  clear(): void {
    this.epoch++;
    this.inFlight.clear();
    this.cache.clear();
    this.cacheBytes = 0;
  }
}

function portraitKit(player: Player, team?: Team): KitDesign {
  return (player.positionGroup === 'GK' ? team?.visuals.kits.goalkeeper : team?.visuals.kits.home) ?? neutralKit();
}

export function playerFallbackPortrait(player: Player, kit: KitDesign, full: boolean): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return kitSilhouetteUri(kit, player.kitNumber, full);
    const look = resolvePlayerLook(player.visuals, player.appearanceOverride, player.equipment?.look);
    const skin = SKIN_COLORS[look.face.skin], hair = HAIR_COLORS[look.hair.color];
    const skinRamp = createPixelRamp(skin);
    const widths = [22, 28, 26, 27, 24, 25, 24, 27];
    const width = widths[look.face.shape];
    const jaw = [13, 19, 23, 15, 17, 21, 12, 19][look.face.shape];
    const { silhouette, style } = HAIR_CATALOG[look.hair.style];
    const oval = (color: string, x: number, y: number, rx: number, ry: number) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    };
    if (full) {
      ctx.translate(29, -2);
      ctx.scale(.55, .55);
      ctx.fillStyle = kit.shorts;
      ctx.fillRect(34, 116, 60, 19);
      for (const x of [43, 72]) {
        ctx.fillStyle = skin; ctx.fillRect(x, 133, 13, 39);
        ctx.fillStyle = kit.socks; ctx.fillRect(x, 153, 13, 54);
        ctx.fillStyle = look.gear.bootColor; ctx.fillRect(x - 4, 202, 21, 9);
      }
    } else {
      const backdrop = ctx.createLinearGradient(0, 0, 128, 128);
      backdrop.addColorStop(0, '#284c55');
      backdrop.addColorStop(1, '#112935');
      ctx.fillStyle = backdrop; ctx.fillRect(0, 0, 128, 128);
    }
    const showHair = look.gear.headwear !== 'protective-cap';
    const tall = silhouette === 'tall' || silhouette === 'curl';
    if (showHair && (silhouette === 'long' || silhouette === 'locs')) oval(hair, 64, 54, width + 5, 32);
    if (showHair && silhouette === 'braids') {
      for (const side of [-1, 1]) oval(hair, 64 + side * width, 64, 7, 26);
    }
    if (showHair && silhouette === 'tail') {
      if (style === 'braided-ponytail') {
        const strands = mixHex(hair, '#bda07d', .14);
        for (let i = 0; i < 6; i++) oval(i % 2 ? hair : strands, 74 + width + (i % 2 ? 2 : 0), 48 + i * 7, 9 - i * .7, 7);
      } else oval(hair, 74 + width, 68, 9, 27);
    }
    if (showHair && silhouette === 'double') {
      for (const side of [-1, 1]) oval(hair, 64 + side * width * .86, 22, 11, 11);
    }
    oval(kit.shirt, 64, 123, look.body.frame === 'powerful' ? 55 : 49, 36);
    if (kit.pattern !== 'solid') {
      ctx.fillStyle = kit.secondary;
      ctx.fillRect(23, 108, 82, 7);
    }
    oval(skinRamp.shadow, 64, 87, 13, 18);
    for (const x of [64 - width, 64 + width]) oval(skinRamp.shadow, x, 57, 5, 8);
    const faceLight = ctx.createLinearGradient(64 - width, 38, 64 + width, 75);
    faceLight.addColorStop(0, mixHex(skin, '#fff0e6', .16));
    faceLight.addColorStop(.60, skin);
    faceLight.addColorStop(1, skinRamp.shadow);
    ctx.fillStyle = faceLight;
    ctx.beginPath();
    ctx.moveTo(64, 19);
    ctx.bezierCurveTo(64 + width, 18, 64 + width + 4, 44, 64 + width, 59);
    ctx.bezierCurveTo(64 + jaw, 74, 64 + jaw * .58, 86, 64, 86);
    ctx.bezierCurveTo(64 - jaw * .58, 86, 64 - jaw, 74, 64 - width, 59);
    ctx.bezierCurveTo(64 - width - 4, 44, 64 - width, 18, 64, 19);
    ctx.fill();
    if (!showHair) {
      oval('#233344', 64, 33, width + 4, 18);
    } else if (silhouette !== 'bare') {
      const close = silhouette === 'close';
      const top = tall ? 25 : close ? 28 : 30;
      const base = style === 'buzz' ? mixHex(skin, hair, .66) : hair;
      oval(base, 64, top, width + (tall ? 5 : 2), tall ? 18 : close ? 8 : 12);
      if (silhouette === 'sweep') oval(hair, 70, 32, width * .80, 9);
      if (style === 'swept-fringe') {
        ctx.save();
        ctx.translate(70, 34);
        ctx.rotate(.23);
        oval(mixHex(hair, '#caac94', .09), 0, 0, width * .82, 6);
        ctx.restore();
      }
      if (silhouette === 'bun') oval(hair, 64 + width - 2, style === 'bun' ? 16 : 46, 9, 9);
      if (style === 'textured-crop' || silhouette === 'curl' || silhouette === 'locs') {
        const shine = mixHex(hair, '#eac29b', .14);
        for (let i = 0; i < 7; i++) {
          const x = 64 + (i / 6 - .5) * width * 1.7;
          oval(i % 3 === 0 ? shine : hair, x, top + 4 + Math.cos(i * 2) * 3, 4, silhouette === 'locs' ? 11 : 5);
        }
      }
    }
    if (showHair && (look.gear.headwear === 'headband' || style === 'band')) {
      ctx.fillStyle = kit.trim; ctx.fillRect(64 - width, 36, width * 2, 5);
    }
    const iris = EYE_COLORS[look.face.detailSeed % EYE_COLORS.length];
    for (const side of [-1, 1]) {
      const x = 64 + side * (9 + look.face.eyes);
      oval(hair, x, 46, 5, 1.2 + look.face.brows * .24);
      oval('#c9bbb0', x, 52, 4.1, look.face.eyes === 3 ? 1.35 : 2);
      oval(iris, x, 52, 1.9, 1.65);
      oval('#272020', x, 52, .9, 1.05);
    }
    if (look.gear.facewear === 'goggles') {
      for (const x of [53, 75]) oval('#263542', x, 52, 8, 4.5);
      ctx.fillStyle = '#263542'; ctx.fillRect(59, 51, 10, 2);
    }
    oval(skinRamp.shadow, 64, 62, 2 + look.face.nose * .5, 2);
    if (look.hair.beard >= 3) oval(hair, 64, 76, look.hair.beard >= 4 ? width * .61 : 7, look.hair.beard === 5 ? 11 : 6);
    if (look.hair.beard === 2) oval(hair, 64, 68, 8, 2);
    oval('#713d3b', 64, 71, 6, 1.3);
    return canvas.toDataURL('image/png');
  } catch {
    return kitSilhouetteUri(kit, player.kitNumber, full);
  }
}

/** Lightweight static fallback when WebGL portraits are unavailable. */
export function kitSilhouetteUri(kit: KitDesign, number: number, full: boolean): string {
  const shirt = createPixelRamp(kit.shirt), shorts = createPixelRamp(kit.shorts);
  const body = full
    ? `<rect x="26" y="96" width="12" height="26" fill="${kit.socks}"/><rect x="58" y="96" width="12" height="26" fill="${kit.socks}"/>`
      + `<rect x="24" y="74" width="48" height="24" fill="${shorts.base}" stroke="${shorts.outline}" stroke-width="2"/>`
    : '';
  const height = full ? 128 : 96;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 ${height}">`
    + `<circle cx="48" cy="22" r="15" fill="#c9a27e" stroke="${shirt.outline}" stroke-width="2"/>`
    + `<path d="M18 44 L34 36 L62 36 L78 44 L78 ${full ? 76 : 96} L18 ${full ? 76 : 96} Z" fill="${shirt.base}" stroke="${shirt.outline}" stroke-width="2"/>`
    + `<rect x="18" y="44" width="60" height="6" fill="${shirt.highlight}" opacity=".45"/>`
    + `<text x="48" y="${full ? 66 : 74}" font-family="monospace" font-size="18" font-weight="700" text-anchor="middle" fill="${kit.number}">${Math.max(0, Math.round(number))}</text>`
    + body + '</svg>';
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function neutralKit(): KitDesign {
  return {
    pattern: 'chest-band', shirt: '#37415f', secondary: '#151a2c', trim: '#d7e1ff',
    shorts: '#151a2c', socks: '#37415f', number: '#f4f4df', collar: 'crew', sleeve: 'cuff',
  };
}
