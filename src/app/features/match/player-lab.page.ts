import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, NgZone, OnDestroy, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import * as THREE from 'three';
import { createPracticeTeams } from '../../core/football/practice';
import { applyExhibitionFigure, regenerateExhibitionLooks } from '../../core/football/exhibition-figures';
import { LOOK_GROUPS, LookGroup, createPlayerLook, rollPlayerLook } from '../../core/player-appearance';
import { ExhibitionService } from '../../core/services/exhibition.service';
import { FIGURE_GROUPS, PlayerLibraryService, StudioFigure, newFigureSeed } from '../../core/services/player-library.service';
import { PositionGroup } from '../../models/enums';
import { PlayerLook } from '../../models/visual.model';
import { HEADBAND, STUDIO_FIELDS, STUDIO_GROUP_LABELS, STUDIO_REFERENCES } from './player-studio-fields';
import { HAIR_CATALOG, HAIR_FAMILIES, HairFamily } from '../../data/player-look-catalog';
import { BANDED, dealIdentity, STYLES } from '../../core/player-casting';
import { createPlayerVisualIdentity } from '../../core/visual-identity';
import { PortraitService } from '../../core/services/portrait.service';
import { I18nService } from '../../core/services/i18n.service';
import { PlayerActionState, PlayerRuntimeSnapshot } from '../../models/match.model';
import { createAppearanceRecipe, createProceduralFootballer, measureFootSlide, poseFootballer, ProceduralFootballer } from './three-player.factory';
import { clipsEnabled, loadClipSet, setClipsEnabled } from './animation/clip-store';
import { ACTION_CONTACT_TICKS } from '../../core/football/action-timing';
import { checkPose, checkWeights } from './animation/rig-check';
import { styleTraits } from '../../core/player-style';
import { graphicsAdapter } from './graphics-capabilities';
import { figureAssets, loadFigureAssets } from './footballer/figure-assets';
import { createMatchFootballer, createModelledFootballer } from './footballer/modelled-footballer';
import { GraphicsPrefsService } from '../../core/services/graphics-prefs.service';
import { RenderCadence } from './render-cadence';
import { PlayerLookSummaryComponent } from '../../shared/components/player-look-summary.component';
import { PlayerPortraitComponent } from '../../shared/components/player-portrait.component';

/** Where the studio puts the ball for an action with a contact: height, distance in front of the figure, and the kind of contact. */
const dealtIdentity = (id: string) => dealIdentity(createPlayerVisualIdentity(id), {}, []);

const STUDIO_CONTACTS: Partial<Record<PlayerActionState, { z: number; y: number; kind: 'foot' | 'head' }>> = {
  pass: { z: .11, y: .56, kind: 'foot' }, 'through-pass': { z: .11, y: .56, kind: 'foot' }, lob: { z: .11, y: .56, kind: 'foot' },
  shot: { z: .11, y: .56, kind: 'foot' }, 'low-shot': { z: .11, y: .56, kind: 'foot' }, 'finesse-shot': { z: .11, y: .56, kind: 'foot' },
  'chip-shot': { z: .11, y: .56, kind: 'foot' }, volley: { z: .85, y: .62, kind: 'foot' }, 'side-volley': { z: 1.15, y: .6, kind: 'foot' },
  'bicycle-kick': { z: 2.0, y: .12, kind: 'foot' }, 'flying-header': { z: 1.0, y: .78, kind: 'head' },
};

type MoveGroup = 'basics' | 'attack' | 'duel' | 'keeper';
interface Move { value: PlayerActionState; de: string; en: string; group: MoveGroup }

const MOVE_GROUPS: { id: MoveGroup; de: string; en: string }[] = [
  { id: 'basics', de: 'Laufen & Jubel', en: 'Running & joy' },
  { id: 'attack', de: 'Pass & Abschluss', en: 'Passing & finishing' },
  { id: 'duel', de: 'Ballkontrolle & Zweikampf', en: 'Control & duels' },
  { id: 'keeper', de: 'Torwart', en: 'Goalkeeper' },
];

const MOVES: Move[] = [
  { value: 'idle', de: 'Bereit', en: 'Ready', group: 'basics' }, { value: 'jog', de: 'Joggen', en: 'Jog', group: 'basics' },
  { value: 'sprint', de: 'Sprinten', en: 'Sprint', group: 'basics' }, { value: 'celebrate', de: 'Torjubel', en: 'Celebration', group: 'basics' },
  { value: 'pass', de: 'Kurzpass', en: 'Short pass', group: 'attack' }, { value: 'lob', de: 'Flanke', en: 'Cross', group: 'attack' },
  { value: 'shot', de: 'Kraftschuss', en: 'Power shot', group: 'attack' }, { value: 'finesse-shot', de: 'Schlenzer', en: 'Finesse shot', group: 'attack' },
  { value: 'fake-shot', de: 'Schussfinte', en: 'Fake shot', group: 'attack' }, { value: 'header', de: 'Kopfball', en: 'Header', group: 'attack' },
  { value: 'volley', de: 'Volley', en: 'Volley', group: 'attack' }, { value: 'side-volley', de: 'Seitvolley', en: 'Side volley', group: 'attack' },
  { value: 'bicycle-kick', de: 'Fallrückzieher', en: 'Bicycle kick', group: 'attack' }, { value: 'flying-header', de: 'Flugkopfball', en: 'Diving header', group: 'attack' },
  { value: 'ball-roll', de: 'Sohlenrolle', en: 'Ball roll', group: 'duel' }, { value: 'drag-back', de: 'Zurückziehen', en: 'Drag back', group: 'duel' },
  { value: 'step-over', de: 'Übersteiger', en: 'Step-over', group: 'duel' }, { value: 'roulette', de: 'Roulette', en: 'Roulette', group: 'duel' },
  { value: 'nutmeg', de: 'Tunnel', en: 'Nutmeg', group: 'duel' }, { value: 'flick-up', de: 'Lupfer über den Gegner', en: 'Flick over', group: 'duel' },
  { value: 'heavy-touch', de: 'Schwere Annahme', en: 'Heavy touch', group: 'duel' }, { value: 'jockey', de: 'Abschirmen', en: 'Shield', group: 'duel' },
  { value: 'standing-tackle', de: 'Zweikampf', en: 'Tackle', group: 'duel' }, { value: 'slide', de: 'Grätsche', en: 'Slide tackle', group: 'duel' },
  { value: 'stumble', de: 'Stolpern', en: 'Stumble', group: 'duel' }, { value: 'fall', de: 'Sturz', en: 'Fall', group: 'duel' },
  { value: 'wall-jump', de: 'Mauersprung', en: 'Wall jump', group: 'duel' },
  { value: 'keeper-ready', de: 'Grundstellung', en: 'Set position', group: 'keeper' }, { value: 'keeper-catch', de: 'Fangen', en: 'Catch', group: 'keeper' },
  { value: 'keeper-dive', de: 'Hechten', en: 'Dive', group: 'keeper' }, { value: 'keeper-parry', de: 'Abwehren', en: 'Parry', group: 'keeper' },
  { value: 'keeper-punch', de: 'Fausten', en: 'Punch', group: 'keeper' }, { value: 'keeper-smother', de: 'Abtauchen', en: 'Smother', group: 'keeper' },
  { value: 'keeper-throw', de: 'Abwerfen', en: 'Throw', group: 'keeper' }, { value: 'keeper-roll', de: 'Abrollen', en: 'Roll out', group: 'keeper' },
];

const SPEEDS: { value: number; de: string; en: string }[] = [
  { value: 1, de: 'Normal', en: 'Normal' }, { value: 0.25, de: 'Zeitlupe ¼', en: 'Slow ¼' }, { value: 0.1, de: 'Kontaktstudie ⅒', en: 'Contact study ⅒' },
];

