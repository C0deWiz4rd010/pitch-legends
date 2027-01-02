import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { computeOverall } from '../../../core/ratings';
import { TalentPreview, previewTalent } from '../../../core/rpg/talent-preview';
import { I18nService } from '../../../core/services/i18n.service';
import { RpgService } from '../../../core/services/rpg.service';
import { TalentNode, talentsFor } from '../../../data/talents';
import { Player } from '../../../models/player.model';
import { attributeName } from '../../attribute-name';
import { KIT } from '../../kit/kit';
import { IconComponent } from '../icon.component';
import { wallPictures } from './file-tools';

type Status = ReturnType<RpgService['talentStatus']>;

interface TreeNode {
  talent: TalentNode;
  row: number;
  column: number;
  rank: number;
  status: Status;
  /** The rope from the hole above is taut. */
  lit: boolean;
}

/** Row and column of every hole by the number at the end of its id; see the tree in data/talents.ts. The first one hangs alone on top. */
const PLACES: Record<string, [row: number, column: number]> = {
  '1': [1, 1],
  '2': [2, 1],
  '6': [2, 2],
  '7': [2, 3],
  '3': [2, 4],
  '4': [3, 1],
  '9': [3, 2],
  '8': [3, 3],
  '5': [3, 4],
};

/**
 * The talents of an archetype on a goal wall: nine holes in three rows, tied together with rope. Choosing a hole shows what it would
 * change; the balls are shot only when the choice is confirmed.
 */
@Component({
  selector: 'app-talent-tree',
  imports: [KIT, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style]': 'pictures' },
  template: `
    <div class="wall" role="group" [attr.aria-label]="text('Talentwand', 'Talent wall')">
      @for (node of nodes(); track node.talent.id) {
        <button
          type="button"
          appThing
          class="node"
          [class.long]="long(node)"
          [style.--wide]="place(node)"
          [style.--narrow]="narrow(node)"
          [chosen]="selected() === node.talent.id"
          [attr.data-status]="node.status"
          [attr.aria-label]="label(node)"
          (click)="choose(node)"
          (focus)="peek.set(node.talent.id)"
          (pointerenter)="peek.set(node.talent.id)"
        >
          <span
            class="inner"
            [class.top]="node.row === 1"
            [class.lit]="node.lit"
            [class.picked]="selected() === node.talent.id"
            [attr.data-status]="node.status"
            [attr.data-net]="net(node)"
            aria-hidden="true"
          >
            <span class="hole">
              @if (node.row > 1) {
                <i class="rope"></i>
              }
              <i class="cut"></i>
              @if (node.rank) {
                <i class="ball"></i>
              }
              @if (node.status === 'excluded') {
                <i class="planks"></i>
              }
            </span>
            <span class="name"
              >{{ name(node) }}
              @if (node.talent.kind === 'action') {
                <app-icon name="bolt" />
              }
            </span>
            <small>{{ note(node) }}</small>
          </span>
        </button>
      }
      <i class="beam" aria-hidden="true"></i>
    </div>

    <div #slip class="slip" [class.asking]="preview()">
      @if (shown(); as node) {
        <div class="detail">
          <h3>{{ name(node) }}</h3>
          <p>
            {{
              text(node.talent.descriptionDe ?? node.talent.description, node.talent.description)
            }}
          </p>
          <p class="dim">
            {{ text('Rang', 'Rank') }} {{ node.rank }} {{ text('von', 'of') }}
            {{ node.talent.maxRank }}, {{ text('ab Level', 'from level') }}
            {{ node.talent.unlockLevel }}, {{ balls(node.talent.cost) }}.
            <b>{{ statusText(node) }}</b>
          </p>
        </div>
      } @else {
        <p class="detail">
          <app-icon name="bolt" />
          {{
            text(
              'schaltet eine Aktion auf dem Platz frei. Drück auf ein Loch, dann steht hier, was dahinter steckt.',
              'unlocks an action on the pitch. Press a hole to read what is behind it.'
            )
          }}
        </p>
      }
      @if (preview(); as view) {
        <div class="preview" role="region" [attr.aria-label]="text('Vorschau', 'Preview')">
          <ul>
            @for (change of view.attributes; track change.key) {
              <li>
                <b>{{ attribute(change.key) }} +{{ change.delta }}</b>
              </li>
            }
            @for (line of view.effects; track line) {
              <li>{{ line }}</li>
            }
            @for (action of view.unlocks; track action.id) {
              <li>
                <app-icon name="bolt" /> {{ text('Neue Aktion', 'New action') }}:
                <b>{{ action.name }}</b
                >. {{ action.text }}
              </li>
            }
            <li>
              {{ text('Stärke', 'Overall') }} {{ view.overallBefore }}
              <app-icon name="next" [label]="text('wird', 'becomes')" />
              <b>{{ view.overallAfter }}</b>
            </li>
            <li>
              {{ text('Skillpunkte', 'Skill points') }} {{ view.pointsBefore }}
              <app-icon name="next" [label]="text('wird', 'becomes')" />
              <b>{{ view.pointsAfter }}</b>
            </li>
          </ul>
          <div class="kit-actions">
            <button type="button" appChalk (click)="selected.set(null)">
              <span>{{ text('Doch nicht', 'Never mind') }}</span>
            </button>
            <button type="button" appBand="small" (click)="confirm()">
              <span>{{ text('Schießen', 'Shoot') }}: {{ balls(view.cost) }}</span>
            </button>
          </div>
        </div>
      }
    </div>
  `,
  styleUrl: './talent-tree.component.scss',
})
export class TalentTreeComponent {
  protected readonly i18n = inject(I18nService);
  private readonly rpg = inject(RpgService);
  private readonly injector = inject(Injector);
  private readonly slip = viewChild.required<ElementRef<HTMLElement>>('slip');
  protected readonly pictures = wallPictures();

