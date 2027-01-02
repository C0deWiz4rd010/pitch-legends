import * as THREE from 'three';
import { createPracticeTeams } from '../../core/football/practice';
import { ACTION_CONTACT_TICKS, ACTION_DURATION_TICKS } from '../../core/football/action-timing';
import { DEFAULT_GRAPHICS_PREFS, GraphicsPrefs } from '../../core/graphics-prefs';
import { PlayerActionState, PlayerRuntimeSnapshot } from '../../models/match.model';
import { Player } from '../../models/player.model';
import { KitDesign } from '../../models/visual.model';
import { createBallMesh, paintBall } from '../match/ball-mesh';
import { loadClipSet } from '../match/animation/clip-store';
import { loadFigureAssets } from '../match/footballer/figure-assets';
import { createMatchFootballer } from '../match/footballer/modelled-footballer';
import { graphicsAdapter, wantsModelledFigures } from '../match/graphics-capabilities';
import { RenderCadence } from '../match/render-cadence';
import { poseFootballer, ProceduralFootballer } from '../match/three-player.factory';

const TICK = 60;
/** The best attacking player of the practice side stands in, in that side's shirt, until there is a club of one's own. */
export function menuStandIn(): { player: Player; kit: KitDesign; club: string } {
  const { players, visuals, name } = createPracticeTeams().home;
  const attackers = players.filter((player) => player.positionGroup === 'ATT' || player.positionGroup === 'MID');
  return { player: attackers.reduce((best, player) => (player.overall > best.overall ? player : best)), kit: visuals.kits.home, club: name };
}

