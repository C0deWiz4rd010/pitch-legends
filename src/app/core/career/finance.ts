import { EXPENSE_KINDS, FinanceKind, INCOME_KINDS, emptyFinanceTotals, emptyTeamFinance } from '../../models/career.model';
import { GameState } from '../../models/game.model';
import { Team } from '../../models/team.model';
import { clubPolicy } from './ai-club';
import { clamp } from '../util';

/** Second-division clubs earn less from gates, prizes, TV and sponsors. */
const TIER_FACTOR: Record<1 | 2, number> = { 1: 1, 2: 0.55 };

export function tierOfTeam(game: GameState, teamId: string): 1 | 2 {
  if (game.league.teamIds.includes(teamId)) return game.league.tier ?? 1;
  return game.otherLeagues?.find((league) => league.teamIds.includes(teamId))?.tier ?? 1;
}

/** Books a money flow and applies it to the club balance. Expenses are passed as positive amounts. */
export function book(game: GameState, team: Team, kind: FinanceKind, amount: number): void {
  const value = Math.round(amount);
  if (!value) return;
  ensureFinance(team, game.league.season);
  team.finance.totals[kind] += value;
  const expense = EXPENSE_KINDS.includes(kind);
  team.coins = Math.max(0, team.coins + (expense ? -value : value));
}

/** Records a balance change that already happened elsewhere (legacy code paths). */
export function record(game: GameState, team: Team, kind: FinanceKind, amount: number): void {
  const value = Math.round(amount);
  if (!value) return;
  ensureFinance(team, game.league.season);
  team.finance.totals[kind] += value;
}

export function ensureFinance(team: Team, season: number): void {
  team.finance ??= emptyTeamFinance(season);
  if (team.finance.season === season) return;
  team.finance.previous = { ...team.finance.totals, season: team.finance.season };
  team.finance.season = season;
  team.finance.totals = emptyFinanceTotals();
  team.finance.balance = [];
}

/**
 * Home gate: grows with stadium level and reputation. Tuned with the ten-season run
 * (`career-longrun.spec.ts`) so a typical club roughly breaks even and money keeps its meaning.
 */
export function gateIncome(team: Team, tier: 1 | 2): number {
  const crowd = clamp(team.reputation / 65, 0.7, 1.25);
  // Returns on the stadium flatten out: the last expansion stages add less than the first ones.
  return (32000 + Math.pow(team.facilities.stadium, 0.8) * 18000) * crowd * TIER_FACTOR[tier];
}

export function matchPrize(goalsFor: number, goalsAgainst: number, tier: 1 | 2): number {
  const base = goalsFor > goalsAgainst ? 30000 : goalsFor === goalsAgainst ? 12000 : 4000;
  return base * TIER_FACTOR[tier];
}

export function weeklyTv(tier: 1 | 2): number {
  return tier === 1 ? 6000 : 2500;
}

export function weeklySponsor(team: Team, tier: 1 | 2): number {
  return (1500 + team.reputation * 60) * TIER_FACTOR[tier];
}

export const FACILITY_UPKEEP = 1400;

export const FACILITY_KEYS = ['trainingGround', 'medicalCenter', 'stadium', 'youthAcademy'] as const;

export function facilityUpgradeCost(currentLevel: number): number {
  return currentLevel * 120000;
}

/**
 * AI clubs reinvest surplus money: each season they upgrade their weakest facilities, one after the other,
 * while they hold three times the cost plus a wage reserve (at most two upgrades a season).
 * Returns the upgraded facilities.
 */
export function aiInvest(game: GameState, team: Team, wageBill: number): (typeof FACILITY_KEYS)[number][] {
  const upgraded: (typeof FACILITY_KEYS)[number][] = [];
  if (team.id === game.clubId) return upgraded;
  const policy = clubPolicy(game, team);
  const tier = tierOfTeam(game, team.id);
  for (let round = 0; round < 2; round++) {
    const score = (key: typeof FACILITY_KEYS[number]) => team.facilities[key] - (key === policy.facility ? 1.25 : 0);
    const key = [...FACILITY_KEYS].filter((key) => team.facilities[key] < 5).sort((a, b) => score(a) - score(b))[0];
    if (!key) break;
    const level = team.facilities[key];
    const cost = facilityUpgradeCost(level);
    const next = { ...team, facilities: { ...team.facilities, [key]: level + 1 } };
    const forecast = operatingBudget(next, tier, wageBill);
    if (team.coins < cost * 3 + forecast.reserve * 2 || forecast.margin < -forecast.income * 0.22) break;
    book(game, team, 'facilities', cost);
    team.facilities[key] = level + 1;
    upgraded.push(key);
  }
  return upgraded;
}

/** Grounds, staff and buildings cost money every week. */
export function weeklyUpkeep(team: Team): number {
  const f = team.facilities;
  return (f.trainingGround + f.medicalCenter + f.stadium + f.youthAcademy) * FACILITY_UPKEEP;
}

/** Guidance for the finances page: a wage bill above this drains the club over a season. */
export function sustainableWageBill(team: Team, tier: 1 | 2): number {
  const { income, operatingCosts } = operatingBudget(team, tier, 0);
  return Math.max(0, Math.round((income - operatingCosts) * 0.8 / 1000) * 1000);
}

/** Draw-based league budget. Cup income and transfer receipts are excluded from recurring income. */
export function operatingBudget(team: Team, tier: 1 | 2, wages: number, staff = 0, supplier = 0) {
  const income = Math.round(gateIncome(team, tier) / 2 + matchPrize(1, 1, tier) + weeklyTv(tier) + weeklySponsor(team, tier));
  const operatingCosts = weeklyUpkeep(team) + staff + supplier;
  const cost = wages + operatingCosts;
  const margin = income - cost;
  return {
    income, operatingCosts, cost, margin, reserve: cost * 4,
    runway: margin < 0 ? Math.floor(team.coins / -margin) : null,
  };
}

export function financeSummary(team: Team): { income: number; expenses: number; net: number } {
  const totals = team.finance?.totals ?? emptyFinanceTotals();
  const income = INCOME_KINDS.reduce((sum, kind) => sum + totals[kind], 0) + Math.max(0, totals.other);
  const expenses = EXPENSE_KINDS.reduce((sum, kind) => sum + totals[kind], 0) + Math.max(0, -totals.other);
  return { income, expenses, net: income - expenses };
}