  readonly player = input.required<Player>();
  /** A player of another club: the wall is shown, nothing can be spent. */
  readonly viewOnly = input(false);
  /** Emitted when a choice is confirmed, never on the first press. */
  readonly unlock = output<string>();
  /** The hole chosen for the preview; the points are spent only on `confirm`. */
  protected readonly selected = signal<string | null>(null);
  protected readonly peek = signal<string | null>(null);

  protected text(de: string, en: string): string {
    return this.i18n.pick(de, en);
  }
  protected name(node: TreeNode): string {
    return this.text(node.talent.nameDe ?? node.talent.name, node.talent.name);
  }
  protected attribute(key: string): string {
    return attributeName(key, this.i18n.locale());
  }
  protected balls(count: number): string {
    return count === 1
      ? this.text('1 Ball', '1 ball')
      : this.text(`${count} Bälle`, `${count} balls`);
  }
  /** A word that is too long for its column is written smaller. */
  protected long(node: TreeNode): boolean {
    return this.name(node)
      .split(/[ -]/)
      .some((word) => word.length > 15);
  }
  /** On a phone two ropes hang side by side and the other two below them. */
  protected narrow(node: TreeNode): string {
    return node.row === 1
      ? '1 / 1 / 2 / -1'
      : `${node.row + (node.column > 2 ? 2 : 0)} / ${((node.column - 1) % 2) + 1}`;
  }
  protected place(node: TreeNode): string {
    return node.row === 1 ? '1 / 1 / 2 / -1' : `${node.row} / ${node.column}`;
  }

  protected readonly nodes = computed<TreeNode[]>(() => {
    const player = this.player(),
      rank = (id?: string) => (id ? (player.talentRanks?.[id] ?? 0) : 0);
    return talentsFor(player.archetype).map((talent) => {
      const [row, column] = PLACES[talent.id.split('-').pop()!] ?? [3, 1];
      return {
        talent,
        row,
        column,
        rank: rank(talent.id),
        status: this.rpg.talentStatus(player, talent),
        lit: rank(talent.requires) > 0 && rank(talent.id) > 0,
      };
    });
  });
  private byId(id: string | null): TreeNode | null {
    return this.nodes().find((node) => node.talent.id === id) ?? null;
  }

  /** The hole the slip describes: the chosen one, else the one under the pointer or focus. */
  protected readonly shown = computed(() => this.byId(this.selected() ?? this.peek()));

  protected readonly preview = computed<TalentPreview | null>(() => {
    const node = this.byId(this.selected());
    if (!node || this.viewOnly() || node.status !== 'open') return null;
    return previewTalent(this.player(), node.talent.id, this.i18n.locale(), (attributes) =>
      computeOverall(attributes, this.player().positionGroup),
    );
  });

  /** A spider lives behind what he cannot reach yet; what he has is shot to pieces. */
  protected net(node: TreeNode): number {
    return node.status === 'owned'
      ? 3
      : node.rank
        ? 2
        : node.status === 'open' || node.status === 'needs-points'
          ? 1
          : 0;
  }

  /** The few words under a hole; the slip says it in full. */
  protected note(node: TreeNode): string {
    const { talent, rank, status } = node,
      step = talent.maxRank > 1 ? `${rank}/${talent.maxRank}` : '';
    if (status === 'owned') return this.text('sitzt', 'done');
    if (status === 'excluded') return this.text('zugenagelt', 'boarded up');
    if (status === 'needs-level')
      return this.text(`ab Level ${talent.unlockLevel}`, `from level ${talent.unlockLevel}`);
    if (status === 'needs-parent') return this.text('erst das darüber', 'first the one above');
    return [step, this.viewOnly() ? '' : this.balls(talent.cost)].filter(Boolean).join(', ');
  }

  protected statusText({ status }: TreeNode): string {
    // Whoever plays for somebody else shoots for somebody else.
    if (this.viewOnly() && (status === 'open' || status === 'needs-points'))
      return this.text('Noch nicht getroffen.', 'Not hit yet.');
    return {
      owned: this.text('Voll ausgebaut.', 'Maxed out.'),
      open: this.text('Bereit zum Schießen.', 'Ready to shoot.'),
      'needs-points': this.text('Dafür fehlen Skillpunkte.', 'Not enough skill points.'),
      'needs-level': this.text('Sein Level reicht noch nicht.', 'His level is too low.'),
      'needs-parent': this.text(
        'Erst muss das Loch darüber sitzen.',
        'The hole above comes first.',
      ),
      excluded: this.text(
        'Zugenagelt, weil er den anderen Weg geht.',
        'Boarded up, because he took the other path.',
      ),
    }[status];
  }

  protected label(node: TreeNode): string {
    return `${this.name(node)}, ${this.text('Rang', 'rank')} ${node.rank} ${this.text('von', 'of')} ${node.talent.maxRank}, ${this.statusText(node)}`;
  }

  /** Choosing a hole only opens its preview. On a phone the slip lies below the window, so it comes up. */
  protected choose(node: TreeNode): void {
    this.selected.set(this.selected() === node.talent.id ? null : node.talent.id);
    if (this.selected())
      afterNextRender(() => this.slip().nativeElement.scrollIntoView?.({ block: 'nearest' }), {
        injector: this.injector,
      });
  }

  /** Confirmed: now the points are spent. A hole with ranks left can be taken again at once, the preview follows. */
  protected confirm(): void {
    const view = this.preview();
    if (view) this.unlock.emit(view.talent.id);
  }
}
