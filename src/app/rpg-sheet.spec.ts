import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Cond } from './core/rpg/conditions';
import { attributeSources, buildStatBlock, resolveAttribute, resolveHook } from './core/rpg/stat-block';
import { RpgService } from './core/services/rpg.service';
import { createNewGame } from './data/generators';
import { conditionText } from './data/cond-labels';
import { TALENT_NODES, talentsFor } from './data/talents';
import { Player, PlayerArchetype } from './models/player.model';
import { GameStateService } from './core/services/game-state.service';
import { GoalWallComponent } from './shared/components/player-sheet/goal-wall.component';
import { MedicalCardComponent } from './shared/components/player-sheet/medical-card.component';
import { PitchCardComponent } from './shared/components/player-sheet/pitch-card.component';
import { PersonCardComponent } from './shared/components/player-sheet/person-card.component';
import { PlayerDetailComponent } from './shared/components/player-detail.component';
import { TraitsCardComponent } from './shared/components/player-sheet/traits-card.component';
import { TalentTreeComponent } from './shared/components/player-sheet/talent-tree.component';
import { TrainingPanelComponent } from './shared/components/player-sheet/training-panel.component';

const ARCHETYPES = [...new Set(TALENT_NODES.map((node) => node.archetype))] as PlayerArchetype[];

function playerOf(archetype: PlayerArchetype, extra: Partial<Player> = {}): Player {
  const game = createNewGame({ managerName: 'Sheet', clubName: 'Sheet FC', seed: 101 });
  const player = structuredClone(game.teams[0].players[5]) as Player;
  player.archetype = archetype;
  player.traitIds = [];
  player.talentRanks = {};
  player.level = 12;
  player.skillPoints = 30;
  player.morale = 65;
  player.form = 0;
  player.dna = { version: 3, rarity: 'rare', nickname: null, signatures: [], quirks: [], chronicle: [] };
  return Object.assign(player, extra);
}

describe('Talent tree', () => {
  it('has a root, two exclusive branches and an elite node below each, for every archetype', () => {
    expect(ARCHETYPES).toHaveLength(12);
    for (const archetype of ARCHETYPES) {
      const all = talentsFor(archetype);
      // The tree grew to nine nodes (Phase 8 follow-up); the first five are still the root, two branches and their elites.
      expect(all).toHaveLength(9);
      const nodes = all.slice(0, 5);
      expect(nodes.map((node) => node.id)).toEqual([1, 2, 3, 4, 5].map((index) => `${archetype}-${index}`));
      expect(nodes.map((node) => node.tier)).toEqual([1, 2, 2, 3, 3]);
      expect(all.slice(5).map((node) => node.kind).sort()).toEqual(['action', 'action', 'mind', 'side']);
      const [root, a, b, eliteA, eliteB] = nodes;
      expect(root.requires).toBeUndefined();
      expect(a).toMatchObject({ requires: root.id, excludes: b.id, branch: 'a' });
      expect(b).toMatchObject({ requires: root.id, excludes: a.id, branch: 'b' });
      expect(eliteA.requires).toBe(a.id);
      expect(eliteB.requires).toBe(b.id);
      for (const node of [a, b, eliteA, eliteB]) expect(node.effects?.length, node.id).toBeGreaterThan(0);
    }
  });

  it('reports the status of every node and enforces it when unlocking', () => {
    const service = new RpgService();
    const player = playerOf('finisher');
    const [root, a, b, eliteA, eliteB] = talentsFor('finisher');
    expect(service.talentStatus(player, root)).toBe('open');
    expect(service.talentStatus(player, a)).toBe('needs-parent');
    expect(service.unlockTalent(player, a.id)).toBe(false);
    expect(service.unlockTalent(player, root.id)).toBe(true);
    expect(service.talentStatus(player, a)).toBe('open');
    expect(service.unlockTalent(player, a.id)).toBe(true);
    expect(service.talentStatus(player, b)).toBe('excluded');
    expect(service.unlockTalent(player, b.id)).toBe(false);
    player.level = 8;
    expect(service.talentStatus(player, eliteA)).toBe('needs-level');
    player.level = 10;
    expect(service.talentStatus(player, eliteA)).toBe('open');
    expect(service.talentStatus(player, eliteB)).toBe('needs-parent');
    player.skillPoints = 0;
    expect(service.talentStatus(player, eliteA)).toBe('needs-points');
    player.skillPoints = 10;
    service.unlockTalent(player, eliteA.id);
    service.unlockTalent(player, eliteA.id);
    expect(service.talentStatus(player, eliteA)).toBe('owned');
    expect(service.unlockTalent(player, eliteA.id)).toBe(false);
  });

  it('keeps ranks from before the tree grew valid', () => {
    const player = playerOf('finisher', { talentRanks: { 'finisher-2': 1 } });
    const block = buildStatBlock(player);
    expect(block.base.shooting).toBeGreaterThan(buildStatBlock(playerOf('finisher')).base.shooting);
  });

  it('lets talent branches act through the effect pipeline, scaled by rank', () => {
    const player = playerOf('finisher', { talentRanks: { 'finisher-1': 1, 'finisher-2': 2 } });
    const block = buildStatBlock(player);
    expect(resolveHook(block, 'shotError', 1, 0)).toBeCloseTo(0.94, 5);
    const other = buildStatBlock(playerOf('finisher', { talentRanks: { 'finisher-1': 1, 'finisher-3': 2 } }));
    expect(resolveAttribute(other, 'shooting', Cond.inOppBox)).toBeCloseTo(resolveAttribute(other, 'shooting', 0) + 2, 5);
  });
});

