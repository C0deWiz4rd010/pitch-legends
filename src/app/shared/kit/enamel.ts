import { DOCUMENT, Injectable, effect, inject } from '@angular/core';
import { ClubColourService } from '../../core/services/club-colour.service';
import { GameStateService } from '../../core/services/game-state.service';

/** Paints the enamel plates in the dark colour of the club. It wakes up with the first plate; until then, and without a club, they stay petrol. */
@Injectable({ providedIn: 'root' })
export class EnamelService {
  private readonly document = inject(DOCUMENT);
  private readonly gs = inject(GameStateService);
  private readonly colours = inject(ClubColourService).colours;
  private wanted = '';

  constructor() {
    effect(() => void this.paint(this.gs.playerTeam() ? this.colours().deep : ''));
  }

  private async paint(colour: string): Promise<void> {
    this.wanted = colour;
    const style = this.document.documentElement.style, view = this.document.defaultView;
    if (!colour) { style.removeProperty('--plate'); style.removeProperty('--enamel'); return; }
    const source = view?.getComputedStyle(this.document.documentElement).getPropertyValue('--plate-drawn').match(/url\(["']?([^"')]+)/)?.[1];
    if (!source) return;
    const picture = new Image();
    picture.src = new URL(source, this.document.baseURI).href;
    try { await picture.decode(); } catch { return; } // Offline without the picture there is no plate to paint either.
    const canvas = this.document.createElement('canvas'), pen = canvas.getContext('2d');
    if (!pen || this.wanted !== colour) return;
    canvas.width = picture.width;
    canvas.height = picture.height;
    pen.drawImage(picture, 0, 0);
    const pixels = pen.getImageData(0, 0, canvas.width, canvas.height), data = pixels.data;
    const target = [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16) * 0.82 + 22);
    // Only what is petrol gets the new colour; rust, screws and the light on the edge stay.
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]], petrol = Math.max(0, Math.min(1, (b - r - 12) / 30)), light = (0.3 * r + 0.59 * g + 0.11 * b) / 88;
      for (let j = 0; j < 3; j++) data[i + j] += (Math.min(255, target[j] * light) - data[i + j]) * petrol;
    }
    pen.putImageData(pixels, 0, 0);
    style.setProperty('--plate', `url(${canvas.toDataURL('image/webp', 0.92)})`);
    style.setProperty('--enamel', `rgb(${target.map(Math.round).join(' ')})`);
  }
}
