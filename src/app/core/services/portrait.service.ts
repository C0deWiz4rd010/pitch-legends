import { Injectable, InjectionToken, inject } from '@angular/core';
import { Player } from '../../models/player.model';
import { Team } from '../../models/team.model';
import { KitDesign } from '../../models/visual.model';
import { createPixelRamp, kitVisualSignature } from '../kit-visuals';
import type { PortraitFrame } from '../../features/match/footballer-portrait';

export const PORTRAIT_RENDERER_LOADER = new InjectionToken<() => Promise<typeof import('../../features/match/footballer-portrait')>>('Portrait renderer loader', {
  providedIn: 'root', factory: () => () => import('../../features/match/footballer-portrait'),
});

/** Most pictures kept at once, and most memory they may take together. */
const MOST_IMAGES = 512, MOST_BYTES = 12 * 1024 * 1024;

/**
 * Every picture of a player outside the match comes from here: his own figure, drawn once out of sight and kept while there is room.
 */
@Injectable({ providedIn: 'root' })
export class PortraitService {
  private readonly loadRenderer = inject(PORTRAIT_RENDERER_LOADER);
  private renderer?: Promise<typeof import('../../features/match/footballer-portrait')>;
  private readonly cache = new Map<string, string>();
  private cacheBytes = 0;

  private readonly inFlight = new Map<string, { promise: Promise<string>; consumers: (() => boolean)[] }>();
  private epoch = 0;

  /** His face in the shirt of his team; `size` is the edge it is shown with, in CSS pixels. */
  portrait(player: Player, team?: Team, signal?: AbortSignal, size = 64): Promise<string> {
    return this.image(player, portraitKit(player, team), size >= 90 ? 'large' : 'small', signal);
  }

  /** The whole man on a clear ground. */
  figure(player: Player, kit: KitDesign, signal?: AbortSignal): Promise<string> {
    return this.image(player, kit, 'full', signal);
  }

  /** The face if it is there already, so that a list that is opened again does not blink. */
  ready(player: Player, team?: Team, size = 64): string {
    return this.cache.get(this.key(player, portraitKit(player, team), size >= 90 ? 'large' : 'small')) ?? '';
  }

  /** Finish/cancel menu work and release its context before preparing the pitch. */
  async releaseGraphics(): Promise<void> {
    await Promise.all([...this.inFlight.values()].map(job => job.promise));
    const module = await this.renderer;
    module?.disposePortraitRenderer();
  }

  private image(player: Player, kit: KitDesign, frame: PortraitFrame, signal?: AbortSignal): Promise<string> {
    if (signal?.aborted) return Promise.resolve('');
    const key = this.key(player, kit, frame);
    const cached = this.cache.get(key);
    if (cached) {
      // Seen last, forgotten last.
      this.cache.delete(key); this.cache.set(key, cached);
      return Promise.resolve(cached);
    }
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
      .then(module => needed() ? module.footballerPortrait(player, kit, frame, needed) : '')
      .catch(() => {
        if (!needed()) return '';
        return kitSilhouetteUri(kit, player.kitNumber, frame === 'full');
      }).then(uri => {
        if (epoch === this.epoch) {
          if (uri) {
            const bytes = uri.length * 2;
            if (bytes <= MOST_BYTES) {
              while (this.cache.size >= MOST_IMAGES || this.cacheBytes + bytes > MOST_BYTES) {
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

  /** Everything that changes the picture. */
  private key(player: Player, kit: KitDesign, frame: PortraitFrame): string {
    return `men-v1|${frame}|${player.id}|${JSON.stringify(player.visuals)}|${JSON.stringify(player.appearanceOverride)}|${player.equipment?.look ?? ''}|${player.positionGroup}|${player.kitNumber}|${kitVisualSignature(kit)}`;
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

/** Shirt and number, when not even the figure could be loaded. */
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
