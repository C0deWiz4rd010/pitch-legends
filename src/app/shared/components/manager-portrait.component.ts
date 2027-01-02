import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ManagerProfile } from '../../models/game.model';

const SKIN = ['#f5d0a9', '#e9b989', '#d99a68', '#bf7b50', '#9b5c3d', '#75422f', '#5d3629', '#44291f'];
const HAIR = ['#2b2630', '#3a2822', '#4b2e24', '#71462b', '#9b673d', '#c89b62', '#d9c6a2', '#8a3a34'];
const HEADS = ['M13.5 20C13.5 11 17.5 8 24 8S34.5 11 34.5 20C34.5 30 31 37 24 37S13.5 30 13.5 20Z', 'M12.5 21C12.5 12 17 8.5 24 8.5S35.5 12 35.5 21C35.5 30.5 31 35.5 24 35.5S12.5 30.5 12.5 21Z', 'M14 19C14 10.5 18 7.5 24 7.5S34 10.5 34 19C34 30 31.5 38 24 38S14 30 14 19Z', 'M13 18.5C13 11 17 8 24 8S35 11 35 18.5V28C35 33.5 30 36.5 24 36.5S13 33.5 13 28Z'];
/** The lower edge of the same heads, from ear to ear: a beard grows along it and never beyond. */
const JAWS = ['M34.5 20C34.5 30 31 37 24 37S13.5 30 13.5 20', 'M35.5 21C35.5 30.5 31 35.5 24 35.5S12.5 30.5 12.5 21', 'M34 19C34 30 31.5 38 24 38S14 30 14 19', 'M35 18.5V28C35 33.5 30 36.5 24 36.5S13 33.5 13 28V18.5'];
/** From the left ear down the cheek, under the nose and up to the other ear; the mouth stays free. */
const FULL = 'L15.3 21.5C15.4 25.4 16.6 28.2 19 28.5 21 28.5 22.4 27.6 24 28.4 25.6 27.6 27 28.5 29 28.5 31.4 28.2 32.6 25.4 32.7 21.5Z', MOUTH = 'M20.1 31.1Q24 29.9 27.9 31.1 26.9 34 24 34T20.1 31.1Z';
const MOUSTACHE = 'M18.4 31.2C18.6 28.6 21.4 27.2 24 28.5 26.6 27.2 29.4 28.6 29.6 31.2 27.6 30.1 25.6 30.6 24 30 22.4 30.6 20.4 30.1 18.4 31.2Z', CHIN = 'M18.8 30C19.6 28 22.4 27.4 24 28.4 25.6 27.4 28.4 28 29.2 30 29.9 32.6 28.6 35 27 35.3Q24 35.9 21 35.3C19.4 35 18.1 32.6 18.8 30Z';

/** Skin and hair are rolled apart from each other. Fair hair on dark skin looks like a wig, so there it is drawn dark, and grey on an older man. */
export function hairOf(skin: number, hair: number, age: number): string {
  const fair = hair === 5 || hair === 6;
  if (skin >= 3 && fair) return age >= 52 ? '#b3ada2' : HAIR[hair - 4];
  return HAIR[skin >= 5 && hair > 2 ? hair % 3 : hair];
}
const HAIRCUTS = [
  'M13 19C11.5 9 17 5 24 5S36.5 9 35 19C33.5 14.5 31.5 12.5 28 12.5H20C16.5 12.5 14.5 14.5 13 19Z',
  'M12.5 20C10 10 15 4.5 22 5 27 2.5 37 6 35.5 20 34 16 32.5 14 29 13 25 15.5 18 15.5 15.5 13.5 14 15 13 17 12.5 20Z',
  'M12.5 30C10 22 10.5 5 24 5 31 5 36 9 35.3 19 33 15 30 12 25 11 20 14.5 16 15 15.5 19 15.5 23 14.5 27 12.5 30Z',
  'M12.5 19C10.5 16 11.5 12 13.5 11 13 8 16 5.5 18.5 6.5 20 3.5 25 3.5 26.5 5.5 30 4 33 6.5 33 9 36 10 37 14.5 35.5 19 34 16.5 33 14.5 31 14 28 15.5 26 13 24 14 21 15.5 19 13 17 14.5 15 14.5 13.5 16.5 12.5 19Z',
  'M35.5 30C38 22 37.5 5 24 5 17 5 12 9 12.7 19 15 15 18 12 23 11 28 14.5 32 15 32.5 19 32.5 23 33.5 27 35.5 30Z',
  'M12.3 26C9.3 17 11 5 24 5S38.7 17 35.7 26C34.3 24 33.8 21.8 33.5 19 30 17 27.5 14 26.5 11.5 23 15.5 18 17 14.5 18.5 14.2 21.8 13.7 24 12.3 26Z',
];

