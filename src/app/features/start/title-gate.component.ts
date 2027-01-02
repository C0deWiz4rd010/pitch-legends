import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, DOCUMENT, effect, ElementRef, inject, input, NgZone, signal, untracked, viewChild } from '@angular/core';
import { GraphicsPrefsService } from '../../core/services/graphics-prefs.service';
import type { TitleStage } from './stage/title-stage';
import { carry, cssCarry, ease, rimOf, seenAt, walkAt } from './stage/title-picture';
import type { ManId } from './stage/title-parts';
import { Shot, SHOTS, TUNNEL } from './title-data';
import { PictureName, TitleLayout } from './title-layout';
import type { Person } from './title-club';
import { livingMen } from './title-men';

/** Who stands where: in the wide picture at the place he was taken, in the upright one at these metres (across, towards the viewer). */
const MEN: Record<PictureName, Partial<Record<ManId, [number, number] | null>>> = {
  wide: { veteran: null, newcomer: null, keeper: null, captain: null, joker: null },
  upright: { newcomer: [.08, -1.20], captain: [.50, 1.70], joker: [-.86, 2.05] },
};
/** Who answers when an entry of the menu is chosen, and how. */
const ANSWERS: Record<string, Partial<Record<ManId, string>>> = {
  continue: { captain: 'play' }, play: { captain: 'play' }, quick: { veteran: 'quick', joker: 'honours' }, career: { newcomer: 'create' },
  legends: { captain: 'legends', joker: 'legends', newcomer: 'legends', veteran: 'legends' }, challenges: { keeper: 'challenges', captain: 'legends' },
  players: { newcomer: 'studio' }, meta: { captain: 'honours', joker: 'honours', newcomer: 'honours', keeper: 'honours' },
};
/** An answer is held this long, then everybody stands as before. */
const HELD = 3600;
/** The walk ends before the gate is behind the viewer: there the next page takes over. */
const CUT = .65, WALK = 1050;

interface Pose { name: string; picture: string; mask: string | null; x: number; y: number; w: number; h: number; head: { x: number; y: number } }
interface Man { id: ManId; at: [number, number, number]; poses: Pose[] }

