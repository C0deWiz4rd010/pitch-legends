import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { GameStateService } from './core/services/game-state.service';
import { createNewGame } from './data/generators';
import { KITMAN } from './features/training/remarks';
import { TrainingPage } from './features/training/training.page';
import { weekDays } from './features/training/week';

const game = () => createNewGame({ managerName: 'Kim Ott', clubName: 'Hafen 07', seed: 928 });

describe('The week on the washing line', () => {
  it('hangs three sessions between the matches', () => {
    const state = game(), days = weekDays(state);
    expect(days).toHaveLength(7);
    expect(days.filter((day) => day.slot !== undefined).map((day) => [day.long[0], day.slot])).toEqual([['Montag', 0], ['Dienstag', 1], ['Donnerstag', 2]]);
    const fixture = state.league.fixtures.find((one) => one.week === state.league.currentWeek && [one.homeTeamId, one.awayTeamId].includes(state.clubId))!;
    expect(days[5].match).toEqual({ cup: false, home: fixture.homeTeamId === state.clubId, otherId: fixture.homeTeamId === state.clubId ? fixture.awayTeamId : fixture.homeTeamId, played: false });
    expect([days[4].match, days[6].match]).toEqual([undefined, undefined]);
  });

  it('puts a cup tie on Wednesday', () => {
    const state = game(), other = state.teams.find((team) => team.id !== state.clubId)!.id;
    state.cup!.ties = [{ ...state.league.fixtures[0], competition: 'cup', week: state.league.currentWeek, homeTeamId: other, awayTeamId: state.clubId, round: 1, extraTime: false, penalties: null, winnerId: null, played: false }];
    expect(weekDays(state)[2].match).toEqual({ cup: true, home: false, otherId: other, played: false });
  });

  it('gives the kit man several different lines for every state', () => {
    for (const [mood, lines] of Object.entries(KITMAN)) {
      expect(lines.length, mood).toBeGreaterThan(3);
      expect(new Set(lines.flatMap((line) => line)).size, mood).toBe(lines.length * 2);
    }
  });
});

describe('The training page', () => {
  const open = async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(GameStateService).importState(game());
    const fixture = TestBed.createComponent(TrainingPage), element = fixture.nativeElement as HTMLElement;
    const settle = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
    const press = async (selector: string) => { element.querySelector<HTMLButtonElement>(selector)!.click(); await settle(); };
    await settle();
    return { element, press, text: (selector: string) => element.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() };
  };

  it('hangs a drill on the bib that was picked', async () => {
    const { element, press } = await open(), bibs = () => [...element.querySelectorAll('button.session-card')].map((bib) => bib.classList.contains('empty'));
    await press('li:nth-child(4) button.session-card');
    await press('.program-action button');
    expect(bibs()).toEqual([true, true, false]);
  });

  it('says what is missing, runs a whole plan and shows what came of it', async () => {
    const { element, press, text } = await open();
    await press('.program-action button');
    expect(element.querySelector<HTMLButtonElement>('.execute-button')!.disabled).toBe(true);
    expect(text('.session-card [data-tone="missing"]')).toBeTruthy();
    await press('.target-player:not([disabled])');
    expect(element.querySelector('.session-card [data-tone="missing"]')).toBeNull();
    await press('.execute-button');
    expect(element.querySelectorAll('.session-card.completed')).toHaveLength(1);
    expect(element.querySelector('.training-feedback.success')).not.toBeNull();
    expect(element.querySelectorAll('.week-results li')).toHaveLength(1);
  });
});