@Component({
  selector: 'app-player-lab', imports: [FormsModule, RouterLink, PlayerLookSummaryComponent, PlayerPortraitComponent], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="bar">
      <a routerLink="/">← {{ i18n.pick('Start', 'Home') }}</a>
      <span class="brand">{{ i18n.pick('Spielerwerkstatt', 'Player studio') }}</span>
      <a routerLink="/play" class="cta">{{ i18n.pick('Auf den Platz', 'To the pitch') }} →</a>
    </header>
    <main>
      <section class="stage">
        <div class="title"><span class="kicker">{{ i18n.pick('128 Gesichter · ein Baukasten', '128 faces · one construction kit') }}</span><h1>{{ i18n.pick('Jeder Spieler ein Original.', 'Every player an original.') }}</h1>
          <button class="zoom" [attr.aria-pressed]="closeUp()" (click)="closeUp.set(!closeUp())">{{ closeUp() ? i18n.pick('Ganze Figur', 'Whole figure') : i18n.pick('Nahaufnahme', 'Close-up') }}</button>
        </div>
        <canvas #stage role="img" [attr.aria-label]="i18n.pick('Animierte 3D-Spieleransicht', 'Animated 3D player view')" (pointerdown)="dragStart($event)" (pointermove)="dragMove($event)" (pointerup)="dragEnd($event)" (pointercancel)="dragEnd($event)"></canvas>
        @if (figuresLoading()) { <p class="error" role="status">{{ i18n.pick('Figur wird geladen …', 'Loading the player …') }}</p> }
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <div class="card">
          @if (portrait()) { <img [src]="portrait()" [alt]="i18n.pick('Portrait der ausgewählten Spielfigur', 'Portrait of the selected figure')" /> }
          <div>
            <strong>{{ i18n.pick('Spieler', 'Player') }} {{ seed() + 1 }}</strong>
            <ul>
              <li>{{ recipe().height.toFixed(2) }} m</li>
              <li>{{ buildLabel() }}</li>
              <li>{{ footLabel() }}</li>
              <li>#{{ player().kitNumber }}</li>
            </ul>
          </div>
        </div>
        <p class="hint">{{ i18n.pick('Ziehen dreht die Figur', 'Drag to turn the figure') }}</p>
        <div #transport class="transport">
          <button class="play" (click)="paused.set(!paused())">{{ paused() ? '▶ ' + i18n.pick('Abspielen', 'Play') : 'Ⅱ ' + i18n.pick('Pause', 'Pause') }}</button>
          <label class="scrub"><span>{{ moveLabel() }} · {{ cursor().toFixed(2) }} s</span><input [attr.aria-label]="i18n.pick('Bewegungsablauf', 'Timeline')" type="range" min="0" max="2.19" step=".01" [ngModel]="cursor()" (ngModelChange)="seek(+$event)" /></label>
          <div class="speed" role="group" [attr.aria-label]="i18n.pick('Tempo', 'Speed')">
            @for (speed of speeds; track speed.value) { <button [attr.aria-pressed]="timeScale() === speed.value" (click)="timeScale.set(speed.value)">{{ i18n.pick(speed.de, speed.en) }}</button> }
          </div>
          <label class="turn"><span>{{ i18n.pick('Ansicht', 'View') }}</span><input [attr.aria-label]="i18n.pick('Ansicht drehen', 'Turn the view')" type="range" min="-180" max="180" [ngModel]="rotation()" (ngModelChange)="rotation.set(+$event)" /></label>
        </div>
      </section>
      <aside>
        <section>
          <div class="head">
            <h2>{{ i18n.pick('Wer steht im Studio?', 'Who is in the studio?') }}</h2>
            <button [disabled]="galleryPage() === 0" (click)="galleryPage.set(galleryPage() - 1)" [attr.aria-label]="i18n.pick('Vorherige Identitäten', 'Previous identities')">←</button>
            <span class="page">{{ galleryPage() + 1 }} / 8</span>
            <button [disabled]="galleryPage() === 7" (click)="galleryPage.set(galleryPage() + 1)" [attr.aria-label]="i18n.pick('Nächste Identitäten', 'Next identities')">→</button>
          </div>
          <div class="gallery">@for (entry of gallery(); track entry.seed) { <button [class.active]="entry.seed === seed()" (click)="selectSeed(entry.seed)" [attr.aria-label]="i18n.pick('Spieler', 'Player') + ' ' + (entry.seed + 1)"><app-player-portrait [player]="entry.player" [team]="teams.home" [size]="80" aria-hidden="true" /><span>{{ entry.seed + 1 }}</span></button> }</div>
          <button class="wide" (click)="randomSeed()">{{ i18n.pick('Überrasch mich', 'Surprise me') }} ↗</button>
        </section>
        <section>
          <h2>{{ i18n.pick('Trikot', 'Kit') }}</h2>
          <div class="kits" role="group" [attr.aria-label]="i18n.pick('Trikot', 'Kit')">
            <button [attr.aria-pressed]="!awayKit()" (click)="awayKit.set(false)"><i [style.background]="teams.home.visuals.kits.home.shirt"></i>Harbour · {{ i18n.pick('Heim', 'Home') }}</button>
            <button [attr.aria-pressed]="awayKit()" (click)="awayKit.set(true)"><i [style.background]="teams.away.visuals.kits.home.shirt"></i>Sunset · {{ i18n.pick('Auswärts', 'Away') }}</button>
          </div>
        </section>
        <section>
          <h2>{{ i18n.pick('Sichtbares Profil', 'Visible appearance') }}</h2>
          <app-player-look-summary [look]="recipe().look" />
          <ul class="traits">
            <li class="frame">{{ frameLabel() }}</li>
            @for (trait of traits(); track trait.de) { <li>{{ i18n.pick(trait.de, trait.en) }}</li> }
          </ul>
        </section>
        <section class="builder">
          <h2>{{ i18n.pick('Figur gestalten', 'Build a player') }}</h2>
          <div class="chips">
            <button type="button" [disabled]="!unlockedGroups().length" (click)="roll()">{{ i18n.pick('Neue Figur würfeln', 'Roll a new player') }}</button>
            <button type="button" [attr.aria-pressed]="compare()" (click)="compare.set(!compare())">{{ i18n.pick('Ausgangsfigur zeigen', 'Show original') }}</button>
          </div>
          <div class="builder-controls generation-controls">
            <label>{{ i18n.pick('Frisurenfamilie beim Würfeln', 'Hair family when rolling') }}
              <select [ngModel]="hairFamily()" (ngModelChange)="hairFamily.set($event)">
                <option value="any">{{ i18n.pick('Alle Familien', 'All families') }}</option>
                @for (family of hairFamilies; track family.id) {
                  <option [value]="family.id">{{ i18n.pick(family.label[0], family.label[1]) }}</option>
                }
              </select>
            </label>
            <label>{{ i18n.pick('Figuren-Seed', 'Figure seed') }}
              <input inputmode="numeric" maxlength="10" placeholder="0–4294967295" [ngModel]="seedInput()" (ngModelChange)="seedInput.set($event)" />
            </label>
            <button type="button" [disabled]="validSeedInput() === null || !unlockedGroups().length" (click)="applySeed()">{{ i18n.pick('Seed anwenden', 'Apply seed') }}</button>
          </div>
          <p class="note">{{ i18n.pick('Der Seed baut die freien Gruppen neu. Speichere deine Figur, um die Feinarbeit zu behalten.', 'The seed rebuilds unlocked groups. Save the player to keep your manual edits.') }}</p>
          <div class="builder-controls">
            <label>{{ i18n.pick('Position', 'Position') }}
              <select [attr.aria-label]="i18n.pick('Position', 'Position')" [ngModel]="role()" (ngModelChange)="role.set($event)">
                @for (entry of roles; track entry) { <option [value]="entry">{{ roleName(entry) }}</option> }
              </select>
            </label>
            <label>{{ i18n.pick('Licht', 'Lighting') }}
              <select [attr.aria-label]="i18n.pick('Licht', 'Lighting')" [ngModel]="lighting()" (ngModelChange)="lighting.set($event)">
                <option value="day">{{ i18n.pick('Tageslicht', 'Daylight') }}</option>
                <option value="night">{{ i18n.pick('Flutlicht', 'Floodlights') }}</option>
              </select>
            </label>
            <label>{{ i18n.pick('Spielerfiguren', 'Player figures') }}
              <select [attr.aria-label]="i18n.pick('Spielerfiguren', 'Player figures')" [ngModel]="graphics.prefs().figures ?? 'new'" (ngModelChange)="graphics.update({ figures: $event === 'classic' ? 'classic' : undefined })">
                <option value="new">{{ i18n.pick('Neu', 'New') }}</option>
                <option value="classic">{{ i18n.pick('Klassisch', 'Classic') }}</option>
              </select>
            </label>
          </div>
          <div class="chips" [attr.aria-label]="i18n.pick('Blickwinkel', 'View angle')">
            <button type="button" (click)="view(0)">{{ i18n.pick('Vorn', 'Front') }}</button>
            <button type="button" (click)="view(90)">{{ i18n.pick('Seite', 'Side') }}</button>
            <button type="button" (click)="view(180)">{{ i18n.pick('Hinten', 'Back') }}</button>
            <button type="button" [attr.aria-pressed]="matchView()" (click)="toggleMatchView()">{{ i18n.pick('Matchdistanz', 'Match distance') }}</button>
          </div>
          <details>
            <summary>{{ i18n.pick('Referenzfiguren', 'Reference players') }}</summary>
            <div class="chips">
              @for (figure of referenceLooks; track figure.style) {
                <button type="button" (click)="showReference($index)">{{ i18n.pick(figure.label[0], figure.label[1]) }}</button>
              }
            </div>
          </details>
          @for (group of lookGroups; track group) {
            <details [open]="group === 'face' || group === 'hair'">
              <summary>{{ i18n.pick(groupLabels[group][0], groupLabels[group][1]) }}</summary>
              <div class="chips">
                <button type="button" [disabled]="locks().has(group)" (click)="roll(group)">{{ i18n.pick('Gruppe würfeln', 'Roll group') }}</button>
                <button type="button" [attr.aria-pressed]="locks().has(group)" (click)="toggleLock(group)">{{ i18n.pick('Beim Würfeln sperren', 'Lock when rolling') }}</button>
              </div>
              <div class="builder-controls">
                @if (group === 'hair') {
                  <label>{{ i18n.pick('Frisur', 'Haircut') }}
                    <select [attr.aria-label]="i18n.pick('Frisur', 'Haircut')" [ngModel]="editLook().hair.style" (ngModelChange)="setHairStyle(+$event)">
                      @for (family of hairFamilies; track family.id) {
                        <optgroup [attr.label]="i18n.pick(family.label[0], family.label[1])">
                          @for (cut of family.cuts; track cut.id) { <option [value]="cut.id">{{ i18n.pick(cut.label[0], cut.label[1]) }}</option> }
                        </optgroup>
                      }
                    </select>
                  </label>
                }
                @for (field of fields; track field.label) {
                  @if (field.group === group) {
                    <label>{{ i18n.pick(field.label[0], field.label[1]) }}
                      <select [attr.aria-label]="i18n.pick(field.label[0], field.label[1])" [ngModel]="field.read(editLook())" (ngModelChange)="edit(field.write(editLook(), +$event))">
                        @for (option of field.options; track $index) {
                          <option [value]="$index" [disabled]="bandless() && option === headband">{{ i18n.pick(option[0], option[1]) }}{{ bandless() && option === headband ? i18n.pick(' (nicht zu dieser Frisur)', ' (not with this hair)') : '' }}</option>
                        }
                      </select>
                    </label>
                  }
                }
                @if (group === 'gear') {
                  <label>{{ i18n.pick('Schuhfarbe', 'Boot color') }}
                    <input type="color" [ngModel]="editLook().gear.bootColor" (ngModelChange)="setBootColor($event)" />
                  </label>
                }
              </div>
              @if (group === 'hair' && editLook().gear.headwear === 'protective-cap' && editLook().hair.style > 0) {
                <p class="note">{{ i18n.pick('Der Kopfschutz verdeckt diese Frisur.', 'The protective cap covers this hair.') }}
                  <button type="button" (click)="removeProtectiveCap()">{{ i18n.pick('Kopfschutz abnehmen', 'Remove protective cap') }}</button>
                </p>
              }
            </details>
          }
          <div class="builder-controls">
            <label>{{ i18n.pick('Vorname', 'First name') }} <input maxlength="28" [ngModel]="firstName()" (ngModelChange)="firstName.set($event)" /></label>
            <label>{{ i18n.pick('Nachname', 'Last name') }} <input maxlength="28" [ngModel]="lastName()" (ngModelChange)="lastName.set($event)" /></label>
          </div>
          <div class="chips">
            <button type="button" [disabled]="!firstName().trim() && !lastName().trim()" (click)="saveFigure()">{{ i18n.pick('Figur speichern', 'Save figure') }}</button>
            @if (editingId()) { <button type="button" (click)="startNew()">{{ i18n.pick('Neue Vorlage', 'New preset') }}</button> }
            <button type="button" (click)="playDraft()">{{ i18n.pick('Im Trainingsspiel aufstellen', 'Play in practice') }}</button>
          </div>
          <p aria-live="polite">{{ status() }}</p>
          @if (library.storageError()) { <p role="alert">{{ i18n.pick('Bibliothek konnte nicht dauerhaft gespeichert werden.', 'The library could not be saved permanently.') }}</p> }
          @if (library.figures().length) {
            <h3>{{ i18n.pick('Meine Figuren', 'My players') }}</h3>
            @for (figure of library.figures(); track figure.id) {
              <div class="library-row">
                <b>{{ figure.firstName }} {{ figure.lastName }}</b><span>{{ roleName(figure.group) }}</span>
                <div class="chips">
                  <button type="button" (click)="openFigure(figure)">{{ i18n.pick('Bearbeiten', 'Edit') }}</button>
                  <button type="button" (click)="duplicate(figure)">{{ i18n.pick('Duplizieren', 'Duplicate') }}</button>
                  <button type="button" (click)="removeFigure(figure)">{{ i18n.pick('Aus Bibliothek löschen', 'Remove from library') }}</button>
                </div>
              </div>
            }
            <a routerLink="/quick">{{ i18n.pick('Im Schnellspiel aufstellen', 'Set up a quick match') }}</a>
          }
        </section>
        <section>
          <h2>{{ i18n.pick('Bewegung', 'Motion') }}</h2>
          @for (group of groups; track group.id) {
            <h3>{{ i18n.pick(group.de, group.en) }}</h3>
            <div class="chips" role="group" [attr.aria-label]="i18n.pick(group.de, group.en)">
              @for (move of movesIn(group.id); track move.value) { <button [attr.aria-pressed]="action() === move.value" (click)="action.set(move.value)">{{ i18n.pick(move.de, move.en) }}</button> }
            </div>
          }
        </section>
        <details>
          <summary>{{ i18n.pick('Animationswerkzeuge', 'Animation tools') }}</summary>
          <label class="field">{{ i18n.pick('Spieler-Seed', 'Player seed') }} <input type="number" min="0" max="127" [ngModel]="seed()" (ngModelChange)="selectSeed($event)" /></label>
          <label class="check"><input type="checkbox" [ngModel]="skeletonVisible()" (ngModelChange)="skeletonVisible.set($event)" /> {{ i18n.pick('Skelett zeigen', 'Show skeleton') }}</label>
          <label class="check"><input type="checkbox" [ngModel]="contactsVisible()" (ngModelChange)="contactsVisible.set($event)" /> {{ i18n.pick('Kontaktpunkt zeigen', 'Show contact point') }}</label>
          <label class="check"><input type="checkbox" [ngModel]="clipsOn()" (ngModelChange)="setClips($event)" /> {{ i18n.pick('Aufgenommene Clips', 'Recorded clips') }}</label>
          <label class="check"><input type="checkbox" [ngModel]="limp()" (ngModelChange)="limp.set($event)" /> {{ i18n.pick('Humpeln (verletzt)', 'Limp (injured)') }}</label>
          @if (slideCm() !== null) { <p class="slide" [class.bad]="slideCm()! > 3" data-testid="foot-slide">{{ i18n.pick('Fußrutschen', 'Foot slide') }}: {{ slideCm()!.toFixed(1) }} cm / 5 cm @if (slideCm()! > 3) { <strong>· {{ i18n.pick('zu viel', 'too much') }}</strong> } @else { <span>· {{ i18n.pick('Fuß haftet', 'foot holds') }}</span> }</p> }
          <p>{{ i18n.pick('Rezept', 'Recipe') }} v{{ recipe().version }} · Seed {{ recipe().seed }}</p>
          <button (click)="checkAllRigs()">{{ i18n.pick('Alle 128 Gelenke prüfen', 'Check all 128 rigs') }}</button>
          @if (rigStatus()) { <p data-testid="rig-status">{{ rigStatus() }}</p> }
        </details>
      </aside>
    </main>`,
  styles: [`
    :host { --ink:#eef3e9; --muted:#9db6bd; --line:#24414d; --panel:#0c1f29; --raise:#143340; --accent:#7cebc4; --gold:#f1c878;
      display:grid; grid-template-rows:auto minmax(0,1fr); height:100dvh; background:#06131a; color:var(--ink); font-family:system-ui,'Segoe UI',sans-serif; }
    h1, h2, h3 { font-family:inherit; text-transform:none; text-shadow:none; }
    .bar { display:flex; align-items:center; justify-content:space-between; gap:1rem; padding:.7rem 1.5rem; border-bottom:1px solid var(--line); font-size:.85rem; }
    .bar a { color:var(--accent); text-decoration:none; } .brand { font-weight:700; letter-spacing:.14em; text-transform:uppercase; font-size:.75rem; color:var(--muted); }
    .bar .cta { background:var(--accent); color:#06231c; font-weight:700; padding:.45rem .9rem; border-radius:999px; }
    main { display:grid; grid-template-columns:minmax(0,1fr) minmax(340px,420px); min-height:0; }
    .stage { position:relative; min-height:0; overflow:hidden;
      background:radial-gradient(ellipse 60% 55% at 50% 42%,#2a5a6c 0%,#123040 45%,#06131a 100%); }
    .stage::after { content:''; position:absolute; inset:auto 0 0 0; height:38%; background:linear-gradient(#06131a00,#06131acc); pointer-events:none; }
    canvas { position:absolute; inset:0; width:100%; height:100%; display:block; cursor:grab; touch-action:pan-y; } canvas:active { cursor:grabbing; }
    .title { position:absolute; top:1.4rem; left:1.6rem; max-width:17rem; pointer-events:none; z-index:1; }
    .kicker { display:block; font-size:.7rem; color:var(--accent); letter-spacing:.14em; text-transform:uppercase; font-weight:600; }
    h1 { font-size:clamp(1.5rem,2.3vw,2.2rem); font-weight:800; letter-spacing:-.03em; line-height:1.08; margin:.5rem 0 0; }
    .card { position:absolute; z-index:2; top:1.4rem; right:1.4rem; max-width:17rem; display:flex; align-items:center; gap:.8rem; padding:.6rem .9rem .6rem .6rem; background:#0c1f29d9; border:1px solid var(--line); border-radius:14px; backdrop-filter:blur(6px); }
    .card img { width:64px; height:64px; border-radius:50%; border:2px solid var(--accent); background:#143340; }
    .card strong { font-size:1rem; letter-spacing:.02em; } .card ul { display:flex; flex-wrap:wrap; gap:.3rem; margin:.35rem 0 0; padding:0; list-style:none; max-width:13rem; }
    .card li { font-size:.7rem; color:var(--muted); background:var(--raise); border-radius:999px; padding:.15rem .5rem; }
    .hint { position:absolute; z-index:2; left:50%; bottom:7.4rem; transform:translateX(-50%); margin:0; font-size:.7rem; color:var(--muted); pointer-events:none; }
    .zoom { pointer-events:auto; margin-top:.7rem; border-radius:999px; }
    .error { position:absolute; inset:40% 2rem auto; text-align:center; color:#ffd0c4; }
    .transport { position:absolute; z-index:2; left:1.2rem; right:1.2rem; bottom:1.1rem; display:grid; grid-template-columns:auto minmax(0,1fr); align-items:center; gap:.6rem 1rem; padding:.7rem .9rem; background:#0c1f29e6; border:1px solid var(--line); border-radius:14px; }
    .transport label { display:grid; gap:.25rem; font-size:.7rem; color:var(--muted); min-width:0; } .turn { grid-template-columns:auto minmax(0,1fr); align-items:center; gap:.6rem; }
    input[type=range] { width:100%; accent-color:var(--accent); margin:0; }
    button { font:inherit; font-size:.8rem; color:var(--ink); background:var(--raise); border:1px solid var(--line); border-radius:9px; padding:.45rem .7rem; cursor:pointer; transition:border-color .15s, background .15s; }
    button:hover { border-color:var(--accent); } button:disabled { opacity:.35; cursor:default; }
    button[aria-pressed=true] { background:var(--accent); border-color:var(--accent); color:#06231c; font-weight:700; }
    :focus-visible { outline:2px solid var(--gold); outline-offset:2px; }
    .play { min-width:6.4rem; font-weight:700; } .speed { display:flex; } .speed button { border-radius:0; margin-left:-1px; white-space:nowrap; font-family:inherit; letter-spacing:0; text-transform:none; }
    .speed button:first-child { border-radius:9px 0 0 9px; margin-left:0; } .speed button:last-child { border-radius:0 9px 9px 0; }
    aside { overflow-y:auto; padding:1.1rem 1.3rem 2rem; background:var(--panel); border-left:1px solid var(--line); }
    aside section { padding-bottom:1.1rem; margin-bottom:1.1rem; border-bottom:1px solid var(--line); }
    h2 { font-size:.95rem; font-weight:700; margin:0 0 .7rem; letter-spacing:0; } h3 { font-size:.68rem; font-weight:600; color:var(--muted); text-transform:uppercase; letter-spacing:.1em; margin:.9rem 0 .4rem; }
    .head { display:flex; align-items:center; gap:.4rem; margin-bottom:.7rem; } .head h2 { margin:0 auto 0 0; } .page { font-size:.72rem; color:var(--muted); min-width:2.6rem; text-align:center; }
    .gallery { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:.45rem; }
    .gallery button { position:relative; padding:0; aspect-ratio:1; overflow:hidden; border-radius:12px; background:#143340; }
    .gallery app-player-portrait { width:100% !important; height:100% !important; border-radius:0; } .gallery span { position:absolute; left:.3rem; bottom:.25rem; font-size:.62rem; color:var(--ink); background:#06131ab3; border-radius:999px; padding:.05rem .35rem; }
    .gallery .active { border-color:var(--accent); box-shadow:0 0 0 2px var(--accent); }
    .wide { width:100%; margin-top:.7rem; } .kits { display:grid; grid-template-columns:1fr 1fr; gap:.5rem; } .kits button { display:flex; align-items:center; gap:.5rem; text-align:left; }
    .kits i { width:1rem; height:1rem; border-radius:50%; border:2px solid #ffffff55; flex:none; }
    .builder details { border: 1px solid var(--line); border-radius: 8px; margin: .55rem 0; padding: .55rem; }
    .builder summary { cursor: pointer; font-weight: 700; margin-bottom: .45rem; }
    .builder-controls { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .45rem; margin: .55rem 0; }
    .builder-controls label { display: grid; gap: .25rem; min-width: 0; font-size: .78rem; color: var(--muted); }
    .builder-controls input, .builder-controls select { width: 100%; min-width: 0; background: var(--raise); color: inherit; border: 1px solid var(--line); padding: .36rem; border-radius: 5px; }
    .generation-controls label:first-child { grid-column: 1 / -1; }
    .generation-controls button { align-self: end; }
    .builder button:disabled { opacity: .45; cursor: default; }
    .builder .library-row { padding: .45rem 0; border-top: 1px solid var(--line); }
    .builder .library-row span { font-size: .75rem; margin-left: .45rem; }
    .builder p:empty { display: none; }
    .traits { display:flex; flex-wrap:wrap; gap:.35rem; margin:.55rem 0 0; padding:0; list-style:none; } .traits li { font-size:.76rem; padding:.3rem .65rem; border-radius:999px; background:var(--raise); border:1px solid var(--line); }
    .traits .frame { border-color:var(--gold); color:var(--gold); } .note { margin:0 0 .7rem; }
    .chips { display:flex; flex-wrap:wrap; gap:.35rem; } .chips button { border-radius:999px; padding:.35rem .7rem; }
    details { font-size:.8rem; color:var(--muted); } summary { cursor:pointer; color:var(--ink); font-weight:600; padding:.3rem 0; }
    .field { display:grid; gap:.3rem; margin:.7rem 0; font-size:.75rem; } .field input { background:#06131a; color:var(--ink); border:1px solid var(--line); border-radius:8px; padding:.45rem .6rem; font:inherit; width:7rem; }
    .check { display:flex; align-items:center; gap:.5rem; margin:.45rem 0; } p { font-size:.78rem; line-height:1.5; color:var(--muted); } .slide.bad strong { color:#ffb199; }
    @media (max-width:900px) {
      :host { height:auto; min-height:100dvh; display:block; } main { display:block; } .stage { height:62dvh; min-height:420px; }
      .title { max-width:11rem; left:1rem; top:1rem; } h1 { font-size:1.3rem; } .card { right:.8rem; top:.8rem; padding:.4rem .6rem .4rem .4rem; } .card img { width:44px; height:44px; } .card ul { display:none; }
      .transport { left:.6rem; right:.6rem; bottom:.6rem; } .transport .turn { display:none; } .speed { grid-column:1 / -1; } .speed button { flex:1; } .hint { display:none; }
      aside { border-left:0; overflow:visible; }
    }
  `],
})
export class PlayerLabPage implements AfterViewInit, OnDestroy {
  private readonly zone = inject(NgZone);
  private readonly portraits = inject(PortraitService);
  private readonly router = inject(Router);
  private readonly exhibitions = inject(ExhibitionService);
  protected readonly library = inject(PlayerLibraryService);
  protected readonly graphics = inject(GraphicsPrefsService);
  /** One man alone is drawn modelled even by a processor: what is chosen here has to be what one gets. */
  protected readonly headband = HEADBAND;
  /** A band would cut this hair in two and is left off the figure: then it is not for choice either. */
  protected readonly bandless = computed(() => this.modelled() && !BANDED.has(STYLES[this.editLook().hair.style]));
  protected readonly modelled = computed(() => this.graphics.prefs().figures !== 'classic');
  protected readonly figuresLoading = signal(false);
  protected readonly i18n = inject(I18nService);
  private readonly stage = viewChild.required<ElementRef<HTMLCanvasElement>>('stage');
  private readonly transport = viewChild.required<ElementRef<HTMLElement>>('transport');
  protected readonly teams = createPracticeTeams();
  protected readonly groups = MOVE_GROUPS;
  protected readonly speeds = SPEEDS;
  readonly seed = signal(0);
  readonly awayKit = signal(false);
  readonly rotation = signal(-20);
  readonly paused = signal(false);
  /** The camera moves in on the head and shoulders. */
  readonly closeUp = signal(false);
  readonly timeScale = signal(1);
  readonly cursor = signal(0);
  readonly action = signal<PlayerActionState>('jog');
  readonly skeletonVisible = signal(false);
  readonly clipsOn = signal(clipsEnabled());
  protected setClips(value: boolean): void { setClipsEnabled(value); this.clipsOn.set(value); }
  readonly contactsVisible = signal(false);
  readonly limp = signal(false);
  /** Drift of a planted foot for the current gait, in cm per 5 cm of travel; null when the motion is not a gait. */
  readonly slideCm = signal<number | null>(null);
  readonly rigStatus = signal('');
  readonly galleryPage = signal(0);
  readonly error = signal('');
  readonly portrait = signal('');
  readonly gallery = computed(() => Array.from({ length: 16 }, (_, index) => { const seed = this.galleryPage() * 16 + index; return { seed, player: this.playerFor(seed) }; }));
  protected readonly roles = FIGURE_GROUPS;
  protected readonly lookGroups = LOOK_GROUPS;
  protected readonly groupLabels = STUDIO_GROUP_LABELS;
  protected readonly fields = STUDIO_FIELDS;
  protected readonly hairFamilies = (Object.keys(HAIR_FAMILIES) as HairFamily[]).map(id => ({
    id, label: HAIR_FAMILIES[id], cuts: HAIR_CATALOG.filter(cut => cut.family === id),
  }));
  protected readonly hairFamily = signal<HairFamily | 'any'>('any');
  protected readonly referenceLooks = STUDIO_REFERENCES;
  protected readonly role = signal<PositionGroup>('MID');
  protected readonly lighting = signal<'day' | 'night'>('day');
  protected readonly matchView = signal(false);
  protected readonly compare = signal(false);
  protected readonly firstName = signal('');
  protected readonly lastName = signal('');
  protected readonly editingId = signal<string | null>(null);
  protected readonly status = signal('');
  protected readonly locks = signal<ReadonlySet<LookGroup>>(new Set());
  protected readonly unlockedGroups = computed(() => LOOK_GROUPS.filter(group => !this.locks().has(group)));
  protected readonly seedInput = signal('');
  protected readonly validSeedInput = computed(() => {
    const input = this.seedInput().trim(), seed = Number(input);
    return /^\d{1,10}$/.test(input) && seed < 2 ** 32 ? seed : null;
  });
  private readonly draft = signal<PlayerLook | null>(null);
  private readonly draftSeed = signal<number | null>(null);
  private readonly reference = computed(() => this.playerFor(this.seed()));
  protected readonly editLook = computed(() => this.draft() ?? createPlayerLook(this.reference().visuals));
  readonly player = computed(() => {
    const reference = this.reference();
    const seed = this.draftSeed();
    const original = this.compare();
    const firstName = this.firstName().trim(), lastName = this.lastName().trim();
    return {
      ...reference,
      id: seed === null || original ? reference.id : `studio-build-${seed}`,
      visuals: seed === null || original ? reference.visuals : dealtIdentity(`builder-${seed}`),
      positionGroup: this.role(),
      appearanceOverride: original ? undefined : this.draft() ?? undefined,
      firstName: firstName || lastName ? firstName : reference.firstName,
      lastName: firstName || lastName ? lastName : reference.lastName,
    };
  });
  readonly recipe = computed(() => createAppearanceRecipe(this.player().visuals, this.player().appearanceOverride));
  readonly kit = computed(() => {
    const team = this.awayKit() ? this.teams.away : this.teams.home;
    return this.role() === 'GK' ? team.visuals.kits.goalkeeper : team.visuals.kits.home;
  });
  protected readonly moveLabel = computed(() => { const move = MOVES.find((entry) => entry.value === this.action()); return move ? this.i18n.pick(move.de, move.en) : ''; });
  protected readonly traits = computed(() => styleTraits(this.recipe().style));
  protected readonly frameLabel = computed(() => {
    const frame = this.recipe().style.frame;
    return frame === 'lean' ? this.i18n.pick('Drahtig', 'Wiry') : frame === 'powerful' ? this.i18n.pick('Kraftpaket', 'Powerhouse') : frame === 'compact' ? this.i18n.pick('Kompakt', 'Compact') : this.i18n.pick('Ausgewogen', 'Balanced');
  });
  protected readonly buildLabel = computed(() => {
    const build = this.recipe().identity.bodyBuild;
    return build === 'strong' ? this.i18n.pick('kräftig', 'strong') : build === 'slim' ? this.i18n.pick('schlank', 'slim') : this.i18n.pick('athletisch', 'athletic');
  });
  protected readonly footLabel = computed(() => {
    const foot = this.player().foot;
    return foot === 'Left' ? this.i18n.pick('Linksfuß', 'Left-footed') : foot === 'Both' ? this.i18n.pick('Beidfüßig', 'Two-footed') : this.i18n.pick('Rechtsfuß', 'Right-footed');
  });
  private renderer?: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(29, 1, .1, 40);
  private model?: ProceduralFootballer;
  private keyLight?: THREE.DirectionalLight;
  private rimLight?: THREE.DirectionalLight;
  private skeleton?: THREE.SkeletonHelper;
  private observer?: ResizeObserver;
  private raf: number | null = null;
  private cadence = new RenderCadence();
  private software = false;
  private elapsed = 0;
  private last = 0;
  private distance = 0;
  private aspect = 1;
  private drag: { pointer: number; x: number; rotation: number } | null = null;
  private readonly previewBounds = new THREE.Box3();
  private readonly jointPosition = new THREE.Vector3();
  private transportTop = 0.77;
  private readonly marker = new THREE.Mesh(new THREE.SphereGeometry(.045,8,6),new THREE.MeshBasicMaterial({color:'#ffcb69',wireframe:true,depthTest:false}));
  private readonly ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.11,1),new THREE.MeshStandardMaterial({color:'#f7edd8',roughness:.8}));
  private disposed = false;
  constructor() {
    effect((cleanup) => {
      const player = this.player(), kit = this.kit();
      const request=new AbortController();
      let active = true; cleanup(() => { active = false; request.abort(); });
      this.modelled();
      untracked(() => { if (this.renderer) void this.showModel(); });
      void this.portraits.portrait(player, { ...this.teams.home, visuals: { ...this.teams.home.visuals, kits: { ...this.teams.home.visuals.kits, home: kit, goalkeeper: kit } } }, request.signal, 160).then(src => { if (active) this.portrait.set(src); });
    });
    effect(() => {
      // The foot-slide readout follows the shown gait and figure.
      const action = this.action();
      this.player();
      if (action !== 'jog' && action !== 'sprint') { this.slideCm.set(null); return; }
      queueMicrotask(() => this.measureSlide());
    });
    effect(() => {
      this.paused();
      this.action();
      this.rotation();
      this.closeUp();
      this.matchView();
      this.lighting();
      this.limp();
      this.skeletonVisible();
      this.contactsVisible();
      this.scheduleFrame();
    });
  }
  protected movesIn(group: MoveGroup): Move[] { return MOVES.filter((move) => move.group === group); }
  selectSeed(value: number): void {
    const seed = Math.max(0,Math.min(127,Math.trunc(Number(value)||0)));
    this.seed.set(seed);
    this.draft.set(null);
    this.draftSeed.set(null);
    this.seedInput.set('');
    this.editingId.set(null);
    this.firstName.set('');
    this.lastName.set('');
    this.compare.set(false);
    this.galleryPage.set(Math.floor(seed / 16));
  }
  /** A fixed stride through the 128 identities visits every one of them before it repeats. */
  protected randomSeed(): void { this.selectSeed((this.seed() + 37) % 128); }
  private playerFor(seed: number) { return {...this.teams.home.players.find(player => player.positionGroup !== 'GK')!,id:`studio-${seed}`,kitNumber:seed%99+1,visuals:dealtIdentity(`studio-${seed}`)}; }

  protected roleName(group: PositionGroup): string {
    const labels: Record<PositionGroup, [string, string]> = {
      GK: ['Torwart', 'Goalkeeper'], DEF: ['Abwehr', 'Defence'], MID: ['Mittelfeld', 'Midfield'], ATT: ['Angriff', 'Attack'],
    };
    return this.i18n.pick(...labels[group]);
  }

  protected view(angle: number): void { this.rotation.set(angle); }
  protected toggleMatchView(): void { this.closeUp.set(false); this.matchView.update(value => !value); }

  protected edit(look: PlayerLook): void {
    this.compare.set(false);
    this.draft.set(look);
  }

  protected setBootColor(bootColor: string): void {
    const current = this.editLook();
    this.edit({ ...current, gear: { ...current.gear, bootColor } });
  }

  protected setHairStyle(style: number): void {
    const current = this.editLook();
    if (HAIR_CATALOG[style]) this.edit({ ...current, hair: { ...current.hair, style } });
  }

  protected removeProtectiveCap(): void {
    const current = this.editLook();
    this.edit({ ...current, gear: { ...current.gear, headwear: 'none' } });
  }

  protected toggleLock(group: LookGroup): void {
    const locked = new Set(this.locks());
    if (locked.has(group)) locked.delete(group);
    else locked.add(group);
    this.locks.set(locked);
  }

  protected roll(group?: LookGroup): void {
    const seed = newFigureSeed();
    if (!group) this.useDraftSeed(seed);
    else if (!this.locks().has(group)) this.edit(rollPlayerLook(seed, this.editLook(), [group], { hairFamily: this.selectedHairFamily() }));
  }

  protected applySeed(): void {
    const seed = this.validSeedInput();
    if (seed !== null) this.useDraftSeed(seed);
  }

  private useDraftSeed(seed: number): void {
    const groups = this.unlockedGroups();
    if (!groups.length) return;
    this.draftSeed.set(seed);
    this.seedInput.set(String(seed));
    this.edit(rollPlayerLook(seed, this.editLook(), groups, { hairFamily: this.selectedHairFamily(), varyFromCurrent: false }));
  }

  private selectedHairFamily(): HairFamily | undefined {
    const family = this.hairFamily();
    return family === 'any' ? undefined : family;
  }

  protected showReference(index: number): void {
    const figure = STUDIO_REFERENCES[index];
    if (!figure) return;
    this.selectSeed(index);
    this.role.set(figure.role);
    this.action.set('idle');
    this.rotation.set(0);
    const look = this.editLook();
    this.edit({
      ...look,
      face: { ...look.face, shape: figure.shape, skin: figure.skin },
      hair: { ...look.hair, style: figure.style },
      body: { ...look.body, frame: figure.frame },
      gear: { ...look.gear, headwear: index === 5 ? 'protective-cap' : 'none' },
    });
  }

  protected startNew(): void {
    this.editingId.set(null);
    this.firstName.set('');
    this.lastName.set('');
    this.roll();
  }

  private figureDraft(): Omit<StudioFigure, 'id'> {
    return { seed: this.draftSeed() ?? this.seed(), firstName: this.firstName(), lastName: this.lastName(), studioReference: this.draftSeed() === null,
      group: this.role(), look: this.editLook() };
  }

  protected saveFigure(): void {
    const saved = this.library.save(this.figureDraft(), this.editingId() ?? undefined);
    this.editingId.set(saved.id);
    this.status.set(this.i18n.pick('Figur in der Bibliothek gespeichert.', 'Player saved to your library.'));
  }

  protected openFigure(figure: StudioFigure): void {
    if (figure.studioReference) this.selectSeed(figure.seed);
    this.editingId.set(figure.id);
    this.draftSeed.set(figure.studioReference ? null : figure.seed);
    this.seedInput.set(figure.studioReference ? '' : String(figure.seed));
    this.firstName.set(figure.firstName);
    this.lastName.set(figure.lastName);
    this.role.set(figure.group);
    this.edit(figure.look);
  }

  protected duplicate(figure: StudioFigure): void {
    const copy = this.library.duplicate(figure.id);
    if (copy) this.openFigure(copy);
  }

  protected removeFigure(figure: StudioFigure): void {
    this.library.remove(figure.id);
    if (this.editingId() === figure.id) this.editingId.set(null);
  }

  protected playDraft(): void {
    const draft = this.figureDraft();
    const seed = draft.seed;
    const {home, away} = createPracticeTeams(seed);
    regenerateExhibitionLooks(home, seed);
    regenerateExhibitionLooks(away, seed);
    const slot = home.formation.slots.find(entry => home.players.some(player => player.id === entry.playerId && player.positionGroup === draft.group));
    if (!slot || !applyExhibitionFigure(home, slot.id, { ...draft, id: this.editingId() ?? 'studio-draft' })) {
      this.status.set(this.i18n.pick('Für diese Position ist kein Startplatz verfügbar.', 'There is no starting place for this position.'));
      return;
    }
    this.exhibitions.start({
      id: `studio-practice-${seed}`, home, away, controlledTeamId: home.id, seed,
      title: { de: 'Training mit eigener Figur', en: 'Practice with your player' },
      returnUrl: '/players', returnLabel: { de: 'Spielerwerkstatt', en: 'Player studio' }, autoStart: true, rematch: true,
    });
    void this.router.navigateByUrl('/play');
  }

  protected dragStart(event: PointerEvent): void {
    this.drag = { pointer: event.pointerId, x: event.clientX, rotation: this.rotation() };
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
  }
  protected dragMove(event: PointerEvent): void {
    if (!this.drag || this.drag.pointer !== event.pointerId) return;
    const turned = this.drag.rotation + (event.clientX - this.drag.x) * 0.6;
    this.rotation.set(((turned + 180) % 360 + 360) % 360 - 180);
  }
  protected dragEnd(event: PointerEvent): void { if (this.drag?.pointer === event.pointerId) this.drag = null; }

  ngAfterViewInit(): void {
    document.body.classList.add('player-studio');
    void loadClipSet();
    try {
      const canvas=this.stage().nativeElement;
      const adapter = graphicsAdapter();
      this.software = adapter.software;
      this.cadence = new RenderCadence(adapter.software || adapter.integrated ? 1 / 30 : 0);
      this.renderer=new THREE.WebGLRenderer({canvas,antialias:!this.software,alpha:true});
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, adapter.software ? .65 : adapter.integrated ? .85 : 1.75));
      this.renderer.outputColorSpace=THREE.SRGBColorSpace;
      this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
      this.scene.add(new THREE.HemisphereLight('#e5f5ff','#3d4a52',2.3));
      const key=new THREE.DirectionalLight('#ffe9cd',2.6);key.position.set(-3,4,5);this.scene.add(key);this.keyLight=key;
      const rim=new THREE.DirectionalLight('#75e9d4',1.7);rim.position.set(2.5,2.2,-3);this.scene.add(rim);this.rimLight=rim;
      const back=new THREE.DirectionalLight('#f1c878',1.2);back.position.set(-2.5,1.5,-3);this.scene.add(back);
      // A turf-coloured stage with a lit rim; a soft blob keeps the figure on the ground.
      const plinth=new THREE.Mesh(new THREE.CylinderGeometry(1.35,1.42,.12,72),new THREE.MeshStandardMaterial({color:'#1f5a4b',roughness:.85}));plinth.position.y=-.07;this.scene.add(plinth);
      const ring=new THREE.Mesh(new THREE.TorusGeometry(1.37,.014,6,72),new THREE.MeshBasicMaterial({color:'#8bdac4'}));ring.rotation.x=Math.PI/2;ring.position.y=-.008;this.scene.add(ring);
      const circle=new THREE.Mesh(new THREE.RingGeometry(.86,.9,64),new THREE.MeshBasicMaterial({color:'#e9f4ea',transparent:true,opacity:.5}));circle.rotation.x=-Math.PI/2;circle.position.y=-.004;this.scene.add(circle);
      const shadow=new THREE.Mesh(new THREE.CircleGeometry(.5,32),new THREE.MeshBasicMaterial({color:'#03120e',transparent:true,opacity:.38,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-.002;shadow.scale.set(1,.8,1);this.scene.add(shadow);
      this.ball.position.set(0,.11,.64);this.scene.add(this.ball,this.marker);
      void this.showModel();
      const transport = this.transport().nativeElement;
      this.observer=new ResizeObserver(() => {
        const rect=canvas.getBoundingClientRect();
        this.renderer?.setSize(rect.width,rect.height,false);
        this.aspect=rect.width/Math.max(1,rect.height);
        this.transportTop = (transport.getBoundingClientRect().top - rect.top) / Math.max(1, rect.height);
        this.camera.aspect=this.aspect;this.camera.updateProjectionMatrix();
        this.frameCamera();
        this.scheduleFrame();
      });
      this.observer.observe(canvas);
      this.observer.observe(transport);
    } catch { this.error.set(this.i18n.pick('Die 3D-Ansicht konnte nicht gestartet werden. Bitte prüfe die Grafikbeschleunigung deines Browsers.', 'The 3D view could not be started. Please check the graphics acceleration of your browser.')); }
  }
  /**
   * Keeps the whole figure in the picture: the camera backs off on narrow stages, makes room for a dive and looks a
   * little below the figure's middle so the transport bar never covers the feet.
   */
  private frameCamera(): void {
    if (this.closeUp() && this.model) {
      // Fit the kit and both hands in the part of the stage above the playback controls.
      const { head, hips, leftHand, rightHand, leftForearm, rightForearm } = this.model.joints;
      const point = this.jointPosition;
      const bounds = this.previewBounds.makeEmpty();
      for (const joint of [hips, leftHand, rightHand, leftForearm, rightForearm]) bounds.expandByPoint(joint.getWorldPosition(point));
      bounds.min.x -= 0.16;
      bounds.max.x += 0.16;
      bounds.min.y -= 0.155;
      bounds.max.y += 0.155;
      bounds.max.z += 0.12;
      head.getWorldPosition(point);
      bounds.min.x = Math.min(bounds.min.x, point.x - 0.15);
      bounds.max.x = Math.max(bounds.max.x, point.x + 0.15);
      bounds.max.y = Math.max(bounds.max.y, point.y + 0.17);
      bounds.max.z = Math.max(bounds.max.z, point.z + 0.16);
      const top = this.aspect < 0.95 ? 0.20 : 0.13;
      const bottom = Math.max(top + 0.24, this.transportTop - 0.035);
      const halfFov = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
      const distance = Math.max(
        2.5,
        (bounds.max.y - bounds.min.y) / (2 * halfFov * (bottom - top)),
        (bounds.max.x - bounds.min.x) / (2 * halfFov * this.aspect * 0.86),
      );
      const x = (bounds.max.x + bounds.min.x) * 0.5;
      const y = (bounds.max.y + bounds.min.y) * 0.5 - (1 - top - bottom) * distance * halfFov;
      this.camera.position.set(x, y, bounds.max.z + distance);
      this.camera.lookAt(x, y, 0);
      return;
    }
    if (this.matchView()) {
      this.camera.position.set(0, 7.8, 12.8);
      this.camera.lookAt(0, .6, 0);
      return;
    }
    const diving=this.action()==='keeper-dive';
    const distance=(diving?6.1:5.4)*Math.max(1,.95/this.aspect);
    this.camera.position.set(0,1.5,distance);
    this.camera.lookAt(diving?.18:0,diving?.6:.78,0);
  }
  private measureSlide(): void {
    const model = this.model, action = this.action();
    if (!model || (action !== 'jog' && action !== 'sprint')) return;
    const base: PlayerRuntimeSnapshot = { id: 'slide', side: 'home', x: 0, y: 0, homeX: 0, homeY: 0, vx: 0, vy: 0, facingX: 0, facingY: 1, fitness: 100, active: true, card: 'none', action, actionStartedTick: 0, decisionCooldown: 0, skillCooldown: 0, tackleCooldown: 0, intentX: 0, intentY: 0, animationDistance: 0 };
    this.slideCm.set(measureFootSlide(model, base, action === 'sprint' ? 7.8 : 4) * 100);
  }
  /** Builds all 128 identities, checks their skin weights and poses an extreme action on each; reports the first problems. */
  protected checkAllRigs(): void {
    const problems: string[] = [];
    let worst = 0;
    const assets = this.modelled() ? figureAssets() : null;
    for (let seed = 0; seed < 128; seed++) {
      const identity = dealtIdentity(`studio-${seed}`), kitNumber = seed % 99 + 1;
      const model = assets ? createModelledFootballer(assets, { identity, kit: this.kit(), kitNumber, detail: 'medium' })
        : createProceduralFootballer(identity, this.kit(), kitNumber, false, false, true);
      const weights = checkWeights(model);
      const base: PlayerRuntimeSnapshot = { id: 'rig', side: 'home', x: 0, y: 0, homeX: 0, homeY: 0, vx: 0, vy: 0, facingX: 0, facingY: 1, fitness: 100, active: true, card: 'none', action: 'idle', actionStartedTick: 0, decisionCooldown: 0, skillCooldown: 0, tackleCooldown: 0, intentX: 0, intentY: 0, animationDistance: 0 };
      const posed = checkPose(model, () => { const state = { ...base, action: 'bicycle-kick' as const, actionStartedTick: 80 }; poseFootballer(model, state, 90, 1, true); poseFootballer(model, state, 90, 3, true); });
      worst = Math.max(worst, posed.maxStretch);
      if (weights.badWeights || weights.invalid || posed.maxStretch > 4.6) problems.push(`#${seed + 1}`);
      model.destroy();
    }
    this.rigStatus.set(problems.length
      ? this.i18n.pick(`${problems.length} von 128 auffällig: ${problems.slice(0, 8).join(', ')}`, `${problems.length} of 128 need a look: ${problems.slice(0, 8).join(', ')}`)
      : this.i18n.pick(`Alle 128 Figuren in Ordnung (größte Dehnung ${worst.toFixed(2)}×).`, `All 128 figures are fine (largest stretch ${worst.toFixed(2)}×).`));
  }
  /** Waits for the modelled figure the first time; without it the figure built in code stands in. */
  private async showModel(): Promise<void> {
    const levels = this.software ? ['medium'] as const : ['near', 'medium'] as const;
    if (this.modelled() && levels.some((level) => !figureAssets()?.levels[level])) {
      this.figuresLoading.set(true);
      await loadFigureAssets(levels);
      if (this.disposed) return;
      this.figuresLoading.set(false);
    }
    this.replaceModel();
    this.stage().nativeElement.dataset['ready'] = 'true';
  }
  private replaceModel(): void {
    this.model?.destroy();
    if (this.skeleton) {this.scene.remove(this.skeleton);this.skeleton.dispose();}
    this.model = createMatchFootballer(this.player(), this.kit(), this.modelled(), this.software && !this.modelled(), false, this.software ? 'medium' : 'near');
    this.scene.add(this.model.mesh);this.skeleton=new THREE.SkeletonHelper(this.model.mesh);this.scene.add(this.skeleton);
    this.scheduleFrame();
  }
  seek(seconds:number):void {
    this.paused.set(true);this.elapsed=Math.max(0,Math.min(2.19,seconds));this.cursor.set(this.elapsed);
    this.distance=this.elapsed*(this.action()==='sprint'?7.8:this.action()==='jog'?4:0);
    this.scheduleFrame();
  }

  private scheduleFrame(): void {
    if (this.disposed || this.raf !== null || !this.renderer || !this.model) return;
    this.zone.runOutsideAngular(() => { this.raf = requestAnimationFrame(time => this.frame(time)); });
  }

  private frame(time: number): void {
    this.raf = null;
    if (this.disposed || !this.model || !this.renderer) return;
    const paused = this.paused();
    const dt = this.last ? Math.min(.05, (time - this.last) / 1000) : 0;
    this.last = paused ? 0 : time;
    const elapsed = !paused && dt ? this.cadence.consume(dt) : 0;
    if (!paused && dt && !elapsed) {
      this.scheduleFrame();
      return;
    }
    const action=this.action();const speed=action==='sprint'?7.8:action==='jog'?4:0;
    this.elapsed += elapsed * this.timeScale();
    this.distance += speed * elapsed * this.timeScale();
    const tick=this.elapsed*60,started=Math.floor(this.elapsed/2.2)*132;
    if(Math.floor((this.elapsed%2.2)*10)!==Math.floor(this.cursor()*10)) this.cursor.set(this.elapsed%2.2);
    const contactSpec=STUDIO_CONTACTS[action];
    // The simulation's contact appears at the contact tick (release plus the wind-up), not at the release.
    const contactTick=started+(ACTION_CONTACT_TICKS[action] ?? 0);
    const state:PlayerRuntimeSnapshot={id:'preview',side:'home',x:0,y:0,homeX:0,homeY:0,vx:0,vy:speed,facingX:0,facingY:1,fitness:100,active:true,card:'none',action,actionStartedTick:started,decisionCooldown:0,skillCooldown:0,tackleCooldown:0,intentX:0,intentY:0,animationDistance:this.distance};
    const kick = !!contactSpec;
    if (contactSpec && tick >= contactTick) state.contact = { tick: contactTick, x: 0, y: contactSpec.y, z: contactSpec.z, kind: contactSpec.kind, foot: this.player().foot === 'Left' ? 'left' : 'right' };
    const keeper=action.startsWith('keeper-');
    if(keeper) state.actionTarget={x:action==='keeper-dive'?1.05:0,y:.35,z:action==='keeper-dive'?.60:action==='keeper-punch'?2.3:action==='keeper-smother'?.15:1.10};
    poseFootballer(this.model,state,tick,this.elapsed,false,0,undefined,this.limp()?1:0);
    this.model.mesh.rotation.y=this.rotation()*Math.PI/180;
    this.model.mesh.updateMatrixWorld(true);
    this.frameCamera();
    this.skeleton!.visible=this.skeletonVisible();this.marker.visible=this.contactsVisible();this.marker.position.set(state.actionTarget?.x??0,state.actionTarget?.z??contactSpec?.z??.11,state.actionTarget?.y??contactSpec?.y??.56).applyAxisAngle(new THREE.Vector3(0,1,0),this.model.mesh.rotation.y);
    // The ball waits at the contact point and flies off after the contact tick.
    const sinceContact=(tick-contactTick)/60;
    this.ball.visible = !kick || sinceContact < .5;
    this.ball.position.set(0,contactSpec?.z ?? .11,(contactSpec?.y ?? .56)+(kick&&sinceContact>0?Math.min(.5,sinceContact)*3:0)).applyAxisAngle(new THREE.Vector3(0,1,0),this.model.mesh.rotation.y);
    if(keeper) this.ball.position.set(state.actionTarget!.x,state.actionTarget!.z,state.actionTarget!.y).applyAxisAngle(new THREE.Vector3(0,1,0),this.model.mesh.rotation.y);
    this.model.setDetail(this.software || this.matchView() && !this.closeUp() ? 'medium' : 'near');
    const night = this.lighting() === 'night';
    this.keyLight?.color.set(night ? '#b9cfff' : '#ffe9cd');
    this.rimLight?.color.set(night ? '#89aaff' : '#75e9d4');
    this.renderer.toneMappingExposure = night ? .77 : 1;
    this.renderer.render(this.scene,this.camera);
    if (!paused) this.scheduleFrame();
  }
  ngOnDestroy(): void {
    document.body.classList.remove('player-studio');
    this.disposed=true;
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    this.observer?.disconnect();this.model?.destroy();this.skeleton?.dispose();
    this.scene.traverse(object=>{if(object instanceof THREE.Mesh){object.geometry.dispose();const materials=Array.isArray(object.material)?object.material:[object.material];materials.forEach(material=>material.dispose());}});
    this.renderer?.dispose();this.renderer?.forceContextLoss();
  }
}
