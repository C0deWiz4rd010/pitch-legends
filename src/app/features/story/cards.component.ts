import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { BUILDINGS, TRADE_PRICE, findOf } from '../../data/story-mode/finds';
import { RULE_WORDS } from '../../data/story-mode/year-words';
import { lessonOf } from '../../data/story-mode/lessons';
import type { StoryState, Waiting } from '../../models/story-mode.model';
import { Action, cupStrength } from '../../core/story/engine';
import { DRILLS, findsMax, nextStep } from '../../core/story/rules';
import { schoolWorld } from '../../core/schoolworld/world';
import { attributeName } from '../../shared/attribute-name';
import { KIT } from '../../shared/kit/kit';
import { I18nService } from '../../core/services/i18n.service';
import { StoryService } from '../../core/services/story.service';
import { StoryFaceComponent } from './face.component';
import { Face, StoryView } from './story-view';

interface Card { id: string; title: string; text: string; gain?: string; cost?: string; face?: Face; action: Action; closed?: string }
interface Desk { title: string; text: string; cards: Card[]; leave?: { text: string; action: Action } }

/** Everything that is one choice out of a few: a drill, a find, a building, a lesson, an opponent, a new man. */
@Component({
  selector: 'app-story-cards',
  imports: [KIT, StoryFaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (desk(); as desk) {
      <section class="desk" aria-labelledby="desk-title">
        <h2 id="desk-title" class="kit-sign">{{ desk.title }}</h2>
        @if (desk.text) { <p class="text">{{ desk.text }}</p> }
        <div class="cards">
          @for (card of desk.cards; track card.id) {
            <button type="button" appThing class="card" [attr.aria-disabled]="card.closed ? true : null" [attr.data-card]="card.id" (click)="act.emit(card.action)">
              @if (card.face; as face) { <app-story-face [face]="face" [size]="96" /> }
              <span class="body">
                <b>{{ card.title }}</b>
                @if (card.text) { <span>{{ card.text }}</span> }
                @if (card.gain) { <span class="gain">{{ card.gain }}</span> }
                @if (card.cost || card.closed) { <span class="cost">{{ card.closed || card.cost }}</span> }
              </span>
            </button>
          }
        </div>
        @if (desk.leave; as leave) { <p class="leave"><button type="button" appTape data-testid="story-leave" (click)="act.emit(leave.action)"><span>{{ leave.text }}</span></button></p> }
      </section>
    }
  `,
  styles: `
    :host { display: block; container: desk / inline-size; }
    .desk { max-width: 1000px; margin: 0 auto; font: 400 16px/1.45 var(--font-read); }
    h2 { font-size: 30px; }
    .text { max-width: 46em; margin: 8px 0 0; line-height: inherit; text-wrap: pretty; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr)); gap: 16px; margin-top: 18px; }
    .card { --ring-gap: -8px; display: flex; align-items: flex-start; justify-content: flex-start; gap: 14px; padding: 16px 18px 18px; text-align: left; color: var(--paper-ink); background: linear-gradient(112deg, #fbf4e2, #e9dcbc); border-radius: 4px 6px 5px 4px; box-shadow: 1px 4px 7px rgb(2 9 13 / 38%); transition: transform var(--snap); }
    .card:nth-child(odd) { transform: rotate(calc(-.5deg * var(--tilt))); }
    .card:nth-child(even) { transform: rotate(calc(.6deg * var(--tilt))); }
    .card:hover:not([aria-disabled='true']) { transform: translateY(-4px); }
    .card[aria-disabled='true'] { color: #4a4a40; background: #cfc7b2; }
    .card app-story-face { --wide: 84px; }
    .body { display: grid; gap: 6px; min-width: 0; font: 400 15px/1.4 var(--font-read); letter-spacing: 0; }
    .body b { font: 400 22px/1.08 var(--font-sign); letter-spacing: .012em; }
    .gain, .cost { font-weight: 600; }
    .gain { color: #1d5130; }
    .cost { color: #8a2431; }
    .leave { margin: 26px 0 0; text-align: right; }
    :host-context(body.high-contrast) .card { color: #000508; background: #fff; border: 2px solid #000508; outline: 2px solid #fff; }
    :host-context(body.high-contrast) :is(.gain, .cost) { color: #000508; }
    @container desk (max-width: 520px) { h2 { font-size: 25px; } .leave { text-align: center; } }
  `,
})
export class StoryCardsComponent {
  private readonly view = inject(StoryView);
  private readonly i18n = inject(I18nService);
  private readonly service = inject(StoryService);
  readonly story = input.required<StoryState>();
  readonly item = input.required<Waiting>();
  readonly act = output<Action>();

  protected readonly desk = computed<Desk | null>(() => {
    const s = this.story(), item = this.item(), v = this.view, find = (id: string): Pick<Card, 'id' | 'title' | 'text' | 'gain'> => {
      const f = findOf(id)!, mate = f.with && s.finds.includes(f.with) && f.pair ? ` ${v.text('Dazu', 'Plus')}: ${v.pair(f.pair.does)}` : '';
      return { id, title: v.pair(f.name), text: v.pair(f.story), gain: v.pair(f.does) + mate };
    };
    switch (item.is) {
      case 'drill': return {
        title: v.text('Wer trainiert heute?', 'Who trains today?'), text: v.text('Eine Reihe wird besser. Müde werden alle.', 'One line gets better. Everybody gets tired.'),
        cards: DRILLS.map((d) => ({ id: d.id, title: v.group(d.id), text: d.key.map((key) => attributeName(key, this.i18n.locale())).join(v.text(' und ', ' and ')), action: { do: 'drill', group: d.id } as const })),
      };
      case 'finds': return {
        title: v.text('Fundbüro', 'Lost property'), text: v.text(`Eine davon. Du trägst ${s.finds.length} von ${findsMax(s)}.`, `One of these. You carry ${s.finds.length} of ${findsMax(s)}.`),
        cards: item.offer.filter((id) => findOf(id)).map((id) => ({ ...find(id), action: { do: 'take', find: id } as const })), leave: { text: v.text('Nichts davon', 'None of them'), action: { do: 'take', find: null } },
      };
      case 'drop': return {
        title: v.text('Der Spind ist voll', 'The locker is full'), text: v.text('Eine Sache muss zurück.', 'One thing has to go back.'),
        cards: [item.find, ...s.finds].map((id) => ({ ...find(id), action: { do: 'drop', find: id } as const })),
      };
      case 'build': return {
        title: v.text('Werkraum', 'Workshop'), text: v.text(`Ihr habt ${s.bricks} Ziegel. Was steht, bleibt stehen.`, `You have ${s.bricks} bricks. What stands, stays.`),
        cards: [
          ...BUILDINGS.map((b) => ({ id: b.id, next: nextStep(s, b) })).flatMap(({ id, next }) => (next ? [{ id, title: v.pair(next.name), text: '', gain: v.pair(next.does), ...this.price(s, next.price), action: { do: 'build', building: id } as const }] : [])),
          { id: 'trade', title: v.text('Tausch mit Reimers', 'A swap with Reimers'), text: v.text('Er fragt nicht, wofür. Ihr fragt nicht, woher.', 'He doesn’t ask what for. You don’t ask where from.'), gain: v.text('eine von drei Fundsachen, bis zum Sommer', 'one of three finds, until summer'), ...this.price(s, TRADE_PRICE), action: { do: 'build', building: 'trade' } as const },
        ],
        leave: { text: v.text('Weiter sparen', 'Keep saving'), action: { do: 'build', building: null } },
      };
      case 'lesson': return {
        title: v.text('Wer zeigt dir etwas?', 'Who shows you something?'), text: v.text('Nach dem Turnier bleiben drei länger. Du hast Zeit für einen.', 'After the tournament three of them stay behind. You have time for one.'),
        cards: item.offer.map((id) => lessonOf(id)!).map((l) => ({ id: l.id, title: v.pair(l.name), text: v.pair([`„${l.says[0]}“`, `“${l.says[1]}”`]), gain: v.pair(l.does), face: v.face(s, l.from, []), action: { do: 'lesson', lesson: l.id } as const })),
      };
      case 'opponent': return {
        title: v.text('Freie Wahl', 'Free choice'), text: v.text('Ihr habt das letzte Turnier gewonnen. Sucht euch den Gegner aus.', 'You won the last tournament. Choose your opponent.'),
        cards: item.offer.map((id) => ({ id, school: v.school(id)! })).map(({ id, school }) => ({ id, title: v.both(school.call), text: v.both(school.said[0]), gain: undefined, cost: v.text(`Stärke ${this.cupStrength(s, id)}`, `Rating ${this.cupStrength(s, id)}`), face: v.captain(school), action: { do: 'opponent', school: id } as const })),
      };
      case 'sky': return {
        title: v.text('Wohin zeigt der Hahn?', 'Where does the cock point?'), text: v.text('Das Wetter bleibt das ganze Turnier.', 'The weather stays for the whole tournament.'),
        cards: item.offer.map((id) => ({ id, title: { clear: v.text('Trocken', 'Dry'), rain: v.text('Regen', 'Rain'), storm: v.text('Sturm', 'Gale'), snow: v.text('Schnee', 'Snow') }[id], text: { clear: v.text('Der Ball macht, was er soll.', 'The ball does as it is told.'), rain: v.text('Der Ball läuft schneller und bleibt in Pfützen liegen.', 'The ball runs faster, and stops in puddles.'), storm: v.text('Hohe Bälle gehören dem Wind.', 'High balls belong to the wind.'), snow: '' }[id], action: { do: 'sky', weather: id } as const })),
      };
      case 'rule': return {
        title: v.text('Kopf', 'Heads'), text: v.text('Der andere Kapitän hat Zahl gesagt. Ihr bestimmt die Sonderregel.', 'The other captain said tails. You choose the special rule.'),
        cards: item.offer.map((id) => ({ id, title: v.pair(RULE_WORDS[id].name), text: v.pair(RULE_WORDS[id].text), action: { do: 'rule', rule: id } as const })),
      };
      case 'again': return {
        title: v.text(`${item.facts.goals}:${item.facts.against}. Hat jemand den Schlusspfiff gehört?`, `${item.facts.goals}–${item.facts.against}. Did anybody hear the final whistle?`), text: v.text('Die Pfeife ohne Kugel gilt einmal im Jahr. Die Beine werden davon nicht frischer, und Versprechen zählen erst im neuen Spiel.', 'The whistle without its pea works once a year. It does not freshen your legs, and promises only count in the new match.'),
        cards: [{ id: 'again', title: v.text('Noch einmal spielen', 'Play it again'), text: v.text('Dieses Ergebnis ist dann weg. Das neue gilt.', 'This result is gone then. The new one counts.'), action: { do: 'again', yes: true } }],
        leave: { text: v.text('Doch, es war Schluss', 'Yes, it was over'), action: { do: 'again', yes: false } },
      };
      case 'newcomer': {
        const p = item.player;
        return {
          title: v.text('Einer steht am Zaun', 'Somebody is at the fence'), text: v.sentence(item.reason),
          cards: [{ id: 'yes', title: v.nameOf(p), text: `${v.pair(item.job)}, ${p.age}. ${v.group(p.positionGroup)}.`, gain: v.text(`Stärke ${p.overall}, kann ${p.potential} werden`, `Rating ${p.overall}, could reach ${p.potential}`), face: { name: v.nameOf(p), role: '', player: p, team: v.ourKit() }, action: { do: 'welcome', yes: true } }],
          leave: { text: v.text('Diesmal nicht', 'Not this time'), action: { do: 'welcome', yes: false } },
        };
      }
      default: return null;
    }
  });

  private cupStrength(s: StoryState, id: string): number { return cupStrength(this.service.world() ?? schoolWorld(s.word), s, id); }

  private price(s: StoryState, price: number): Pick<Card, 'cost' | 'closed'> {
    const v = this.view, cost = v.text(`${price} Ziegel`, `${price} ${price === 1 ? 'brick' : 'bricks'}`);
    return { cost, closed: price > s.bricks ? v.text(`${cost}, ${price - s.bricks} fehlen`, `${cost}, ${price - s.bricks} short`) : undefined };
  }
}
