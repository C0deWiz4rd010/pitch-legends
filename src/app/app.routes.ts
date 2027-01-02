import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { GameStateService } from './core/services/game-state.service';
import { StartComponent } from './features/start/start.component';

declare const ngDevMode: unknown;

export const routes: Routes = [
  // All parts of the menu kit on one page, for whoever builds with them. The build for players leaves it out.
  ...(typeof ngDevMode === 'undefined' || ngDevMode ? [{ path: 'kit', loadComponent: () => import('./features/kit/kit.page').then((m) => m.KitPage) }] : []),
  { path: 'players', loadComponent: () => import('./features/match/player-lab.page').then(m => m.PlayerLabPage) },
  { path: 'play', loadComponent: () => import('./features/match/match.page').then((m) => m.MatchPage) },
  { path: '', pathMatch: 'full', canMatch: [() => inject(GameStateService).hasGame()],
    loadComponent: () => import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage) },
  { path: '', pathMatch: 'full', component: StartComponent },
  // The same menu for a club that already exists: the career itself opens at the dashboard.
  { path: 'menu', component: StartComponent },
  { path: 'squad', loadComponent: () => import('./features/squad/squad.page').then((m) => m.SquadPage) },
  { path: 'tactics', loadComponent: () => import('./features/tactics/tactics.page').then((m) => m.TacticsPage) },
  { path: 'training', loadComponent: () => import('./features/training/training.page').then((m) => m.TrainingPage) },
  { path: 'match', loadComponent: () => import('./features/match/match.page').then((m) => m.MatchPage) },
  { path: 'transfer', loadComponent: () => import('./features/transfer/transfer.page').then((m) => m.TransferPage) },
  { path: 'league', loadComponent: () => import('./features/league/league.page').then((m) => m.LeaguePage) },
  { path: 'modes', loadComponent: () => import('./features/modes/modes.page').then((m) => m.ModesPage) },
  { path: 'modes/story', loadComponent: () => import('./features/story/story.page').then((m) => m.StoryPage) },
  { path: 'quick', loadComponent: () => import('./features/quick/quick.page').then((m) => m.QuickPage) },
  { path: 'challenges', loadComponent: () => import('./features/challenges/challenges.page').then((m) => m.ChallengesPage) },
  { path: 'tutorial', loadComponent: () => import('./features/tutorial/tutorial.page').then((m) => m.TutorialPage) },
  { path: 'free-training', loadComponent: () => import('./features/free-training/free-training.page').then((m) => m.FreeTrainingPage) },
  { path: 'legends', loadComponent: () => import('./features/legends/legends.page').then((m) => m.LegendsPage) },
  { path: 'academy', loadComponent: () => import('./features/academy/academy.page').then((m) => m.AcademyPage) },
  { path: 'office', loadComponent: () => import('./features/office/office.page').then((m) => m.OfficePage) },
  { path: 'meta', loadComponent: () => import('./features/meta/meta.page').then((m) => m.MetaPage) },
  { path: 'finances', loadComponent: () => import('./features/finances/finances.page').then((m) => m.FinancesPage) },
  { path: 'season-review', loadComponent: () => import('./features/season-review/season-review.page').then((m) => m.SeasonReviewPage) },
  { path: 'facilities', loadComponent: () => import('./features/facilities/facilities.page').then((m) => m.FacilitiesPage) },
  { path: 'controls', loadComponent: () => import('./features/controls/controls.page').then((m) => m.ControlsPage) },
  { path: 'settings', loadComponent: () => import('./features/settings/settings.page').then((m) => m.SettingsPage) },
  { path: '**', redirectTo: '' },
];