describe('Attribute sources', () => {
  it('adds up to the attribute the match starts from and lists situational effects', () => {
    const player = playerOf('finisher', { talentRanks: { 'finisher-1': 2 }, traitIds: ['rock'] });
    player.dna!.quirks = [{ id: 'derby-hero', revealed: true }];
    player.training = { mastery: {}, load: [2, 2, 2, 2], weekLoad: 0, buffs: [{ drillId: 'strength', effects: [{ hook: 'physical', op: 'add', value: 3 }], season: 1, week: 1 }] };
    const physical = attributeSources(player, 'physical', player.position);
    expect(physical.talents).toBe(0);
    expect(physical.traits).toBe(6);
    expect(physical.training).toBe(3);
    expect(physical.base + physical.talents + physical.traits + physical.training + physical.quirks + physical.state).toBeCloseTo(physical.total, 5);
    const shooting = attributeSources(player, 'shooting', player.position);
    expect(shooting.talents).toBe(4);
    expect(attributeSources(player, 'shooting', player.position).conditional.some((effect) => effect.source.kind === 'quirk' && effect.when === Cond.derby)).toBe(true);
    const root = attributeSources(player, 'shooting');
    expect(root.total).toBeGreaterThan(0);
  });

  it('shows form, morale and position as separate points', () => {
    const player = playerOf('finisher', { form: 5, morale: 100 });
    expect(attributeSources(player, 'shooting', player.position).state).toBeGreaterThan(0);
    const bad = playerOf('finisher', { form: -5, morale: 10 });
    expect(attributeSources(bad, 'shooting', bad.position).state).toBeLessThan(0);
  });

  it('describes situations in both languages', () => {
    expect(conditionText(Cond.derby | Cond.late, 0, 'en')).toBe('from minute 75, in derbies');
    expect(conditionText(0, Cond.derby, 'de')).toBe('außer im Derby');
    expect(conditionText(0, 0, 'en')).toBe('');
  });
});