/** The players' tunnel with everybody in it: two painted pictures, the men between them, and air that moves where the device can do it. */
@Component({
  selector: 'app-title-gate',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #frame class="frame" [style.width.px]="size().w" [style.height.px]="size().h" [style.left.px]="-layout().picture.x * layout().picture.scale" [style.top.px]="-layout().picture.y * layout().picture.scale">
      <div #wall class="layer wall"><img [src]="url(name() + '-back')" alt="" (load)="seen.set(name())" /><i [style.mask-image]="mask(name() + '-club')"></i></div>
      <div #view class="layer view" hidden>
        @if (ready()) { <div #outside class="layer"><img [src]="url(name() + '-out')" alt="" /><i [style.mask-image]="mask(name() + '-out-club')"></i></div> }
      </div>
      <canvas #canvas [style.left.px]="layout().picture.x * layout().picture.scale" [style.top.px]="layout().picture.y * layout().picture.scale" [attr.data-ready]="ready()"></canvas>
      @for (man of painted(); track man.id) {
        <div class="man" [attr.data-man]="man.id" [style.animation-delay]="-$index * 1.3 + 's'" [style.transform-origin]="foot(man)">
          @for (pose of man.poses; track pose.name) {
            @if (pose.name === 'rest' || ready()) {
              <div class="pose" [class.shown]="shown(man) === pose.name" [style.left.px]="pose.x" [style.top.px]="pose.y" [style.width.px]="pose.w" [style.height.px]="pose.h">
                <img [src]="pose.picture" alt="" />
                @if (pose.mask) { <i [style.mask-image]="pose.mask"></i> }
                @if (man.id === 'veteran' && pose.name === 'rest' && back(); as back) {
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none"><g transform="rotate(-1.5 50 50)"><text x="50" y="26" [attr.textLength]="squeezed(back.name)" lengthAdjust="spacingAndGlyphs" font-size="15">{{ back.name }}</text><text x="50" y="82" font-size="56">{{ back.number }}</text></g></svg>
                }
              </div>
            }
          }
          @if (tag(man); as tag) { <p class="tag" [style.left.px]="tag.x" [style.top.px]="tag.y"><b>{{ tag.name }}</b> {{ tag.fact }}</p> }
        </div>
      }
    </div>
  `,
  styleUrl: './title-gate.component.scss',
  host: { 'aria-hidden': 'true', '[style.--shirt]': 'shirt()', '[class.seen]': 'seen() === name()', '[class.walking]': 'walking()', '[class.alive]': 'alive()' },
})
export class TitleGateComponent {
  readonly layout = input.required<TitleLayout>();
  readonly window = input.required<{ width: number; height: number }>();
  /** Colour of the home shirt: gate, banners and men wear it. */
  readonly shirt = input.required<string>();
  /** The chosen entry of the menu. */
  readonly chosen = input<string>('');
  /** Name and number on the one shirt that is seen from behind. */
  readonly back = input<{ name: string; number: number } | null>(null);
  /** The players of the career who stand here today, for the strip of tape over whoever answers. */
  readonly men = input<Partial<Record<ManId, Person>>>({});
  readonly calm = input(false);

  private readonly base = inject(DOCUMENT).baseURI;
  private readonly zone = inject(NgZone);
  private readonly graphics = inject(GraphicsPrefsService);
  private readonly frame = viewChild.required<ElementRef<HTMLElement>>('frame');
  private readonly wall = viewChild.required<ElementRef<HTMLElement>>('wall');
  private readonly view = viewChild.required<ElementRef<HTMLElement>>('view');
  private readonly outside = viewChild<ElementRef<HTMLElement>>('outside');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private stage?: TitleStage;
  private gone = false;

  /** The picture that has arrived; until then the painted wall of the page stands alone. */
  protected readonly seen = signal('');
  /** The first picture stands; answers and the view outside may be fetched. */
  protected readonly ready = signal(false);
  protected readonly walking = signal(false);
  /** Living men stand in front of the picture; the painted ones only keep the places for the names. */
  protected readonly alive = signal(false);
  protected readonly name = computed(() => this.layout().picture.name);
  protected readonly size = computed(() => { const { scale, name } = this.layout().picture, [w, h] = TUNNEL[name].size; return { w: w * scale, h: h * scale }; });
  /** Entry that is being answered right now. */
  private readonly answered = signal('');

  protected readonly painted = computed<Man[]>(() => {
    const { name, scale } = this.layout().picture, wide = TUNNEL.wide, now = TUNNEL[name], { w, h } = this.size();
    return (Object.entries(MEN[name]) as [ManId, [number, number] | null][]).map(([id, place]) => {
      const shots = SHOTS[id] ?? {}, rest = shots['rest'];
      const poses = Object.entries(shots).map(([pose, { at: [x, y, pw, ph], spot, head }]: [string, Shot]) => {
        const picture = this.url(`${id}-${pose}`), mask = id === 'keeper' ? null : this.mask(`${id}-${pose}-club`);
        if (!place) return { name: pose, picture, mask, x: x * scale, y: y * scale, w: pw * scale, h: ph * scale, head: { x: head[0] * w, y: y * scale } };
        // The same man a step further back or to the side: his boots go to the new place, and the distance gives his size.
        const from = seenAt(wide.camera, spot), to = seenAt(now.camera, [place[0] + spot[0] - rest.spot[0], spot[1], place[1] + spot[2] - rest.spot[2]]);
        const metre = (data: typeof wide, far: number) => data.size[0] / (data.camera.frustum.right - data.camera.frustum.left) / far, k = metre(now, to.far) / metre(wide, from.far) * scale;
        const left = (at: number) => to.x * w + (at - from.x * wide.size[0]) * k, top = to.y * h + (y - from.y * wide.size[1]) * k;
        return { name: pose, picture, mask, x: left(x), y: top, w: pw * k, h: ph * k, head: { x: left(head[0] * wide.size[0]), y: top } };
      });
      return { id, at: place ? [place[0], 0, place[1]] as [number, number, number] : rest?.spot ?? [0, 0, 0], poses };
    });
  });

  constructor() {
    const leave = inject(DestroyRef);
    leave.onDestroy(() => { this.gone = true; this.stage?.dispose(); });
    let timer: ReturnType<typeof setTimeout> | undefined, first = true;
    leave.onDestroy(() => clearTimeout(timer));
    effect(() => {
      const entry = this.chosen(), calm = this.calm();
      clearTimeout(timer);
      // Nobody has asked anything yet when the page opens.
      if (first) { first = false; return; }
      this.answered.set(entry);
      this.stage?.react(entry);
      if (!calm) timer = setTimeout(() => this.answered.set(''), HELD);
    });
    effect(() => {
      const { picture: { scale, x, y } } = this.layout(), { width, height } = this.window();
      untracked(() => this.fit(scale, x, y, width, height));
    });
    effect(() => { const shirt = this.shirt(); untracked(() => this.stage?.dye(shirt)); });
    // Another picture for a window of another shape: its air belongs to it.
    let shape = '';
    effect(() => { const name = this.name(); if (shape && shape !== name) untracked(() => void this.wake()); shape = name; });
    afterNextRender(() => void this.wake());
  }

  protected url(name: string): string { return new URL(`assets/menu/title/${name}.webp`, this.base).href; }
  protected mask(name: string): string { return `url("${this.url(name)}")`; }
  protected shown(man: Man): string { const pose = ANSWERS[this.answered()]?.[man.id]; return pose && man.poses.some((one) => one.name === pose) ? pose : 'rest'; }
  /** Who it is that answers: his name and one fact, on tape over his head. */
  protected tag(man: Man): { x: number; y: number; name: string; fact: string } | null {
    const person = this.men()[man.id], [first] = Object.keys(ANSWERS[this.answered()] ?? {}), pose = man.poses.find((one) => one.name === this.shown(man));
    if (!person || !pose || first !== man.id) return null;
    const { x, scale } = this.layout().picture, half = (person.name.length * 9.5 + person.fact.length * 7.5 + 46) / 2, { width } = this.window();
    return { x: Math.max(x * scale + half, Math.min(x * scale + width - half, pose.head.x)), y: pose.head.y - 8, name: person.name, fact: person.fact };
  }
  /** A long name is set closer so that it stays between the shoulders. */
  protected squeezed(name: string): number | null { return name.length > 7 ? 62 : null; }
  /** Breath lifts the shoulders, never the boots. */
  protected foot(man: Man): string { const { w, h } = this.size(), at = seenAt(TUNNEL[this.name()].camera, man.at); return `${at.x * w}px ${at.y * h}px`; }

  /** Paper, cloth and dust arrive after the menu itself. Without WebGL, in calm mode and on a slow device the picture stands still and says the same. */
  private async wake(): Promise<void> {
    this.stage?.dispose();
    this.stage = undefined;
    this.alive.set(false);
    const name = this.name(), canvas = this.canvas().nativeElement;
    try {
      if (this.calm() || this.graphics.prefs().quality === 'low') return;
      const [{ TitleStage }, figures] = await Promise.all([import('./stage/title-stage'), livingMen?.(Object.keys(MEN[name]) as ManId[], this.shirt()) ?? []]);
      if (this.gone || name !== this.name()) return;
      const pictures = { back: this.url(`${name}-back`), club: this.url(`${name}-club`), floor: this.url(`${name}-floor`), probe: this.url(`${name}-probe`).replace(/webp$/, 'hdr') };
      const stage = await this.zone.runOutsideAngular(() => TitleStage.create({ canvas, format: name, data: TUNNEL[name], pictures, figures, shirt: this.shirt(), small: this.layout().kind !== 'wide' }));
      if (this.gone || name !== this.name()) { stage.dispose(); return; }
      this.stage = stage;
      this.alive.set(figures.length > 0);
      // The club may have changed while the stage was being built.
      stage.dye(this.shirt());
      const { picture: { scale, x, y } } = this.layout(), { width, height } = this.window();
      this.fit(scale, x, y, width, height);
      this.zone.runOutsideAngular(() => stage.run((slow) => { if (slow) { stage.dispose(); this.stage = undefined; this.alive.set(false); canvas.hidden = true; } }));
    } catch (error) {
      console.warn('The air on the title stands still.', error);
    } finally {
      if (!this.gone) this.ready.set(true);
    }
  }

  private fit(scale: number, x: number, y: number, width: number, height: number): void {
    const canvas = this.canvas().nativeElement;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    this.stage?.fit(width, height, { x, y, w: width / scale, h: height / scale }, Math.min(livingMen ? 2 : 1.5, devicePixelRatio || 1));
  }

  /** Past the men and through the gate. Ends before the walk does, in front of the evening sky. */
  walk(): Promise<void> {
    if (this.calm() || this.seen() !== this.name()) return Promise.resolve();
    this.walking.set(true);
    return this.zone.runOutsideAngular(() => new Promise((arrived) => {
      const begin = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - begin) / WALK);
        this.step(CUT * (.5 - .5 * Math.cos(Math.PI * k ** 1.1)));
        if (k < 1 && !this.gone) requestAnimationFrame(step); else arrived();
      };
      requestAnimationFrame(step);
    }));
  }

  private step(k: number): void {
    const data = TUNNEL[this.name()], now = walkAt(data, k), { w, h } = this.size(), view = this.view().nativeElement, outside = this.outside()?.nativeElement;
    const place = carry(data.camera, now, 0);
    this.wall().nativeElement.style.transform = cssCarry(place, w, h);
    if (outside) {
      view.hidden = false;
      view.style.opacity = `${ease(k / .16)}`;
      view.style.clipPath = `polygon(${rimOf(data).map(([x, y]) => place(x, y)).map(([x, y, z]) => `${(x / z * w).toFixed(1)}px ${(y / z * h).toFixed(1)}px`).join()})`;
      outside.style.transform = cssCarry(carry(data.out, now, data.out.stand), w, h);
    }
    for (const man of this.painted()) {
      const element = this.frame().nativeElement.querySelector<HTMLElement>(`[data-man="${man.id}"]`), from = seenAt(data.camera, man.at), to = seenAt(now, man.at);
      if (!element) continue;
      const big = from.far / to.far;
      element.style.opacity = `${to.far < .5 ? 0 : ease((to.far - .6) / 1.2)}`;
      if (to.far > .3) element.style.transform = `translate(${(to.x - from.x) * w}px, ${(to.y - from.y) * h}px) scale(${big})`;
    }
    this.stage?.walk(k);
  }
}
