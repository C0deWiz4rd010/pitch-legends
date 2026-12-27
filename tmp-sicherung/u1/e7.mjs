import { rep } from './rep.mjs';
rep('src/app/core/football/tutorial.ts',[
["import type { ArcadeMatch } from '../services/arcade-match';","import type { ArcadeMatch } from '../services/arcade-match';\nimport type { ExhibitionRequest } from '../services/exhibition.service';"],
["/** Runs one lesson: places","/** What the match page needs to play a lesson. Whoever offers one from somewhere else says where the player goes afterwards. */\nexport function lessonRequest(lesson: Lesson, back: Pick<ExhibitionRequest, 'returnUrl' | 'returnLabel'> = { returnUrl: '/tutorial', returnLabel: { de: 'Alle Lektionen', en: 'All lessons' } }): ExhibitionRequest {\n  const { home, away } = lessonTeams(lesson);\n  return {\n    id: `lesson-${lesson.id}`, home, away, controlledTeamId: home.id, seed: lesson.seed, title: lesson.title, ...back,\n    difficulty: 'easy', halfMinutes: 8, autoStart: true, rematch: true, lessonId: lesson.id,\n  };\n}\n\n/** Runs one lesson: places"]]);
rep('src/app/core/services/exhibition.service.ts',[["  challengeId?: string;\n","  challengeId?: string;\n  /** A lesson of the tutorial is played on top of this match. */\n  lessonId?: string;\n"]]);
rep('src/app/features/match/three-pitch.renderer.ts',[
[`  private markerMeshes: THREE.Mesh[] = [];

  /** Training cones of a challenge; passed cones turn green. */
  setMarkers(markers: ReadonlyArray<{ x: number; y: number; done: boolean }>): void {
    while (this.markerMeshes.length < markers.length) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.75, 12), new THREE.MeshStandardMaterial({ color: '#ff8a1f', roughness: 0.6 }));
      cone.position.y = 0.375;
      cone.castShadow = true;
      this.scene.add(cone);
      this.markerMeshes.push(cone);
    }
    this.markerMeshes.forEach((mesh, index) => {
      const marker = markers[index];
      mesh.visible = !!marker;
      if (!marker) return;
      mesh.position.x = (marker.x - FIELD_LENGTH / 2) * this.lastDirection;
      mesh.position.z = marker.y - FIELD_WIDTH / 2;
      (mesh.material as THREE.MeshStandardMaterial).color.set(marker.done ? '#3ad27a' : '#ff8a1f');
    });
  }`,`  private drillMarkers: DrillMarkers | null = null;

  /** What a challenge or a lesson marks on the pitch. */
  setMarkers(markers: readonly DrillMarker[]): void {
    if (!markers.length && !this.drillMarkers) return;
    (this.drillMarkers ??= new DrillMarkers(this.scene)).update(markers, this.lastDirection);
  }`],
["import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';","import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';\nimport { DrillMarkers } from './drill-markers';\nimport type { DrillMarker } from '../../core/football/drill';"]]);
rep('src/app/app.routes.ts',[["  { path: 'legends', loadC","  { path: 'tutorial', loadComponent: () => import('./features/tutorial/tutorial.page').then((m) => m.TutorialPage) },\n  { path: 'legends', loadC"]]);
rep('src/app/app.ts',[["(?:play|players|legends|quick|challenges|modes|","(?:play|players|legends|quick|challenges|tutorial|modes|"]]);
rep('src/app/app-navigation.ts',[["{ path: 'challenges', de: 'Herausforderungen', en: 'Challenges' }, ","{ path: 'challenges', de: 'Herausforderungen', en: 'Challenges' }, { path: 'tutorial', de: 'Tutorial', en: 'Tutorial' }, "]]);
rep('src/app/features/match/match.page.scss',[["top: calc(18px + 46px * var(--hud-scale, 1)); left: 50%;","top: calc(62px + 46px * var(--hud-scale, 1)); left: 50%;"],["// Training challenges\n","// Training challenges, under the name of a restart that the drawn HUD shows below the score\n"]]);
rep('src/app/features/match/live/match-pause-menu.component.ts',[["  readonly auto = input(false);\n","  readonly auto = input(false);\n  /** A challenge or a lesson: nothing to simulate, to substitute or to give up, the way out is to leave. */\n  readonly drill = input(false);\n"]]);
rep('src/app/features/match/match.page.html',[
["        @if (drillHud(); as hud) {\n          <div class=\"challenge-hud\" role=\"status\">","        @if (drillHud(); as hud) { @if (hud.lesson) {\n          @if (livePlay()) { <app-lesson-panel [hud]=\"hud\" [device]=\"lessonDevice()\" [repeatButton]=\"repeatButton()\" (repeat)=\"repeatDrill()\" /> }\n        } @else {\n          <div class=\"challenge-hud\" role=\"status\">"],
["            @if (hud.flash) { <strong>{{ i18n.pick(hud.flash.de, hud.flash.en) }}</strong> }\n          </div>\n        }","            @if (hud.flash) { <strong>{{ i18n.pick(hud.flash.de, hud.flash.en) }}</strong> }\n          </div>\n        } }"],
["[start]=\"pauseSection()\" [auto]=\"autoEnabled()\"","[start]=\"pauseSection()\" [auto]=\"autoEnabled()\" [drill]=\"!!drillHud()\""],
["  @if (challengeResult(); as challengeEnd) {","  @if (lessonResult(); as lessonEnd) {\n    <app-lesson-result [lesson]=\"lessonEnd.lesson\" [progress]=\"lessonEnd.progress\" [leaveUrl]=\"leaveUrl\" [leaveLabel]=\"leaveLabel()\" (play)=\"playLesson($event)\" (again)=\"retryDrill()\" />\n  } @else if (challengeResult(); as challengeEnd) {"],
["(click)=\"retryChallenge()\"","(click)=\"retryDrill()\""]]);
rep('src/app/features/match/match.page.ts',[
["import { DrillController, DrillHud } from '../../core/football/drill';","import { DrillController, DrillHud } from '../../core/football/drill';\nimport { Lesson, TutorialController, TutorialProgress, completeLesson, lessonById, lessonRequest } from '../../core/football/tutorial';"],
["import { MatchHintsComponent } from './live/match-hints.component';","import { LessonPanelComponent } from './live/lesson-panel.component';\nimport { LessonResultComponent } from './live/lesson-result.component';\nimport { MatchHintsComponent } from './live/match-hints.component';"],
["MatchComparisonComponent, MatchHintsComponent,","MatchComparisonComponent, LessonPanelComponent, LessonResultComponent, MatchHintsComponent,"],
["  /** What is played on top of this match, if anything: so far the training challenges. */","  /** What is played on top of this match, if anything: a challenge or a lesson of the tutorial. */"],
["  protected readonly challengeResult = signal<","  protected readonly lessonResult = signal<{ lesson: Lesson; progress: TutorialProgress } | null>(null);\n  /** The names a lesson uses for the buttons. A touch screen that has not been touched yet still says `keyboard`. */\n  protected readonly lessonDevice = computed(() => {\n    const device = this.inputDevice();\n    return device === 'gamepad' || device === 'touch' ? device : this.coarsePointer ? 'touch' : 'keyboard';\n  });\n  /** Up on the directional pad starts a try again, unless the player has bound it to something else. */\n  protected readonly repeatButton = computed(() => BUTTON_ACTIONS.some((action) => buttonFor(this.controlPrefs.prefs(), action) === REPEAT_BUTTON) ? null : REPEAT_BUTTON);\n  private repeatHeld = false;\n  protected readonly challengeResult = signal<"],
["type PagePhase =","const REPEAT_BUTTON = 12;\n\ntype PagePhase ="],
["    const definition = CHALLENGES.find((candidate) => candidate.id === this.exhibition?.challengeId);\n    this.drill = definition ? new ChallengeController(definition, this.arcade) : null;\n    this.drill?.start();","    this.drill = this.createDrill(this.arcade);\n    this.drill?.start();\n    this.drillHud.set(this.drill?.hud() ?? null);\n    this.lessonResult.set(null);"],
["  protected resumeMatch(): void {","  private createDrill(match: ArcadeMatch): DrillController | null {\n    const lesson = lessonById(this.exhibition?.lessonId);\n    if (lesson) return new TutorialController(lesson, match);\n    const definition = CHALLENGES.find((candidate) => candidate.id === this.exhibition?.challengeId);\n    return definition ? new ChallengeController(definition, match) : null;\n  }\n\n  protected resumeMatch(): void {"],
["        if (this.drill.done) { this.finishChallenge(); return; }","        if (this.drill.done) { this.finishDrill(); return; }"],
["  private finishChallenge(): void {\n    const challenge = this.drill;\n    // Medals and records belong to the challenges; other drills leave nothing behind.\n    if (!(challenge instanceof ChallengeController)) return;\n    cancelAnimationFrame(this.raf);\n","  private finishDrill(): void {\n    const drill = this.drill;\n    if (drill instanceof ChallengeController) this.finishChallenge(drill);\n    else if (drill instanceof TutorialController) this.lessonResult.set({ lesson: drill.lesson, progress: completeLesson(this.store, drill.lesson.id) });\n    else return;\n    cancelAnimationFrame(this.raf);\n    this.drill = null;\n    this.drillHud.set(null);\n    this.phase.set('result');\n    this.destroyRenderer();\n    this.audio.whistle();\n  }\n\n  /** Medals and records are a matter of the challenges alone. */\n  private finishChallenge(challenge: ChallengeController): void {\n"],
["unitDe: definition.unit.de, unitEn: definition.unit.en });\n    this.drill = null;\n    this.drillHud.set(null);\n    this.phase.set('result');\n    this.destroyRenderer();\n    this.audio.whistle();\n  }\n\n  protected retryChallenge(): void {\n    this.challengeResult.set(null);","unitDe: definition.unit.de, unitEn: definition.unit.en });\n  }\n\n  /** Another lesson is another match: the page is opened afresh for it. */\n  protected async playLesson(lesson: Lesson): Promise<void> {\n    const { returnUrl = '/tutorial', returnLabel = { de: 'Alle Lektionen', en: 'All lessons' } } = this.exhibition ?? {};\n    this.exhibitions.start(lessonRequest(lesson, { returnUrl, returnLabel }));\n    await this.router.navigateByUrl('/tutorial', { skipLocationChange: true });\n    await this.router.navigateByUrl('/play');\n  }\n\n  /** Places the running try again at once, where the drill knows such a thing. */\n  protected repeatDrill(): void {\n    if (!this.drill?.repeat || !this.livePlay()) return;\n    this.resetInputs();\n    this.drill.repeat();\n  }\n\n  protected retryDrill(): void {\n    this.challengeResult.set(null);"],
["    if (event.code === 'KeyQ' && this.livePlay() && !event.repeat)","    if (event.code === 'Backspace' && this.drill?.repeat) {\n      event.preventDefault();\n      if (!event.repeat) this.repeatDrill();\n      return;\n    }\n    if (event.code === 'KeyQ' && this.livePlay() && !event.repeat && !this.drillHud()?.lesson)"],
["    const down = (button: number) => !!gamepad?.buttons[button]?.pressed && this.padGate.open(button);","    const down = (button: number) => !!gamepad?.buttons[button]?.pressed && this.padGate.open(button);\n    const again = this.repeatButton() !== null && down(REPEAT_BUTTON);\n    if (again && !this.repeatHeld) this.repeatDrill();\n    this.repeatHeld = again;"],
]);
rep('src/app/features/match/live/match-pause-menu.component.html',[
["        <button type=\"button\" [attr.aria-pressed]=\"auto()\"","        @if (!drill()) {\n        <button type=\"button\" [attr.aria-pressed]=\"auto()\""],
["(click)=\"forfeit.emit()\">{{ i18n.pick('Aufgeben', 'Forfeit') }}</button>\n","(click)=\"forfeit.emit()\">{{ i18n.pick('Aufgeben', 'Forfeit') }}</button>\n        }\n"]]);