/** The footballer of the main menu: stands with the ball, plays one move when asked to, and wears whatever kit is being designed. */
export class MenuStage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(27, 1, 0.1, 40);
  private readonly turn = new THREE.Group();
  private readonly ball: THREE.Object3D;
  private readonly shadow: THREE.Mesh;
  private readonly ballShadow: THREE.Mesh;
  private readonly observer: ResizeObserver;
  private readonly cadence: RenderCadence;
  private readonly software: boolean;
  private model?: ProceduralFootballer;
  private raf: number | null = null;
  private last = 0;
  private time = 0;
  private action: PlayerActionState = 'idle';
  private startedAt = 0;
  private wanted?: { player: Player; kit: KitDesign };
  private building = false;
  private disposed = false;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly still: () => boolean, private readonly prefs: GraphicsPrefs = DEFAULT_GRAPHICS_PREFS) {
    const adapter = graphicsAdapter();
    this.software = adapter.software;
    this.cadence = new RenderCadence(adapter.software || adapter.integrated ? 1 / 30 : 0);
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !adapter.software });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, adapter.software ? 0.65 : adapter.integrated ? 1 : 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    // Floodlights: a warm key from the front, two cold ones from the stands behind.
    this.scene.add(new THREE.HemisphereLight('#c4dcf5', '#2f4a38', 1.15));
    for (const [color, power, x, y, z] of [['#ffe6c4', 2.3, -3.4, 3.6, 4.4], ['#a9d4ff', 2.4, 3.4, 3.4, -4], ['#d5ffe0', 1.2, -3.6, 3, -3.5]] as const) {
      const light = new THREE.DirectionalLight(color, power);
      light.position.set(x, y, z);
      this.scene.add(light);
    }
    this.shadow = blob(0.62, 0.55);
    this.ballShadow = blob(0.17, 0.5);
    const leather = createBallMesh(0.11);
    paintBall(leather, '#17242b', '#f6f4ea');
    this.ball = new THREE.Mesh(leather.geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
    this.turn.rotation.y = -0.42;
    this.turn.add(this.ball, this.shadow, this.ballShadow);
    this.scene.add(this.turn);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    document.addEventListener('visibilitychange', this.schedule);
    void loadClipSet();
  }

  /** Swaps the figure; while one is being built only the latest wish counts. */
  async show(player: Player, kit: KitDesign): Promise<void> {
    this.wanted = { player, kit };
    if (this.building) return;
    this.building = true;
    try {
      const modelled = wantsModelledFigures(this.prefs), detail = this.software ? 'medium' : 'near';
      if (modelled) await loadFigureAssets([detail]);
      while (this.wanted && !this.disposed) {
        const { player: next, kit: wear } = this.wanted;
        this.wanted = undefined;
        this.model?.destroy();
        this.model = createMatchFootballer(next, wear, modelled, this.software, false, detail);
        this.turn.add(this.model.mesh);
        this.canvas.dataset['ready'] = 'true';
        this.resize();
      }
    } finally {
      this.building = false;
    }
  }

  /** Plays a move once and returns to standing with the ball. */
  play(action: PlayerActionState): void {
    if (this.still()) return;
    this.action = action;
    this.startedAt = this.time;
    this.schedule();
  }

  dispose(): void {
    this.disposed = true;
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    document.removeEventListener('visibilitychange', this.schedule);
    this.observer.disconnect();
    this.model?.destroy();
    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      for (const material of [object.material].flat() as THREE.Material[]) material.dispose();
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private readonly schedule = (): void => {
    if (this.disposed || this.raf !== null || !this.model || document.hidden) return;
    this.raf = requestAnimationFrame((time) => this.frame(time));
  };

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height || this.disposed) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    // The whole figure with the ball has to fit, on a tall phone as on a wide screen.
    const distance = 4.9 * Math.max(1, 0.68 / this.camera.aspect);
    this.camera.position.set(0, 1.05, distance);
    this.camera.lookAt(0, 0.98, 0);
    // On a phone he stands to the side of the list: moved in the picture, so the canvas never reaches over the edge.
    const shift = parseFloat(getComputedStyle(this.canvas).getPropertyValue('--shift')) || 0;
    this.camera.setViewOffset(width, height, -shift * width, 0, width, height);
    this.camera.updateProjectionMatrix();
    this.draw();
    this.schedule();
  }

  private frame(now: number): void {
    this.raf = null;
    const step = this.cadence.consume(this.last ? Math.min(0.05, (now - this.last) / 1000) : 0);
    this.last = now;
    if (step) {
      this.time += step;
      this.draw();
    }
    // Without motion one picture is enough; the next change draws again.
    if (!this.still()) this.schedule();
    else this.last = 0;
  }

  private draw(): void {
    if (!this.model || this.disposed) return;
    const since = (this.time - this.startedAt) * TICK;
    const length = this.action === 'celebrate' ? 170 : (ACTION_DURATION_TICKS[this.action] ?? 30) + 6;
    if (this.action !== 'idle' && since > length) {
      this.action = 'idle';
      this.startedAt = this.time;
    }
    const tick = this.time * TICK;
    const state: PlayerRuntimeSnapshot = {
      id: 'menu', side: 'home', x: 0, y: 0, homeX: 0, homeY: 0, vx: 0, vy: 0, facingX: 0, facingY: 1, fitness: 100, active: true, card: 'none',
      action: this.action, actionStartedTick: Math.floor(this.startedAt * TICK), decisionCooldown: 0, skillCooldown: 0, tackleCooldown: 0, intentX: 0, intentY: 0, animationDistance: 0,
    };
    if (this.action === 'step-over' || this.action === 'roulette') state.actionTarget = { x: 1, y: 0, z: 0 };
    poseFootballer(this.model, state, tick, this.time, this.still());
    this.moveBall(tick - state.actionStartedTick);
    this.renderer.render(this.scene, this.camera);
  }

  /** At his feet; a struck ball leaves and the next one rolls in once he has recovered. */
  private moveBall(since: number): void {
    const contact = ACTION_CONTACT_TICKS[this.action] ?? 0, struck = STRUCK.has(this.action) ? (since - contact) / TICK : -1;
    const rolling = this.action === 'idle' ? Math.max(0, 1 - since / 26) : 0;
    let x = 0.3, y = 0.11, z = 0.4;
    if (struck > 0) {
      z += struck * 17;
      y += struck * 3.2;
      x += struck * 2.5;
    } else if (this.action === 'celebrate') x = 0.5;
    else if (rolling && this.startedAt > 0) x += rolling * rolling * 0.29;
    this.ball.position.set(x, y, z);
    if (struck > 0) this.ball.rotation.x += 0.35;
    this.ball.visible = struck < 0.42;
    this.ballShadow.visible = this.ball.visible && y < 0.5;
    this.ballShadow.position.set(x, 0.004, z);
  }
}

const STRUCK: ReadonlySet<PlayerActionState> = new Set(['pass', 'shot', 'finesse-shot', 'lob']);

/** A soft dark patch that keeps feet and ball on the ground. */
function blob(radius: number, strength: number): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d')!;
  const fade = context.createRadialGradient(32, 32, 2, 32, 32, 32);
  fade.addColorStop(0, `rgba(2,12,8,${strength})`);
  fade.addColorStop(1, 'rgba(2,12,8,0)');
  context.fillStyle = fade;
  context.fillRect(0, 0, 64, 64);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.003;
  return mesh;
}
