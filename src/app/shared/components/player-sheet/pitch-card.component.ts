import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { activeSupplier } from '../../../core/career/supplier';
import { cosmeticById, isCosmeticUnlocked } from '../../../core/meta/legend-path';
import { playerName } from '../../../core/ratings';
import {
  BOOT_LOOKS,
  BOOT_TYPES,
  BootType,
  bootDef,
  setBoot,
  setLook,
} from '../../../core/rpg/equipment';
import { evolveSignature, signatureQuest, signatureTitle } from '../../../core/rpg/evolution';
import { dnaOf } from '../../../core/rpg/player-dna';
import { GameStateService } from '../../../core/services/game-state.service';
import { I18nService } from '../../../core/services/i18n.service';
import { MetaService } from '../../../core/services/meta.service';
import { ATTRIBUTE_USE, conditionText } from '../../../data/cond-labels';
import { PATH_NAMES, PATH_TEXT } from '../../../data/evolutions';
import { RARITY_DEFS } from '../../../data/rarity';
import { SigEvent, getSignature } from '../../../data/signatures';
import { ATTRIBUTE_KEYS } from '../../../models/enums';
import { Player } from '../../../models/player.model';
import { attributeName } from '../../attribute-name';
import { KIT } from '../../kit/kit';
import { StrokeComponent } from '../../kit/progress';
import { KitDialog } from '../../kit/sheet';
import { ModalDirective } from '../../modal.directive';
import { IconComponent } from '../icon.component';
import { partsOf, sourceLine, valueOf } from './attribute-parts';
import { changeOwn } from './file-tools';

const EVENTS: Record<SigEvent, readonly [string, string]> = {
  ballWon: ['nach einem Ballgewinn', 'after winning the ball'],
  ballLost: ['nach einem Ballverlust', 'after losing the ball'],
  passReceived: ['nach einem angenommenen Pass', 'after receiving a pass'],
  skillWon: ['nach einem gewonnenen Dribbling', 'after beating a man'],
  shotAgainst: ['bei einem Schuss auf das eigene Tor', 'on a shot at his own goal'],
  bigChanceAgainst: ['bei einer Großchance des Gegners', 'on a big chance against'],
};
interface Stage {
  name: string;
  level: number;
  power: number;
}