describe('Player sheet components', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('draws the talent tree and unlocks an open node with a click', () => {
    const fixture = TestBed.createComponent(TalentTreeComponent);
    const player = playerOf('speedster');
    fixture.componentRef.setInput('player', player);
    const unlocked: string[] = [];
    fixture.componentInstance.unlock.subscribe((id) => unlocked.push(id));
    fixture.detectChanges();
    const nodes = fixture.nativeElement.querySelectorAll('button.node') as NodeListOf<HTMLButtonElement>;
    expect(nodes).toHaveLength(9);
    expect(nodes[0].getAttribute('data-status')).toBe('open');
    expect(nodes[1].getAttribute('data-status')).toBe('needs-parent');
    // A click only previews: nothing is spent until the choice is confirmed.
    nodes[0].click();
    fixture.detectChanges();
    expect(unlocked).toEqual([]);
    expect(fixture.nativeElement.querySelector('.detail')).not.toBeNull();
    expect(nodes[0].getAttribute('aria-pressed')).toBe('true');
    const confirm = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((button) => /Schießen|Shoot/.test(button.textContent!))!;
    confirm.click();
    expect(unlocked).toEqual(['speedster-1']);
  });

  it('shows the talents of a stranger without anything to shoot', () => {
    const fixture = TestBed.createComponent(TalentTreeComponent);
    fixture.componentRef.setInput('player', playerOf('speedster'));
    fixture.componentRef.setInput('viewOnly', true);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('button.node')!.click();
    fixture.detectChanges();
    expect(element.querySelector('.detail h3')).not.toBeNull();
    expect(element.querySelector('.preview')).toBeNull();
  });

  it('hangs what counts most first and points at the best shot he can pay for', () => {
    const fixture = TestBed.createComponent(GoalWallComponent);
    const player = playerOf('finisher', { positionGroup: 'ATT', position: 'ST', skillPoints: 1, potential: 95 });
    for (const key of ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'stamina', 'goalkeeping'] as const) player.attributes[key] = 60;
    player.attributes.shooting = 85;
    fixture.componentRef.setInput('player', player);
    fixture.componentRef.setInput('editable', true);
    const shots: string[] = [];
    fixture.componentInstance.upgrade.subscribe((key) => shots.push(key));
    fixture.detectChanges();
    const holes = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button.target')];
    expect(holes).toHaveLength(8);
    // Shooting costs three balls and he has one: it says so and cannot be shot at.
    expect(holes[0].getAttribute('aria-label')).toMatch(/Schuss|Shooting/);
    expect(holes[0].getAttribute('aria-disabled')).toBe('true');
    holes[0].click();
    expect(shots).toEqual([]);
    const first = holes.filter((hole) => hole.querySelector('.tip'));
    expect(first).toHaveLength(1);
    expect(first[0].getAttribute('aria-disabled')).toBeNull();
    first[0].click();
    expect(shots).toHaveLength(1);
    fixture.componentRef.setInput('editable', false);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.tip, .balls')).toBeNull();
    expect(holes[0].getAttribute('aria-disabled')).toBe('true');
  });

  it('shows mastery, load and buffs of a player', () => {
    const fixture = TestBed.createComponent(TrainingPanelComponent);
    const player = playerOf('speedster');
    player.training = { mastery: { pace: 60, shooting: 100 }, load: [2, 3, 2, 4], weekLoad: 2, buffs: [{ drillId: 'sprints', effects: [], season: 1, week: 1 }] };
    fixture.componentRef.setInput('player', player);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('figure')).toHaveLength(8);
    expect(element.querySelector('circle.value.full')).not.toBeNull();
    expect(element.querySelectorAll('.load svg circle')).toHaveLength(5);
    expect(element.querySelector('.chip')?.getAttribute('data-zone')).toMatch(/green|yellow|red/);
    expect(element.querySelector('.buff')?.textContent).toContain('Sprints');
  });

  /** A career with a man of the own squad and one of another club. */
  function career() {
    const gs = TestBed.inject(GameStateService), game = createNewGame({ managerName: 'Sheet', clubName: 'Sheet FC', seed: 101 });
    gs.importState(game);
    return { gs, own: () => gs.squad()[5], stranger: game.teams.find((team) => team.id !== game.clubId)!.players[3] };
  }

  it('spends points, learns traits and changes boots only for a man of the own squad', () => {
    const { gs, own } = career();
    gs.mutate((draft) => { const player = draft.teams.find((team) => team.id === draft.clubId)!.players.find((one) => one.id === own().id)!; player.skillPoints = 9; player.level = 20; player.traitIds = []; });
    const traits = TestBed.createComponent(TraitsCardComponent);
    traits.componentRef.setInput('player', own());
    traits.componentRef.setInput('editable', true);
    traits.detectChanges();
    (traits.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.more button')!.click();
    expect(own().traitIds).toHaveLength(1);
    expect(own().skillPoints).toBe(5);
    traits.componentRef.setInput('editable', false);
    traits.detectChanges();
    expect((traits.nativeElement as HTMLElement).querySelector('button')).toBeNull();

    const pitch = TestBed.createComponent(PitchCardComponent);
    pitch.componentRef.setInput('player', own());
    pitch.componentRef.setInput('editable', true);
    pitch.detectChanges();
    const shelf = [...(pitch.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.shelf button')];
    shelf[1].click();
    pitch.componentRef.setInput('player', own());
    pitch.detectChanges();
    expect(shelf[1].getAttribute('aria-pressed')).toBe('true');
    pitch.componentRef.setInput('editable', false);
    pitch.detectChanges();
    expect((pitch.nativeElement as HTMLElement).querySelector('.shelf')).toBeNull();
  });

  it('shows what a signature was and what it has become', () => {
    const { gs, own } = career();
    gs.mutate((draft) => {
      const player = draft.teams.find((team) => team.id === draft.clubId)!.players.find((one) => one.id === own().id)!;
      player.level = 30;
      player.dna!.signatures = [{ ...player.dna!.signatures![0]!, id: 'hoover', level: 1, path: null, progress: { activations: 400, shots: 90, goals: 60 } }];
    });
    const fixture = TestBed.createComponent(PitchCardComponent);
    fixture.componentRef.setInput('player', own());
    fixture.componentRef.setInput('editable', true);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.paths button')!.click();
    fixture.detectChanges();
    expect(own().dna!.signatures![0]!.level).toBe(2);
    const [before, after] = [...element.querySelectorAll('.grown p')].map((stage) => stage.textContent);
    expect(before).toMatch(/Vorher|Before/);
    expect(after).toContain('II');
    expect(after).not.toBe(before);
  });

  it('names an injury in words and lets the plan be chosen', () => {
    const { gs, own } = career();
    const injury = { id: 'x', diagnosisId: 'ankle-sprain', area: 'ankle', severity: 'moderate', cause: 'training', startedSeason: 1, startedWeek: 1, initialWeeks: 4, remainingWeeks: 4, recurrenceRisk: 0.12, rehabPlan: 'standard', returnFitness: 75 } as unknown as NonNullable<Player['medical']['activeInjury']>;
    gs.mutate((draft) => { const player = draft.teams.find((team) => team.id === draft.clubId)!.players.find((one) => one.id === own().id)!; player.medical.activeInjury = injury; player.injuryWeeks = 4; });
    const fixture = TestBed.createComponent(MedicalCardComponent);
    const show = () => { fixture.componentRef.setInput('player', own()); fixture.componentRef.setInput('injury', own().medical.activeInjury); fixture.componentRef.setInput('editable', true); fixture.detectChanges(); };
    show();
    const element = fixture.nativeElement as HTMLElement, plans = element.querySelectorAll<HTMLButtonElement>('.plans button');
    expect(element.textContent).toMatch(/Knöchel verstaucht|Sprained ankle/);
    expect(element.textContent).not.toContain('ankle-sprain');
    plans[0].click();
    show();
    expect(own().medical.activeInjury?.rehabPlan).toBe('conservative');
    expect(plans[0].getAttribute('aria-pressed')).toBe('true');
    // A fast way back needs the medical centre at level 2.
    plans[2].click();
    expect(own().medical.activeInjury?.rehabPlan).toBe('conservative');
  });

  it('keeps a hidden quirk hidden and tells the story of a man', () => {
    const { own } = career();
    const player = structuredClone(own());
    player.dna!.quirks = [{ id: 'derby-hero', revealed: false }];
    const fixture = TestBed.createComponent(PersonCardComponent);
    fixture.componentRef.setInput('player', player);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.quirks h4')?.textContent).toBe('???');
    expect(element.querySelector('section p')?.textContent?.length).toBeGreaterThan(20);
    expect(element.querySelector('app-appearance-picker')).toBeNull();
  });

  it('opens the file of a stranger read only and without the training card', () => {
    const { own, stranger } = career();
    const fixture = TestBed.createComponent(PlayerDetailComponent);
    fixture.componentRef.setInput('playerId', own().id);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement, tabs = () => element.querySelectorAll<HTMLButtonElement>('[role=tab]');
    expect(tabs()).toHaveLength(5);
    for (const tab of tabs()) { tab.click(); fixture.detectChanges(); expect(tab.getAttribute('aria-selected')).toBe('true'); expect(element.querySelector('#sheet-panel')!.children.length).toBeGreaterThan(0); }
    fixture.componentRef.setInput('playerId', stranger.id);
    fixture.detectChanges();
    expect(tabs()).toHaveLength(4);
    tabs()[0].click();
    fixture.detectChanges();
    expect([...element.querySelectorAll('button.target')].every((hole) => hole.getAttribute('aria-disabled') === 'true')).toBe(true);
  });
});
