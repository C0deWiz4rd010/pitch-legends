import { playerName } from '../../core/ratings';
import { centreBackFocus } from '../../core/rpg/centre-back-development';
import { GameState } from '../../models/game.model';
import type { ShapeName } from '../../shared/kit/icon-shapes';
import type { Line } from './remarks';

export interface Todo {
  id: string;
  icon: ShapeName;
  text: Line;
  route: string;
  /** Opens the file of this player. */
  player?: string;
  /** Before the whistle, not some time. */
  urgent?: boolean;
}

const OFFERS_OPEN = ['submitted', 'countered', 'fee-agreed', 'contract'];
const players = (count: number, de: string, en: string): Line => [`${count} Spieler ${de}`, `${count} ${count === 1 ? 'player' : 'players'} ${en}`];

/** What a coach should look at before the match, the most urgent first. */
export function todosOf(game: GameState): Todo[] {
  const club = game.teams.find((team) => team.id === game.clubId), squad = club?.players ?? [], week = game.league.currentWeek, todos: Todo[] = [];
  const picked = new Set(club?.formation.slots.map((slot) => slot.playerId)), injured = squad.filter((player) => player.injuryWeeks > 0), lame = injured.filter((player) => picked.has(player.id));
  if (lame.length === 1) todos.push({ id: 'lineup', icon: 'injury', urgent: true, route: '/tactics', text: [`${playerName(lame[0])} ist verletzt und aufgestellt`, `${playerName(lame[0])} is injured and in the line-up`] });
  else if (lame.length) todos.push({ id: 'lineup', icon: 'injury', urgent: true, route: '/tactics', text: [`${lame.length} Verletzte stehen in der Elf`, `${lame.length} injured men are in the line-up`] });
  const event = game.dressingRoom?.event;
  if (event && event.choice === null) todos.push({ id: 'room', icon: 'whistle', urgent: true, route: '/office', text: ['Die Kabine wartet auf eine Antwort', 'The dressing room wants an answer'] });
  const press = game.press?.current;
  if (press && press.answer === null && press.season === game.league.season && press.week >= week) todos.push({ id: 'press', icon: 'mail', urgent: true, route: '/office', text: ['Die Presse hat eine Frage', 'The press has a question'] });
  if ((game.board?.confidence ?? 60) < 30) todos.push({ id: 'board', icon: 'warning', urgent: true, route: '/season-review', text: ['Der Vorstand will Ergebnisse sehen', 'The board wants to see results'] });
  const prospect = centreBackFocus(squad);
  if (prospect) todos.push({ id: 'centre-back', icon: 'tackle', route: '/squad', player: prospect.id, text: prospect.centreBackDevelopment ? [`${playerName(prospect)} lernt Antizipation`, `${playerName(prospect)} is learning anticipation`] : [`Ein Ziel für ${playerName(prospect)} wählen`, `Choose a goal for ${playerName(prospect)}`] });
  const offers = (game.transfers?.negotiations ?? []).filter((one) => one.fromTeamId === game.clubId && OFFERS_OPEN.includes(one.status)).length;
  if (offers) todos.push({ id: 'offers', icon: 'transfer', route: '/transfer', text: offers === 1 ? ['Ein Angebot ist offen', 'One offer is open'] : [`${offers} Angebote sind offen`, `${offers} offers are open`] });
  if (!lame.length && injured.length === 1) todos.push({ id: 'injured', icon: 'injury', route: '/squad', player: injured[0].id, text: [`${playerName(injured[0])} fehlt noch ${injured[0].injuryWeeks === 1 ? 'eine Woche' : `${injured[0].injuryWeeks} Wochen`}`, `${playerName(injured[0])} is out for ${injured[0].injuryWeeks === 1 ? 'one more week' : `${injured[0].injuryWeeks} more weeks`}`] });
  else if (injured.length > lame.length) todos.push({ id: 'injured', icon: 'injury', route: '/squad', text: players(injured.length, 'verletzt', 'injured') });
  const expiring = squad.filter((player) => player.contractWeeks <= 12);
  if (expiring.length === 1) todos.push({ id: 'contracts', icon: 'contract', route: '/squad', player: expiring[0].id, text: [`Der Vertrag von ${playerName(expiring[0])} läuft aus`, `${playerName(expiring[0])}’s contract is running out`] });
  else if (expiring.length) todos.push({ id: 'contracts', icon: 'contract', route: '/transfer', text: [`${expiring.length} Verträge laufen aus`, `${expiring.length} contracts are running out`] });
  const slots = Math.max(0, (game.trainingWeek?.maxSlots ?? 0) - (game.trainingWeek?.slotsUsed ?? 0));
  if (slots) todos.push({ id: 'training', icon: 'run', route: '/training', text: slots === 1 ? ['Eine Einheit ist noch frei', 'One session is still free'] : [`${slots} Einheiten sind noch frei`, `${slots} sessions are still free`] });
  const points = squad.reduce((sum, player) => sum + player.skillPoints, 0);
  if (points) todos.push({ id: 'points', icon: 'trend', route: '/squad', text: points === 1 ? ['1 Skillpunkt vergeben', 'Spend 1 skill point'] : [`${points} Skillpunkte vergeben`, `Spend ${points} skill points`] });
  const own = game.manager?.skillPoints ?? 0;
  if (own) todos.push({ id: 'coach', icon: 'whistle', route: '/office', text: own === 1 ? ['1 Punkt für dich als Trainer', '1 point for you as a coach'] : [`${own} Punkte für dich als Trainer`, `${own} points for you as a coach`] });
  const talents = game.academy?.prospects.length ?? 0;
  if (talents) todos.push({ id: 'academy', icon: 'stud', route: '/academy', text: talents === 1 ? ['Ein Talent steht am Zaun', 'One talent is waiting at the fence'] : [`${talents} Talente stehen am Zaun`, `${talents} talents are waiting at the fence`] });
  return todos;
}
