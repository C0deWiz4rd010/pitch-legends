import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { attributeUpgradeCost } from '../../../core/progression';
import { OVERALL_WEIGHTS } from '../../../core/ratings';
import { previewAttributeGrowth } from '../../../core/rpg/attribute-growth';
import { I18nService } from '../../../core/services/i18n.service';
import { ATTRIBUTE_USE } from '../../../data/cond-labels';
import { ATTRIBUTE_KEYS, AttributeKey } from '../../../models/enums';
import { Player } from '../../../models/player.model';
import { attributeName } from '../../attribute-name';
import { KIT } from '../../kit/kit';
import { sourceLine, valueOf } from './attribute-parts';
import { kick, netFor, wallPictures } from './file-tools';

interface Hole {
  key: AttributeKey;
  name: string;
  value: number;
  net: number;
  cost: number;
  open: boolean;
  short: boolean;
  counts: number;
}

/** More balls than this are a number. */
const SHOWN = 8;

/**
 * What he can do, as a goal wall: the better he is at something, the larger the hole and the more worn its net. A skill point is a ball;
 * a press shoots it, and the hole is sawn a little wider. What counts most for his position hangs first.
 */
@Component({
  selector: 'app-goal-wall',
  imports: [KIT],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style]': 'pictures' },
  template: `
    <div class="wall" role="group" [attr.aria-label]="text('Fähigkeiten', 'Abilities')">
      @for (hole of holes(); track hole.key) {
        <button
          type="button"
          appThing
          class="target"
          [style.--v]="hole.value"
          [attr.aria-disabled]="hole.open ? null : 'true'"
          [attr.aria-label]="spoken(hole)"
          aria-describedby="wall-advice"
          (focus)="look.set(hole.key)"
          (pointerenter)="look.set(hole.key)"
          (pointerleave)="look.set(null)"
          (blur)="look.set(null)"
          (click)="shoot(hole, $event)"
        >
          <span
            class="inner"
            [class.first]="first()?.key === hole.key"
            [attr.data-net]="hole.net"
            aria-hidden="true"
          >
            <span class="hole"
              ><i class="cut"></i>
              @if (first()?.key === hole.key) {
                <span class="tip">{{ text('Hier zuerst', 'Start here') }}</span>
              }
            </span>
            <span class="name"
              ><b>{{ hole.value }}</b> {{ hole.name }}</span
            >
            <small>{{ price(hole) }}</small>
          </span>
        </button>
      }
    </div>
    <div class="hand">
      @if (editable() && points(); as left) {
        <div class="balls" aria-hidden="true">
          @for (ball of balls(); track ball) {
            <i></i>
          }
        </div>
      }
      <p>
        @if (editable()) {
          <b
            >{{ points() }}
            {{
              points() === 1
                ? text('Skillpunkt', 'skill point')
                : text('Skillpunkte', 'skill points')
            }}</b
          >
        }
        <span id="wall-advice" role="status">{{ advice() }}</span>
      </p>
    </div>
  `,
  styleUrl: './goal-wall.component.scss',
})
export class GoalWallComponent {
  protected readonly i18n = inject(I18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly pictures = wallPictures();
  readonly player = input.required<Player>();
  /** Only for men of the own squad there is something to shoot. */
  readonly editable = input(false);
  readonly upgrade = output<AttributeKey>();
  protected readonly look = signal<AttributeKey | null>(null);
  /** A ball is in the air: the next one waits. */
  private flying = false;

  protected text(de: string, en: string): string {
    return this.i18n.pick(de, en);
  }

  protected readonly points = computed(() => this.player().skillPoints);
  protected readonly balls = computed(() =>
    Array.from({ length: Math.min(SHOWN, this.points()) }, (_, i) => i),
  );

  protected readonly holes = computed<Hole[]>(() => {
    const player = this.player(),
      weights = OVERALL_WEIGHTS[player.positionGroup];
    return ATTRIBUTE_KEYS.map((key) => {
      const value = valueOf(player, key),
        cost = attributeUpgradeCost(player.attributes[key]),
        short = previewAttributeGrowth(player, key) <= 0;
      return {
        key,
        name: attributeName(key, this.i18n.locale()),
        value,
        net: netFor(value),
        cost,
        short,
        open: this.editable() && !short && player.skillPoints >= cost,
        counts: weights[key] ?? 0,
      };
    }).sort((a, b) => b.counts - a.counts);
  });

  /** Where a point does most for his rating; only what he can pay for now and only while it does anything. */
  protected readonly first = computed(
    () =>
      this.holes()
        .filter((hole) => hole.open && hole.counts > 0)
        .sort((a, b) => b.counts / b.cost - a.counts / a.cost || a.value - b.value)[0],
  );

  protected price(hole: Hole): string {
    if (!this.editable()) return '';
    return hole.short
      ? this.text('am Limit', 'at his limit')
      : hole.cost === 1
        ? this.text('1 Ball', '1 ball')
        : this.text(`${hole.cost} Bälle`, `${hole.cost} balls`);
  }

  protected spoken(hole: Hole): string {
    const net = [
      this.text('unberührt', 'untouched'),
      this.text('fast neu', 'nearly new'),
      this.text('ausgeleiert', 'stretched'),
      this.text('zerschossen', 'shot to pieces'),
    ][hole.net];
    const what = this.editable()
      ? `. ${hole.short ? this.text('Besser wird er darin nicht', 'He will not get better at this') : this.text(`Verbessern kostet ${this.price(hole)}`, `Improving costs ${this.price(hole)}`)}`
      : '';
    return `${this.first()?.key === hole.key ? this.text('Hier zuerst: ', 'Start here: ') : ''}${hole.name} ${hole.value}, ${this.text('Netz', 'net')} ${net}${what}`;
  }

  /** The line under the wall: what he is looking at, otherwise what the coach would do. */
  protected readonly advice = computed(() => {
    const player = this.player(),
      at = this.look(),
      hole = at && this.holes().find((one) => one.key === at);
    if (hole) {
      const use = ATTRIBUTE_USE[hole.key],
        why = !this.editable()
          ? ''
          : hole.short
            ? this.text(
                ' Mehr gibt sein Potenzial nicht her.',
                ' His potential does not allow more.',
              )
            : hole.open
              ? ''
              : this.text(' Dafür fehlen dir Bälle.', ' You are short of balls for that.');
      return `${hole.name}: ${this.text(use[0], use[1])}. ${sourceLine(player, hole.key, this.i18n.locale())}.${why}`;
    }
    if (!this.editable())
      return this.text(
        'Je größer das Loch, desto besser kann er es.',
        'The larger the hole, the better he is at it.',
      );
    const first = this.first();
    if (first)
      return this.text(
        `Trainer: „Erst ${first.name}. Das bringt ihm am meisten.“`,
        `Coach: “${first.name} first. That helps him most.”`,
      );
    if (this.holes().every((one) => one.short))
      return this.text(
        'Trainer: „Besser wird er nicht mehr. Muss er auch nicht.“',
        'Coach: “He won’t get any better. He doesn’t have to.”',
      );
    return this.points()
      ? this.text(
          'Trainer: „Für das Wichtige reicht es noch nicht.“',
          'Coach: “Not enough for what matters yet.”',
        )
      : this.text(
          'Trainer: „Alles verteilt. Neue Bälle gibt es beim nächsten Level.“',
          'Coach: “All handed out. New balls come with the next level.”',
        );
  });

  protected shoot(hole: Hole, event: Event): void {
    if (this.flying) return;
    this.flying = true;
    const balls = [...this.host.querySelectorAll('.balls i')].slice(-hole.cost),
      cut = (event.currentTarget as HTMLElement).querySelector('.cut')!;
    kick(balls, cut, () => {
      this.flying = false;
      this.upgrade.emit(hole.key);
    });
  }
}