/** The photo out of a coach's licence: drawn, with a white border, and a little sun in it. */
@Component({
  selector: 'app-manager-portrait',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.width.px]': 'size()', '[style.height.px]': 'size()' },
  template: `
    <svg viewBox="0 0 48 56" preserveAspectRatio="xMidYMid slice" role="img" [attr.aria-label]="manager().firstName + ' ' + manager().lastName">
      <path d="M0 0H48V56H0Z" fill="#a9c3c4" /><path d="M0 0H30L0 48Z" fill="#fff" opacity=".22" />
      <g stroke="#1d1712" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">
        <path d="M2 57C2.5 46 8 41.5 18 40H30C40 41.5 45.5 46 46 57Z" [attr.fill]="look().outfitColor" />
        <path d="M18.5 32V41.5Q24 47 29.5 41.5V32Z" [attr.fill]="skin()" />
        @switch (look().outfit) {
          @case ('suit') { <path d="M18 39.5 24 47 30 39.5 33 43 27 57H21L15 43Z" fill="#f3f1e6" /><path d="M22.4 46.5H25.6L27 57H21Z" [attr.fill]="look().accentColor" /><path d="M15.5 41 20.5 57M32.5 41 27.5 57" fill="none" /> }
          @case ('tracksuit') { <path d="M17.5 39 24 45 30.5 39 32.5 42.5 24 49.5 15.5 42.5Z" [attr.fill]="look().accentColor" /><path d="M24 49.5V57M7.5 46.5 10 57M40.5 46.5 38 57" fill="none" /> }
          @default { <path d="M17 39.5 24 47 31 39.5 32.5 43.5 26 48.5H22L15.5 43.5Z" [attr.fill]="look().accentColor" /><path d="M24 48.5V54" fill="none" /> }
        }
        <ellipse cx="13" cy="23.5" rx="2.4" ry="3.6" [attr.fill]="skin()" /><ellipse cx="35" cy="23.5" rx="2.4" ry="3.6" [attr.fill]="skin()" />
        <path [attr.d]="head()" [attr.fill]="skin()" />
        @if (beard(); as grown) { <path stroke="none" fill-rule="evenodd" [attr.d]="grown" [attr.fill]="hair()" /><path fill="none" [attr.d]="head()" /> }
        <path [attr.d]="cut()" [attr.fill]="hair()" />
      </g>
      <g fill="none" stroke="#1d1712" stroke-linecap="round">
        <path d="M17.2 19.4Q19.4 17.9 21.4 19M26.6 19Q28.6 17.9 30.8 19.4" stroke-width="1.6" /><path d="M24 22.5 25.3 26.3Q24.2 27.2 22.9 26.6" stroke-width="1.1" /><path d="M20.8 31.4Q24 33.8 27.4 31" stroke-width="1.4" />
        @if (manager().age >= 52) { <path d="M16 26.4Q17 27.6 18.4 27.4M32 26.4Q31 27.6 29.6 27.4M20 15.9Q24 14.9 28 15.9" stroke-width=".8" opacity=".6" /> }
      </g>
      <path d="M17.2 22.8Q19.6 20.1 21.9 22.9 19.6 24.9 17.2 22.8ZM26.1 22.9Q28.4 20.1 30.8 22.8 28.4 24.9 26.1 22.9Z" fill="#f6efe2" />
      <circle cx="19.6" cy="22.6" r="1.35" fill="#1d1712" /><circle cx="28.4" cy="22.6" r="1.35" fill="#1d1712" />
      @if (look().glasses !== 'none') { <g fill="#fff" fill-opacity=".28" stroke-width="1.3" [attr.stroke]="look().accentColor"><rect x="15.4" y="19.8" width="7.6" height="6" rx="2.4" /><rect x="25" y="19.8" width="7.6" height="6" rx="2.4" /><path d="M23 22H25" /></g> }
    </svg>
  `,
  styles: [`
    :host { box-sizing: border-box; display: block; flex: 0 0 auto; padding: 3px; background: #f4f0e2; box-shadow: 1px 2px 4px rgb(10 8 4 / 45%); forced-color-adjust: none; }
    svg { display: block; width: 100%; height: 100%; }
  `],
})
export class ManagerPortraitComponent {
  readonly manager = input.required<ManagerProfile>();
  readonly size = input(64);
  protected readonly look = computed(() => this.manager().visuals);
  protected readonly skin = computed(() => SKIN[this.look().skinTone % SKIN.length]);
  protected readonly hair = computed(() => hairOf(this.look().skinTone % SKIN.length, this.look().hairColor % HAIR.length, this.manager().age));
  protected readonly head = computed(() => HEADS[this.look().headShape % HEADS.length]);
  protected readonly cut = computed(() => HAIRCUTS[this.look().hairStyle % HAIRCUTS.length]);
  /** Clean-shaven, full beard, moustache or chin beard. */
  protected readonly beard = computed(() => ['', JAWS[this.look().headShape % JAWS.length] + FULL + MOUTH, MOUSTACHE, CHIN + MOUTH][this.look().facialHair % 4]);
}
