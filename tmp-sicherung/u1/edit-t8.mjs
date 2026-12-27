import { rep } from './rep.mjs';
rep('src/app/features/free-training/free-training.page.html', [
[`[disabled]="players()[counter.key] <= fewest(counter.key)"`, `[disabled]="!possible(counter.key, -1)"`],
[`[disabled]="players()[counter.key] >= most"`, `[disabled]="!possible(counter.key, 1)"`]]);
rep('src/app/features/free-training/free-training.page.ts', [
[`import { MOST_PLAYERS, SITUATIONS,`, `import { SITUATIONS,`],
[`  protected fewest(key: 'own' | 'opponents'): number { return key === 'own' ? this.situation().fewest : 0; }
  protected readonly most = MOST_PLAYERS;
`, `  private changed(key: 'own' | 'opponents', step: 1 | -1) {
    const { situation, players } = this.settings();
    return trainingPlayers(situation, { ...players[situation], [key]: players[situation][key] + step });
  }

  protected possible(key: 'own' | 'opponents', step: 1 | -1): boolean {
    return this.changed(key, step)[key] !== this.players()[key];
  }
`],
[`[situation]: trainingPlayers(situation, { ...players[situation], [key]: players[situation][key] + step }) } });`, `[situation]: this.changed(key, step) } });`]]);