/** What he brings onto the pitch: his signature, where his abilities act, what only some moments bring out, and his boots. */
@Component({
  selector: 'app-pitch-card',
  imports: [KIT, KitDialog, ModalDirective, IconComponent, StrokeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pitch-card.component.html',
  styleUrl: './pitch-card.component.scss',
})
export class PitchCardComponent {
  private readonly gs = inject(GameStateService);
  private readonly meta = inject(MetaService);
  protected readonly i18n = inject(I18nService);
  readonly player = input.required<Player>();
  readonly editable = input(false);
  protected readonly stages = ['I', 'II', 'III'];
  protected text(de: string, en: string): string {
    return this.i18n.pick(de, en);
  }
  private number(value: number, digits: number): string {
    return value.toLocaleString(this.i18n.locale() === 'de' ? 'de-DE' : 'en-GB', {
      maximumFractionDigits: digits,
    });
  }
  private pick(pair: readonly [string, string]): string {
    return this.i18n.pick(pair[0], pair[1]);
  }

  protected readonly signatures = computed(() => this.cards(this.player()));
  private cards(player: Player) {
    return (dnaOf(player).signatures ?? []).map((signature) => {
      const definition = getSignature(signature.id),
        trigger = definition?.trigger,
        quest = signatureQuest(player, signature),
        names = PATH_NAMES[player.archetype];
      return {
        id: signature.id,
        level: signature.level,
        power: Math.round(signature.power * 100),
        passive: trigger?.kind === 'condition',
        name: signatureTitle(signature, player.archetype, this.i18n.locale()),
        text: definition ? this.pick(definition.text) : '',
        when: !trigger
          ? ''
          : trigger.kind === 'condition'
            ? this.text('Wirkt, solange die Lage passt.', 'Works as long as the situation fits.')
            : this.text(
                `Erwacht ${EVENTS[trigger.event][0]}, hält ${trigger.seconds} Sekunden und ruht danach ${trigger.cooldown}.`,
                `Wakes ${EVENTS[trigger.event][1]}, lasts ${trigger.seconds} seconds and then rests for ${trigger.cooldown}.`,
              ),
        pathText: signature.path ? this.pick(PATH_TEXT[signature.path]) : '',
        quest: {
          max: !quest.stage,
          points: Math.min(quest.points, quest.target),
          target: quest.target,
          level: quest.stage?.playerLevel ?? 0,
          levelOk: quest.levelOk,
          rarityOk: quest.rarityOk,
          rarityNeeded: quest.stage ? this.pick(RARITY_DEFS[quest.stage.minRarity].label) : '',
          ready: quest.ready,
          choosePath: quest.stage?.to === 2,
        },
        paths: (['a', 'b'] as const).map((key) => ({
          key,
          name: this.pick(names[key]),
          text: this.pick(PATH_TEXT[key]),
        })),
      };
    });
  }

  /** What the signature was and is, after it has grown. */
  protected readonly ceremony = signal<{
    player: string;
    from: Stage;
    to: Stage;
    text: string;
  } | null>(null);

  /** Takes the next step of a signature; the branch at stage II is final. */
  protected evolve(signatureId: string, path: 'a' | 'b' | null): void {
    const id = this.player().id,
      before = this.signatures().find((one) => one.id === signatureId),
      league = this.gs.game()?.league;
    if (!this.editable() || !before || !league) return;
    let evolved = false;
    changeOwn(this.gs, id, (player) => {
      evolved = evolveSignature(player, signatureId, path, {
        season: league.season,
        week: league.currentWeek,
      }).ok;
    });
    if (!evolved) return;
    this.meta.record({ type: 'evolution' });
    // The input still holds the man from before, he only arrives here with the next picture.
    const grown = this.gs.squad().find((player) => player.id === id),
      after = grown && this.cards(grown).find((one) => one.id === signatureId);
    if (after)
      this.ceremony.set({
        player: playerName(this.player()),
        from: before,
        to: after,
        text: after.pathText || after.text,
      });
  }

  protected readonly uses = computed(() =>
    ATTRIBUTE_KEYS.map((key) => ({
      key,
      name: attributeName(key, this.i18n.locale()),
      value: valueOf(this.player(), key),
      text: this.pick(ATTRIBUTE_USE[key]),
      parts: sourceLine(this.player(), key, this.i18n.locale()),
    })),
  );

  protected readonly situational = computed(() =>
    ATTRIBUTE_KEYS.flatMap((key) =>
      partsOf(this.player(), key).conditional.map((effect) => ({
        attribute: attributeName(key, this.i18n.locale()),
        name: this.pick(effect.label),
        value:
          effect.op === 'add'
            ? (effect.value >= 0 ? '+' : '−') + this.number(Math.abs(effect.value), 1)
            : '×' + this.number(effect.value, 2),
        when:
          conditionText(effect.when, effect.unless, this.i18n.locale()) ||
          this.text('immer', 'always'),
      })),
    ),
  );

  protected readonly bootTypes = BOOT_TYPES;
  /** Colours the Legends Path has not opened yet are shown with the level that does. */
  protected readonly bootLooks = computed(() =>
    BOOT_LOOKS.map((look) => {
      const reward = cosmeticById('boots', look.id);
      return {
        ...look,
        locked: !!reward && !isCosmeticUnlocked(this.meta.state(), reward),
        level: reward?.level ?? 0,
      };
    }),
  );
  protected readonly boots = computed(() => {
    const game = this.gs.game(),
      equipment = this.player().equipment;
    return game
      ? {
          def: bootDef(equipment?.boot),
          look: equipment?.look ?? 'classic',
          supplier: activeSupplier(game),
        }
      : null;
  });
  protected chooseBoot(boot: BootType): void {
    changeOwn(this.gs, this.player().id, (player) => {
      setBoot(player, boot);
    });
  }
  protected chooseLook(look: string): void {
    changeOwn(this.gs, this.player().id, (player) => {
      setLook(player, look);
    });
  }
}
