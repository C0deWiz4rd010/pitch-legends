import { quickSimulate } from '../src/app/core/career/quick-sim';
import { xpToNextForLevel } from '../src/app/core/progression';
import { buildStatBlock, resolveHook } from '../src/app/core/rpg/stat-block';
import { roleMatchReports } from '../src/app/core/rpg/match-development';
import { MatchEngineService } from '../src/app/core/services/match-engine.service';
import { createNewGame } from '../src/app/data/generators';
import { MatchResult, emptyMatchRoleActions } from '../src/app/models/match.model';
import { groupForPosition } from '../src/app/core/ratings';
import { impactPoints } from '../src/app/data/evolutions';
import { Player } from '../src/app/models/player.model';
import { Team } from '../src/app/models/team.model';

const careerSeeds = [101010, 20260809, 27112026];
const roles = ['GK', 'DEF', 'MID', 'ATT'] as const;
const engine = new MatchEngineService();

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function range(values: number[]) {
  const sorted = [...values].sort((first, second) => first - second);
  return { min: sorted[0], median: sorted[Math.floor(sorted.length / 2)], max: sorted.at(-1) };
}

/** Reference formula from 26d8938, retained so the same input can be compared with later rules. */
function legacyXp(player: Player, result: MatchResult, home: boolean): number {
  const contribution = result.contributions[player.id];
  const score = result.homeScore - result.awayScore;
  const outcome = score * (home ? 1 : -1);
  const xp = 42 + (contribution?.goals ?? 0) * 30 + (contribution?.assists ?? 0) * 18
    + Math.round((result.ratings[player.id] - 6.5) * 22)
    + (outcome > 0 ? 25 : outcome === 0 ? 10 : 0)
    + (result.manOfTheMatchId === player.id ? 20 : 0);
  return Math.round(resolveHook(buildStatBlock(player), 'xpGain', Math.max(10, xp), 0));
}

function roster(team: Team) {
  return Object.fromEntries(roles.map((role) => {
    const players = team.players.filter((player) => player.positionGroup === role);
    return [role, {
      players: players.length,
      age: range(players.map((player) => player.age)),
      level: range(players.map((player) => player.level)),
      potentialHeadroom: range(players.map((player) => player.potential - player.overall)),
      situationalModifiers: range(players.map((player) => sum(Object.values(buildStatBlock(player).mods).map((mods) => mods?.length ?? 0)))),
    }];
  }));
}

const careers = careerSeeds.map((seed) => {
  const game = createNewGame({ managerName: 'RPG Baseline', clubName: 'Reference FC', seed });
  const club = game.teams.find((team) => team.id === game.clubId)!;
  const fixtures = game.league.fixtures
    .filter((fixture) => fixture.homeTeamId === club.id || fixture.awayTeamId === club.id)
    .sort((first, second) => first.week - second.week).slice(0, 3);
  const matches = fixtures.flatMap((fixture) => {
    const home = game.teams.find((team) => team.id === fixture.homeTeamId)!;
    const away = game.teams.find((team) => team.id === fixture.awayTeamId)!;
    const results = {
      engine: engine.simulate(home, away, fixture.week, seed + fixture.week, fixture.id),
      quick: quickSimulate(home, away, { fixtureId: fixture.id, week: fixture.week, season: game.league.season }),
    };
    return Object.entries(results).map(([mode, result]) => ({ mode, result, isHome: home.id === club.id }));
  });
  return { seed, club, matches };
});

const modalities = ['engine', 'quick'].map((mode) => {
  const matches = careers.flatMap(({ club, matches }) => matches.filter((match) => match.mode === mode).map((match) => ({ club, ...match })));
  const appearances = matches.flatMap(({ club, result, isHome }) => club.players
    .filter((player) => player.id in result.ratings)
    .map((player) => ({ role: player.positionGroup, xp: legacyXp(player, result, isHome) })));
  const tracked = matches.flatMap(({ club, result }) => club.players.flatMap((player) => result.participation?.[player.id] ?? []));
  const roleReports = matches.flatMap(({ club, result }) => roleMatchReports(club, result));
  const signatures = matches.flatMap(({ result }) => result.signatures ?? []);
  return {
    mode,
    fixtures: matches.length,
    ownRatedAppearances: appearances.length,
    ownUnratedSquadSlots: sum(matches.map(({ club, result }) => club.players.filter((player) => !(player.id in result.ratings)).length)),
    teamInterceptions: sum(matches.map(({ result, isHome }) => (isHome ? result.homeStats : result.awayStats).interceptions)),
    individuallyAttributed: tracked.length ? {
      appearances: tracked.length,
      substitutes: tracked.filter((appearance) => !appearance.started).length,
      interceptions: sum(tracked.map((appearance) => appearance.interceptions)),
      minutes: range(tracked.map((appearance) => appearance.minutes)),
    } : null,
    signatureReports: signatures.length,
    signatureImpact: range(signatures.map(impactPoints)),
    roleProgression: Object.fromEntries(roles.map((role) => {
      const entries = roleReports.filter((entry) => entry.group === role);
      const roleEntries = tracked.filter((entry) => groupForPosition(entry.position) === role);
      const tally = { ...emptyMatchRoleActions(), interceptions: sum(roleEntries.map((entry) => entry.interceptions)) };
      for (const entry of roleEntries) {
        tally.saves += entry.roleActions?.saves ?? 0;
        tally.tacklesWon += entry.roleActions?.tacklesWon ?? 0;
        tally.progressivePasses += entry.roleActions?.progressivePasses ?? 0;
        tally.qualityShots += entry.roleActions?.qualityShots ?? 0;
        tally.goalsConceded += entry.roleActions?.goalsConceded ?? 0;
      }
      return [role, { actions: range(entries.map((entry) => entry.actions)), xp: range(entries.map((entry) => entry.xp.total)), tally }];
    })),
    legacyXpByPosition: Object.fromEntries(roles.map((role) => {
      const xp = appearances.filter((entry) => entry.role === role).map((entry) => entry.xp);
      return [role, { count: xp.length, ...range(xp) }];
    })),
  };
});

console.log(JSON.stringify({
  reference: '26d8938 XP formula, first three league fixtures independently from the starting squads',
  xpCurve: Array.from({ length: 29 }, (_, index) => xpToNextForLevel(index + 1)),
  careers: careers.map(({ seed, club }) => ({ seed, coins: club.coins, weeklyPlayerWages: sum(club.players.map((player) => player.salary)), roster: roster(club) })),
  modalities,
}, null, 2));
