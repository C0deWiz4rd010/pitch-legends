import { dnaOf } from '../../core/rpg/player-dna';
import { AURA_FROM, RARITY_DEFS, Rarity, atLeast } from '../../data/rarity';
import * as THREE from 'three';
import { ArcadeActor, ArcadeMatch, FIELD_LENGTH, FIELD_WIDTH, GOAL_WIDTH, GOAL_HEIGHT, PITCH, applyPitch } from '../../core/services/arcade-match';
import { resolveMatchKits, MatchKitSelection } from '../../core/kit-visuals';
import { contrastRatio, hash32 } from '../../core/visual-identity';
import { ReplayView, replayView } from './replay-camera';
import { CAGE_FENCE, HeroShot, ReplayShot, celebrationShot } from './replay-director';
import { MatchRenderFrame, MatchRenderState, MatchSnapshot, PlayerRuntimeSnapshot } from '../../models/match.model';
import { Player } from '../../models/player.model';
import { MATCH_TICK } from '../../core/football/match-types';
import { Impact, impactShake } from '../../core/football/impact';
import type { BodyImpact } from './impact-watch';
import { CameraKick } from './camera-kick';
import { TurfSpray, burstOf } from './turf-spray';
import { RefereeRig } from './animation/referee';
import { Touchline } from './animation/touchline';
import { CelebrationStage, slidesOnTurf } from './animation/celebration-stage';
import { MatchMoods } from './animation/match-moods';
import { GpuTimer } from './gpu-timer';
import { decideQuality } from './quality-policy';
import { SAFE_TEAM_COLORS } from '../../core/hud-prefs';
import { ULTIMATE_COST } from '../../core/rpg/signatures';
import { DEFAULT_HUD_VIEW, HINTS_AREA, HudLayout, HudRect, HudView, HudViewOptions, LOW_STAMINA, MAP_PADDING, MAP_WIDTH, REPLAY_BAR, clearHeight, coveredCorners, fitText, hudLayout, inShares, overlaps, reservedAreas } from './hud-layout';
import { DEFAULT_GRAPHICS_PREFS, GraphicsPrefs } from '../../core/graphics-prefs';
import { loadClipSet } from './animation/clip-store';
import { prepareStance, standAtEase, standInRow } from './animation/stance-pose';
import type { StanceId } from './footballer/men';
import { createPlayerVisualIdentity } from '../../core/visual-identity';
import { celebrationVariant, FootballerDetail, poseFootballer, ProceduralFootballer } from './three-player.factory';
import { printCellsInUse, setFootballerRim } from './player-material';
import { loadFigureAssets } from './footballer/figure-assets';
import { createCoachFigure, createMatchFootballer, createRefereeFigure } from './footballer/modelled-footballer';
import { PlayerMarks, breathDue, figurePixels, fitDetail, markPlayer, newMarks } from './player-traces';
import { interpolateThreeFrame, playerInCameraSpace, RenderInterpolationScratch } from './three-render-state';
import { graphicsAdapter, wantsModelledFigures } from './graphics-capabilities';
import { BroadcastCamera, CAMERA_PRESETS, Cover, cameraPlacement } from './broadcast-camera';
import { SHOT_RANGE, cameraScene } from './camera-scene';
import { RenderCadence } from './render-cadence';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DrillMarkers } from './drill-markers';
import type { DrillMarker } from '../../core/football/drill';
import { MatchCameraPreset } from '../../models/match.model';
import { SCUFF_HEIGHT, SCUFF_WIDTH, WEAR_HEIGHT, WEAR_WIDTH, stampScuff, stampWear } from './pitch-wear';
import { PitchSurface, createPitchSurface, snowCover } from './pitch-surface';
import { puddleSpots } from '../../core/football/weather';
import { Ground, createGround } from './stadium/ground';
import { INTRO_SECONDS, introPlacement, introShot } from './intro-director';
import { CosmeticDef } from '../../core/meta/legend-path';
import { CosmeticSlot } from '../../models/meta.model';
import { KitPattern } from '../../models/visual.model';
import { BallMesh, createBallMesh, paintBall } from './ball-mesh';
import { BALL_RADIUS, netBallMotion, netBulge, netHitStrength, netSlack, netStopDepth, NET_REST_POCKET } from './net-physics';

/** The HUD speaks the typeface of the menus (the display font of the design tokens). */
export const HUD_FONT = "'Bahnschrift', 'Roboto Condensed', 'Arial Narrow', system-ui, sans-serif";
// The canvas cannot read CSS variables cheaply: these are the design tokens ink-950, text, text-dim, accent-2, warn and accent-4.
const HUD_SOLID = '#07141b', HUD_TEXT = '#f3f6ec', HUD_DIM = '#b9ccc8', HUD_GOOD = '#93d9d0', HUD_WARN = '#ffab5e', HUD_FOCUS = '#cda4ff', HUD_NEXT = '#c8fc67';
const HUD_PANEL = 'rgba(7,20,27,.8)', HUD_OUTLINE = 'rgba(7,20,27,.85)', HUD_TRACK = 'rgba(185,204,200,.28)';
const RESTART_LABELS: Record<'de' | 'en', Partial<Record<string, string>>> = {
  de: { kickoff: 'Anstoß', freeKick: 'Freistoß', corner: 'Ecke', throwIn: 'Einwurf', goalKick: 'Abstoß', penalty: 'Elfmeter' },
  en: { kickoff: 'Kick-off', freeKick: 'Free kick', corner: 'Corner', throwIn: 'Throw-in', goalKick: 'Goal kick', penalty: 'Penalty' },
};
const AURA_FLASH = new THREE.Color('#ffffff');
const BALL_PANEL = '#1c3651';
const BALL_BODY = '#fcfaf1';

/**
 * Vignette and colour grading before tone mapping, in one full-screen pass: a tint, a saturation and a contrast, chosen per
 * atmosphere and weather. One pass instead of two keeps it affordable on the balanced profile.
 */
const GradeShader = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, tint: { value: new THREE.Vector3(1, 1, 1) }, saturation: { value: 1 }, contrast: { value: 1 }, vignetteOffset: { value: 1.02 }, vignetteDarkness: { value: 0.85 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec3 tint; uniform float saturation; uniform float contrast; uniform float vignetteOffset; uniform float vignetteDarkness; varying vec2 vUv; void main() { vec4 c = texture2D(tDiffuse, vUv); vec2 v = (vUv - 0.5) * vignetteOffset; c.rgb = mix(c.rgb, vec3(1.0 - vignetteDarkness), dot(v, v)); float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)); vec3 g = mix(vec3(l), c.rgb, saturation) * tint; g = (g - 0.18) * contrast + 0.18; gl_FragColor = vec4(max(g, 0.0), c.a); }',
};

export interface Grade { tint: [number, number, number]; saturation: number; contrast: number }
/** The look of each atmosphere; bad weather drains the colour. Pure, so the tests can check the table. */
export function gradeFor(atmosphere: 'day' | 'sunset' | 'night', weather: 'clear' | 'rain' | 'storm' | 'snow'): Grade {
  const base: Grade = atmosphere === 'night' ? { tint: [0.95, 1.0, 1.07], saturation: 1.05, contrast: 1.05 }
    : atmosphere === 'sunset' ? { tint: [1.07, 0.98, 0.9], saturation: 1.1, contrast: 1.04 }
    : { tint: [1.02, 1.0, 0.97], saturation: 1.06, contrast: 1.03 };
  if (weather === 'rain') return { tint: [base.tint[0] * 0.97, base.tint[1] * 0.99, base.tint[2] * 1.03], saturation: base.saturation * 0.82, contrast: base.contrast * 0.98 };
  if (weather === 'storm') return { tint: [base.tint[0] * 0.94, base.tint[1] * 0.97, base.tint[2] * 1.05], saturation: base.saturation * 0.7, contrast: base.contrast * 1.06 };
  if (weather === 'snow') return { tint: [base.tint[0] * 0.98, base.tint[1] * 1.01, base.tint[2] * 1.05], saturation: base.saturation * 0.86, contrast: base.contrast * 0.97 };
  return base;
}
/** The four floodlight masts of the ground, in scene coordinates (x along the pitch, z across). */
const MAST_POSITIONS: readonly [number, number][] = [[-62, -44], [62, -44], [-62, 44], [62, 44]];

const SKY: Record<'day' | 'sunset' | 'night', { zenith: string; horizon: string }> = {
  day: { zenith: '#5d8fc4', horizon: '#c9dde2' },
  sunset: { zenith: '#3f5480', horizon: '#eea977' },
  night: { zenith: '#040914', horizon: '#18283f' },
};

type VisualState = MatchRenderState | MatchSnapshot;
const CONE_GOOD = new THREE.Color('#fff3b0'), CONE_POOR = new THREE.Color('#ff7a1a');
const SELECTION_OWNER = new THREE.Color('#ffe875');
const SELECTION_FREE = new THREE.Color('#81e6ed');

export type PitchQuality = 'high' | 'balanced' | 'low';
export interface PitchRenderDiagnostics {
  renderer: 'three-webgl2';
  quality: PitchQuality;
  resolutionScale: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  renderMilliseconds: number;
  /** Smoothed GPU time per frame, or null when the browser has no GPU timer. */
  gpuMilliseconds: number | null;
  contextLost: boolean;
  targetFps: number;
  /** Cells of the shirt print atlas that are taken; every footballer with a name needs one. */
  printCells: number;
}

/** GPU rendering is a consumer of the 60 Hz simulation, never a physics owner. */
export class ThreePitchRenderer {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly stadium = new THREE.Group();
  private readonly camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 300);
  private readonly sun = new THREE.DirectionalLight('#fff3d3', 3.0);
  private readonly fill = new THREE.HemisphereLight('#d1eeff', '#4a6841', 2.2);
  /** Back light from the far stand separates players from the grass. */
  private readonly rim = new THREE.DirectionalLight('#d4e6ff', 0.9);
  private composer: EffectComposer | null = null;
  /** The composer outlives quality changes (rebuilding it mid-match stalls); it only draws on the high profile. */
  private composerActive = false;
  private bloom: UnrealBloomPass | null = null;
  /** Stands, supporters, lights, flags and LED boards of the ground (not in the five-a-side cage). */
  private ground: Ground | null = null;
  /** Who scored the goal the ground is celebrating, read from the score. */
  private goalBy: 'home' | 'away' | null = null;
  private seenHome = 0;
  private seenAway = 0;
  private readonly spray: TurfSpray;
  /** The last slide and the last hard kick of each player that threw up turf. */
  private readonly sliding = new Map<string, number>();
  private readonly struck = new Map<string, number>();
  private shake = 0;
  private readonly kick = new CameraKick();
  /** Camera of the goal replay, chosen by the page from what happened (see replay-director). */
  private replayShot: ReplayShot = 'broadcast';
  private celebration: { scorerId: string; elapsed: number; staged: boolean } | null = null;
  private readonly stage = new CelebrationStage();
  /** What the players feel at a stoppage or after a chance: read from the match, only drawn. */
  private readonly moods = new MatchMoods();
  /** The walk-on before kick-off: set while the page draws the intro instead of the match. */
  private intro: { elapsed: number } | null = null;
  /** Place, posture and time at rest of every player in the line of the walk-on. */
  private readonly introRow = new Map<string, { slot: number; stance: StanceId | undefined; rest: number }>();
  private readonly introPlayers: PlayerRuntimeSnapshot[] = [];
  private pitchMaterial: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial | null = null;
  private sunHeight = 75;
  private hudView: HudViewOptions = DEFAULT_HUD_VIEW;
  private layout: HudLayout | null = null;
  /** Where the badges of team-mates at the edge are not drawn. */
  private badgeObstacles: HudRect[] = [];
  /** The covered corners in the measures of the camera. */
  private covers: Cover[] = [];
  private mapAlpha = 1;
  private tagObstacles: HudRect[] = [];
  private layoutView: HudView = { width: 0, height: 0, pixelRatio: 1, touch: false, mapAspect: 0 };
  private readonly coarsePointer = typeof matchMedia === 'function' ? matchMedia('(pointer: coarse)') : null;
  private readonly labelWidths = new Map<string, number>();
  private cardName = { id: '', room: 0, text: '' };
  private fonts = { tag: '', plate: '', mate: '', replay: '', number: '', name: '', position: '', restart: '' };
  private readonly cullFrustum = new THREE.Frustum();
  private readonly cullMatrix = new THREE.Matrix4();
  private readonly cullSphere = new THREE.Sphere(new THREE.Vector3(), 2.3);
  private readonly models = new Map<string, ProceduralFootballer>();
  /** What the match has left on each player (mud, wet cloth, sweat) and whether he is drawn as the distant figure. */
  private readonly marks = new Map<string, PlayerMarks>();
  private readonly replayMarks = { mud: 0, wet: 0, sweat: 0, seed: 0 };
  private lastLiveTraceTick = -1;
  /** Breath in the cold: a few soft puffs in front of the players' faces. */
  private readonly breath: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly breathLife = new Float32Array(40);
  private breathCursor = 0;
  private readonly matrixDummy = new THREE.Object3D();
  private readonly shadow: THREE.InstancedMesh;
  /** The ball's panels (pentagons, hexagons, stitching), so a ball design can repaint it. */
  private readonly ballMesh: BallMesh = createBallMesh(0.11);
  /** What the Legends Path wears in matches: only drawn, never read by the simulation. */
  private cosmetics: { ball?: string; cheer?: number; decor?: string; kit?: KitPattern } = {};
  /** Under floodlights every player throws four faint shadows, one away from each mast: soft ellipses instead of more shadow maps. */
  private readonly mastShadows: THREE.InstancedMesh;
  private floodlit = false;
  /** Where players have worn the pitch: real pitch coordinates, one byte per texel. */
  private readonly wear = new Uint8Array(WEAR_WIDTH * WEAR_HEIGHT);
  private readonly wearTexture = new THREE.DataTexture(this.wear, WEAR_WIDTH, WEAR_HEIGHT, THREE.RedFormat, THREE.UnsignedByteType);
  private readonly wearMirror = { value: 1 };
  /** Scrapes of slide tackles: a finer map, uploaded with the wear. */
  private readonly scuff = new Uint8Array(SCUFF_WIDTH * SCUFF_HEIGHT);
  private readonly scuffTexture = new THREE.DataTexture(this.scuff, SCUFF_WIDTH, SCUFF_HEIGHT, THREE.RedFormat, THREE.UnsignedByteType);
  private scuffDirty = false;
  private pitchSurface: PitchSurface | null = null;
  private wearClock = 0;
  private wearStamp = false;
  private wearUploaded = 0;
  private readonly selection: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  /** Rarity rings under Epic and better players, one instance per ring. */
  private readonly aura: THREE.InstancedMesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly auraColor = new THREE.Color();
  private readonly auraRarity = new Map<string, Rarity>();
  /** Players whose signature is awake this frame; their ring flares. */
  private awakeIds = new Set<string>();
  private previousAwake = new Set<string>();
  /** Expanding rings where a Legendary or Mythic signature just woke up. */
  private readonly flares: { id: string; age: number; color: string }[] = [];
  private readonly arrow: THREE.Mesh;
  /** Under the men the next two presses of the switch button take: a ring in four pieces for the first, two brackets for the second, each on a dark edge. */
  private readonly switchMarks: { mark: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; edge: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; shapes: { ring: THREE.BufferGeometry; edge: THREE.BufferGeometry }[] }[];
  /** The same two men, for the badges at the edge and the map. */
  private readonly switchIds: (string | null)[] = [null, null];
  /** Shirt number and position group per player, for the markers the HUD draws. */
  private readonly hudInfo = new Map<string, { label: string; keeper: boolean }>();
  private readonly playerNames = new Map<string, string>();
  /** Where the four corners of the picture meet the grass (scene x and z), for the view outline on the minimap. */
  private readonly viewCorners = new Float32Array(8);
  private readonly power: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly ball: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly ballShadow: THREE.Mesh;
  private readonly ballHalo: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly trail: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly trailPoints: THREE.Vector3[] = [];
  private readonly ribbonAxis = new THREE.Vector3();
  private readonly ribbonSide = new THREE.Vector3();
  private readonly ballPosition = new THREE.Vector3();
  private readonly spinAxis = new THREE.Vector3();
  private readonly spinQuat = new THREE.Quaternion();
  private readonly camPosition = new THREE.Vector3();
  private readonly camLook = new THREE.Vector3();
  private readonly heroPoint = new THREE.Vector3();
  private readonly heroShot: HeroShot = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0, fov: 36, blend: 0 };
  private readonly replayPicture: ReplayView = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0, fov: 40 };
  /** Simulation time shown so far: pose blends and the ball roll follow it, so slow motion slows them too. */
  private poseClock = 0;
  /** The referee is only drawn: no part of the simulation. */
  private referee: RefereeRig | null = null;
  /** Benches, coaches, warm-up and substitutions; only drawn as well. */
  private touchline: Touchline | null = null;
  private readonly touchShot = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0, fov: 34 };
  private lastStateTick = -1;
  private readonly hud: HTMLCanvasElement;
  private readonly hudContext: CanvasRenderingContext2D | null;
  private readonly resizeObserver: ResizeObserver | null;
  private readonly goalNets: THREE.Mesh[] = [];
  private readonly netRestPositions: Float32Array[] = [];
  private readonly confetti: THREE.Points;
  private readonly confettiOrigins = new Float32Array(160 * 3);
  private readonly confettiVelocity = new Float32Array(160 * 3);
  private readonly weather: THREE.LineSegments;
  /** Snowflakes: soft white dots that drift down and sway; only in snow, never with reduced motion. */
  private readonly snow: THREE.Points;
  /** Splashes where the rain hits the pitch: dots that flash up for a moment, each one at a new place. */
  private readonly splashes: THREE.Points;
  private quality: PitchQuality;
  private readonly mobile: boolean;
  /** Started on the high profile: only then do shadow map and post-processing exist, and they stay for the whole match. */
  private readonly startedHigh: boolean;
  /** The match started on a profile with post-processing (high or balanced): the composer then draws the whole match. */
  private readonly startedPost: boolean;
  /** Quality follows the frame time; a fixed profile chosen in the settings never changes. */
  private readonly adaptive: boolean;
  private gpuTimer: GpuTimer | null = null;
  private gradePass: ShaderPass | null = null;
  private grade: Grade = { tint: [1, 1, 1], saturation: 1, contrast: 1 };
  private readonly interpolation: RenderInterpolationScratch = { players: [], owned: [] };
  private readonly mirroredPlayer = {} as PlayerRuntimeSnapshot;
  /** Highest profile this device started with; recovery never exceeds it. */
  private ceilingQuality: PitchQuality = 'high';
  /** A phone draws the players in the two lighter levels only: on its screen the full one cannot be told from the middle one. */
  private get fullFigures(): boolean { return this.ceilingQuality !== 'low' && !this.software && !this.mobile; }
  private sparse = false;
  private stableSamples = 0;
  private downgrades = 0;
  private readonly software: boolean;
  /** The figures modelled in Blender; phones and software rendering keep the lighter ones built in code. */
  private readonly modelled: boolean;
  private readonly integratedAuto: boolean;
  private readonly cadence: RenderCadence;
  private pixelRatio: number;
  private width = 1280;
  private height = 720;
  private matchId = '';
  private kits: MatchKitSelection | null = null;
  /** Minimap dots wear the shirts (or the safe colours): fill is the shirt colour, the rim keeps dark kits readable on the dark panel. */
  private mapDots = { home: { fill: '#73e4cf', rim: '#06120b', weight: 0.6 }, away: { fill: '#fc9b9f', rim: '#06120b', weight: 0.6 } };
  private time = 0;
  private goalTime = -100;
  /** Scene side of the net that was hit: -1 or 1, indexing goalNets 0 and 1. */
  private netSide: 1 | -1 = 1;
  /** The ball that crossed the line and is held by the net: where and how fast it came in. */
  private netEntry: { side: 1 | -1; time: number; depth: number; height: number; z: number; speed: number } | null = null;
  /** The bulge in the net the ball hit: the net index, the point it stopped at and how hard it came. */
  private netHit: { index: number; strength: number; time: number; px: number; py: number; pz: number } | null = null;
  /** Eased 0 to 1: whether a ball still lies in the net (the pocket it pushes out). */
  private netRest = 0;
  private recentBallSpeed = 0;
  private readonly broadcast = new BroadcastCamera();
  private readonly placement = { x: 0, y: 0, z: 0, lookZ: 0 };
  private cameraEpoch = -1;
  private lastDirection = 1;
  private contextLost = false;
  private disposed = false;
  private lastHud = -1;
  /** Base light levels of this stadium; a storm's lightning lifts them for a moment. */
  private fillBase = 1;
  private rimBase = 1;
  private softDot: THREE.CanvasTexture | null = null;
  /** Aim preview: the dotted flight of a charged lob or cross, the spot a ball in the air comes down and its height line. */
  private readonly aimDots: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly landingRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly heightLine: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly receiverMark: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** The same mark a little wider and dark, underneath: without it the pale ring is lost on snow and inside an aura. */
  private readonly receiverEdge: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** Ring and edge in the normal width and, for high contrast, in a heavier one. */
  private readonly receiverShapes: { ring: THREE.BufferGeometry; edge: THREE.BufferGeometry }[];
  /** Who is marked at the moment, so that the badge at the edge and the map show the same man. */
  private receiver: { id: string; charging: boolean } | null = null;
  private readonly runOn: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly cone: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly coneBar: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly tagPoint = new THREE.Vector3();
  private sampleTime = 0;
  private sampleFrames = 0;
  private renderMilliseconds = 0;
  private qualityCooldown = 5;

  private readonly onContextLost = (event: Event) => {
    event.preventDefault();
    this.contextLost = true;
    this.canvas.dataset['graphicsState'] = 'context-lost';
    this.drawRecoveryMessage();
  };
  private readonly onContextRestored = () => {
    this.contextLost = false;
    this.canvas.dataset['graphicsState'] = 'ready';
    this.resize();
    this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
  };

  constructor(private readonly canvas: HTMLCanvasElement, private readonly prefs: GraphicsPrefs = DEFAULT_GRAPHICS_PREFS) {
    this.mobile = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const adapter = graphicsAdapter();
    this.software = adapter.software;
    this.adaptive = prefs.quality === 'auto';
    this.modelled = wantsModelledFigures(prefs);
    this.integratedAuto = this.adaptive && adapter.integrated;
    this.quality = prefs.quality !== 'auto' ? prefs.quality : this.mobile || this.integratedAuto ? 'balanced' : 'high';
    this.pixelRatio = this.pixelRatioFor(this.quality);
    this.cadence=new RenderCadence(prefs.frameCap > 0 ? 1 / prefs.frameCap : this.software ? 1 / 30 : 0);
    if (this.software) { this.quality = 'low'; this.pixelRatio = .35; }
    this.startedHigh = this.quality === 'high' && !this.software;
    this.startedPost = this.quality !== 'low' && !this.software;
    // With post-processing the picture is anti-aliased in the composer's own target; smoothing the canvas as well would do it twice.
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: !this.software && !this.startedPost, powerPreference: 'high-performance' });
    const timer = new GpuTimer(this.renderer.getContext() as WebGL2RenderingContext);
    this.gpuTimer = timer.available ? timer : null;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Statistics cover the whole frame, including every post-processing pass.
    this.renderer.info.autoReset = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.ceilingQuality = this.quality;
    this.renderer.shadowMap.enabled = this.quality === 'high';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color('#162c36');
    this.scene.fog = new THREE.Fog('#162c36', 115, 220);
    this.scene.add(this.stadium, this.fill, this.sun, this.sun.target, this.rim);
    this.sun.position.set(-35, 75, 25);
    this.rim.position.set(25, 22, -45);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    // A tight shadow box follows the camera: about 28 texels per metre instead of 14.
    Object.assign(this.sun.shadow.camera, { left: -36, right: 36, top: 30, bottom: -30, near: 1, far: 170 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.065;
    this.sun.shadow.camera.updateProjectionMatrix();

    const shadowMaterial = new THREE.MeshBasicMaterial({ color: '#071f1d', transparent: true, opacity: 0.30, depthWrite: false });
    this.shadow = new THREE.InstancedMesh(new THREE.CircleGeometry(0.46, 12), shadowMaterial, 32);
    this.shadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shadow.frustumCulled = false;
    this.scene.add(this.shadow);
    this.mastShadows = new THREE.InstancedMesh(new THREE.CircleGeometry(0.46, 12), new THREE.MeshBasicMaterial({ color: '#071f1d', transparent: true, opacity: 0.075, depthWrite: false }), 32 * MAST_POSITIONS.length);
    this.mastShadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mastShadows.frustumCulled = false;
    this.mastShadows.visible = false;
    this.scene.add(this.mastShadows);
    this.selection = new THREE.Mesh(new THREE.RingGeometry(0.69, 0.79, 40), new THREE.MeshBasicMaterial({ color: '#ffe875', transparent: true, opacity: 0.97, depthWrite: false, toneMapped: false }));
    this.selection.rotation.x = -Math.PI / 2;
    this.selection.renderOrder = 4;
    this.scene.add(this.selection);
    this.aura = new THREE.InstancedMesh(new THREE.RingGeometry(0.93, 1.1, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false }), 32);
    this.aura.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.aura.frustumCulled = false;
    this.aura.renderOrder = 3;
    this.aura.count = 0;
    this.scene.add(this.aura);
    // Arcs around these angles, `half` radians to each side: the pieces and the gaps tell the two marks apart, not the colour.
    const arcs = (centres: readonly number[], half: number, inner: number, outer: number) => {
      const parts = centres.map((centre) => new THREE.RingGeometry(inner, outer, 12, 1, centre - half, half * 2));
      const shape = mergeGeometries(parts)!.rotateX(-Math.PI / 2);
      for (const part of parts) part.dispose();
      return shape;
    };
    this.switchMarks = [{ centres: [0.25, 0.75, 1.25, 1.75], half: 0.52 }, { centres: [0, 1], half: 0.5 }].map(({ centres, half }) => {
      const at = centres.map((turn) => turn * Math.PI);
      const shapes = [
        { ring: arcs(at, half, 0.7, 0.79), edge: arcs(at, half + 0.07, 0.64, 0.85) },
        { ring: arcs(at, half, 0.68, 0.84), edge: arcs(at, half + 0.12, 0.59, 0.93) },
      ];
      const material = (color: THREE.ColorRepresentation) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false });
      const mark = new THREE.Mesh(shapes[0].ring, material(SELECTION_FREE)), edge = new THREE.Mesh(shapes[0].edge, material('#10160f'));
      mark.renderOrder = 4; edge.renderOrder = 3;
      mark.visible = edge.visible = false;
      this.scene.add(edge, mark);
      return { mark, edge, shapes };
    });
    const arrowGeometry = new THREE.ConeGeometry(0.20, 0.33, 3);
    this.arrow = new THREE.Mesh(arrowGeometry, new THREE.MeshBasicMaterial({ color: '#ffe875', depthTest: false, toneMapped: false }));
    this.arrow.rotation.z = Math.PI;
    this.arrow.renderOrder = 5;
    this.scene.add(this.arrow);
    this.power = new THREE.Mesh(new THREE.RingGeometry(0.89, 1.01, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
    this.power.rotation.x = -Math.PI / 2;
    this.scene.add(this.power);

    const ballGeometry = this.ballMesh.geometry;
    this.ball = new THREE.Mesh(ballGeometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.51, emissive: '#77746b', emissiveIntensity: 0.18 }));
    this.ball.castShadow = true;
    this.scene.add(this.ball);
    this.ballShadow = new THREE.Mesh(new THREE.CircleGeometry(0.30, 16), new THREE.MeshBasicMaterial({ color: '#0d251c', transparent: true, opacity: 0.50, depthWrite: false }));
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.ballShadow);
    this.ballHalo = new THREE.Mesh(new THREE.RingGeometry(0.37, 0.43, 24), new THREE.MeshBasicMaterial({ color: '#fbf7ce', transparent: true, opacity: 0.60, depthWrite: false, toneMapped: false }));
    this.ballHalo.rotation.x = -Math.PI / 2;
    this.scene.add(this.ballHalo);
    // A tapered ribbon (two vertices per sample) reads far better than a 1 px line.
    const trailGeometry = new THREE.BufferGeometry();
    trailGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(24 * 3), 3));
    const trailAlpha: number[] = [];
    for (let i = 0; i < 12; i++) { const a = 1 - i / 11; trailAlpha.push(1, 1, 1, a, 1, 1, 1, a); }
    trailGeometry.setAttribute('color', new THREE.Float32BufferAttribute(trailAlpha, 4));
    const trailIndex: number[] = [];
    for (let i = 0; i < 11; i++) trailIndex.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    trailGeometry.setIndex(trailIndex);
    this.trail = new THREE.Mesh(trailGeometry, new THREE.MeshBasicMaterial({ color: '#fff8c8', vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }));
    this.trail.frustumCulled = false;
    this.scene.add(this.trail);
    this.softDot = createSoftDot();
    this.aimDots = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(72 * 3), 3)),
      new THREE.PointsMaterial({ color: '#fff3b0', size: 0.5, map: this.softDot, alphaTest: 0.02, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, toneMapped: false }));
    this.aimDots.frustumCulled = false; this.aimDots.visible = false; this.aimDots.renderOrder = 6;
    this.scene.add(this.aimDots);
    this.landingRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 32), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
    this.landingRing.rotation.x = -Math.PI / 2; this.landingRing.visible = false; this.landingRing.renderOrder = 4;
    this.scene.add(this.landingRing);
    this.heightLine = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3)),
      new THREE.LineBasicMaterial({ color: '#fbf7ce', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }));
    this.heightLine.frustumCulled = false; this.heightLine.visible = false;
    this.scene.add(this.heightLine);
    // A thin ring with four ticks at the feet of the receiver, unlike the plain ring of the player under control and the open one of the switch.
    const flat = (color: string, extra: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, ...extra });
    // The ticks stand outside the aura of a star, which is drawn from 0.93 to 1.1 m.
    const mark = (inner: number, outer: number, from: number, to: number, half: number) => {
      const parts = [new THREE.RingGeometry(inner, outer, 36, 1), ...[0, 1, 2, 3].map((quarter) => new THREE.RingGeometry(from, to, 1, 1, quarter * Math.PI / 2 - half, half * 2))];
      const shape = mergeGeometries(parts)!.rotateX(-Math.PI / 2);
      for (const part of parts) part.dispose();
      return shape;
    };
    this.receiverShapes = [
      { ring: mark(0.78, 0.86, 1.14, 1.46, 0.075), edge: mark(0.72, 0.92, 1.08, 1.52, 0.125) },
      { ring: mark(0.74, 0.88, 1.14, 1.56, 0.115), edge: mark(0.65, 0.97, 1.05, 1.65, 0.185) },
    ];
    this.receiverMark = new THREE.Mesh(this.receiverShapes[0].ring, flat('#fff3b0'));
    this.receiverEdge = new THREE.Mesh(this.receiverShapes[0].edge, flat('#10160f'));
    this.runOn = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.16).translate(0.5, 0, 0).rotateX(-Math.PI / 2), flat('#ff9f2e', { opacity: 0.7 }));
    const wedge = new THREE.BufferGeometry();
    wedge.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
    wedge.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 0.42, 1, 1, 1, 0.42, 1, 1, 1, 0.14, 1, 1, 1, 0.14], 4));
    wedge.setIndex([0, 1, 2, 1, 3, 2]);
    this.cone = new THREE.Mesh(wedge, flat('#fff3b0', { vertexColors: true }));
    this.coneBar = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 1).rotateX(-Math.PI / 2), flat('#fff3b0', { opacity: 0.85 }));
    for (const mark of [this.receiverEdge, this.receiverMark, this.runOn, this.cone, this.coneBar]) {
      mark.visible = false; mark.frustumCulled = false; mark.renderOrder = 4;
      this.scene.add(mark);
    }
    this.receiverMark.renderOrder = 5;
    this.spray = new TurfSpray(this.scene);
    const breathGeometry = new THREE.BufferGeometry();
    breathGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(40 * 3).fill(-100), 3));
    breathGeometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(40 * 4), 4));
    this.breath = new THREE.Points(breathGeometry, new THREE.PointsMaterial({ size: 0.34, map: this.softDot, vertexColors: true, transparent: true, depthWrite: false, alphaTest: 0.01 }));
    this.breath.frustumCulled = false;
    this.breath.visible = false;
    this.scene.add(this.breath);
    this.configureComposer();

    const confettiGeometry = new THREE.BufferGeometry();
    confettiGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(this.confettiOrigins.length), 3));
    const confettiColors: number[] = [];
    for (let i = 0; i < 160; i++) {
      const c = new THREE.Color(['#ffda65', '#50dec8', '#ffffff', '#ee7895'][i % 4]);
      confettiColors.push(c.r, c.g, c.b);
    }
    confettiGeometry.setAttribute('color', new THREE.Float32BufferAttribute(confettiColors, 3));
    this.confetti = new THREE.Points(confettiGeometry, new THREE.PointsMaterial({ size: 0.24, map: this.softDot, alphaTest: 0.02, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, toneMapped: false }));
    this.confetti.frustumCulled = false;
    this.confetti.visible = false;
    this.scene.add(this.confetti);
    const rain = new Float32Array(220 * 6);
    for (let i = 0; i < 220; i++) {
      const x = (hash32(`rain-x-${i}`) % 1250) / 10 - 62.5;
      const z = (hash32(`rain-z-${i}`) % 800) / 10 - 40;
      const y = (i % 19) * 0.6;
      rain.set([x, y, z, x - 0.13, y + 0.65, z + 0.12], i * 6);
    }
    this.weather = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rain, 3)), new THREE.LineBasicMaterial({ color: '#d1efff', transparent: true, opacity: 0.20, depthWrite: false }));
    this.weather.frustumCulled = false;
    this.scene.add(this.weather);
    const flakes = new Float32Array(420 * 3);
    for (let i = 0; i < 420; i++) flakes.set([(hash32(`snow-x-${i}`) % 1250) / 10 - 62.5, (hash32(`snow-y-${i}`) % 140) / 10, (hash32(`snow-z-${i}`) % 800) / 10 - 40], i * 3);
    this.snow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(flakes, 3)), new THREE.PointsMaterial({ size: 0.2, map: this.softDot, color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false, alphaTest: 0.02, toneMapped: false }));
    this.snow.frustumCulled = false;
    this.snow.visible = false;
    this.scene.add(this.snow);
    this.splashes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(120 * 3).fill(-9), 3)), new THREE.PointsMaterial({ size: 0.26, map: this.softDot, color: '#e8f6ff', transparent: true, opacity: 0.5, depthWrite: false, alphaTest: 0.02, toneMapped: false }));
    this.splashes.frustumCulled = false;
    this.splashes.visible = false;
    this.scene.add(this.splashes);

    canvas.style.imageRendering = 'auto';
    canvas.dataset['renderer'] = 'three-webgl2';
    canvas.dataset['graphicsState'] = 'ready';
    this.hud = document.createElement('canvas');
    this.hud.className = 'three-match-hud';
    this.hud.setAttribute('aria-hidden', 'true');
    this.hud.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;image-rendering:auto;';
    this.hud.width = 1280;
    this.hud.height = 720;
    this.hudContext = this.hud.getContext('2d');
    canvas.parentElement?.appendChild(this.hud);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    this.resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.resize());
    this.resizeObserver?.observe(canvas);
    this.resize();
  }

  /** Call before releasing the kickoff screen, including after a new fixture loads. */
  /** `intro`: the warm-up frames already show the walk-on, so the match view never flashes up before it. */
  async prepare(match: ArcadeMatch, intro = false): Promise<void> {
    if (this.disposed) return;
    // The baked animation clips are optional: without them the procedural poses carry on.
    const levels: FootballerDetail[] = ['far', 'medium'];
    if (this.fullFigures) levels.push('near');
    await Promise.all([loadClipSet(), this.modelled ? loadFigureAssets(levels) : null]);
    if (this.disposed) return;
    this.ensureMatch(match);
    for (const side of ['home', 'away'] as const) {
      for (const player of match.benchFor(side)) this.ensurePlayerModel(match, player, side);
    }
    this.updateCamera(match, match.renderState(), 1, false);
    for (const model of this.models.values()) model.mesh.visible = true;
    await this.renderer.compileAsync(this.scene, this.camera);
    if (this.disposed) return;
    // Upload every rig and stadium mesh before play, including ones outside the opening view.
    const warmTarget=new THREE.WebGLRenderTarget(8,8);
    const warmCamera=new THREE.OrthographicCamera(-90,90,75,-75,.1,250);
    warmCamera.position.set(0,130,0);warmCamera.lookAt(0,0,0);
    const culling=new Map<THREE.Object3D,boolean>();
    this.scene.traverse(object=>{culling.set(object,object.frustumCulled);object.frustumCulled=false;});
    const shadows = this.renderer.shadowMap;
    const { autoUpdate, needsUpdate } = shadows;
    shadows.autoUpdate = false;
    // PCF shaders need a populated depth comparison texture on their first draw.
    // Build it once before reusing it across the remaining warm-up passes.
    shadows.needsUpdate = shadows.enabled && this.sun.shadow.map === null;
    try {
      for (const level of levels) {
        let slice = performance.now();
        for (const model of this.models.values()) {
          model.mesh.visible = true;
          model.setDetail(level);
          // A figure takes tens of milliseconds: the kickoff screen keeps moving between two of them.
          if (performance.now() - slice > 24) {
            await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
            if (this.disposed) return;
            slice = performance.now();
          }
        }
        this.renderer.setRenderTarget(warmTarget);
        this.renderer.render(this.scene, warmCamera);
        this.renderer.setRenderTarget(null);
      }
    } finally {
      this.renderer.setRenderTarget(null);
      shadows.autoUpdate = autoUpdate;
      shadows.needsUpdate = needsUpdate;
      warmTarget.dispose();
      culling.forEach((value, object) => object.frustumCulled = value);
      for (const model of this.models.values()) model.setDetail('medium');
    }
    // Upload geometry, bone textures and shadow targets before the match clock starts.
    const state = match.renderState();
    const warm = () => intro ? this.renderIntro(match, 0, 1 / 60) : this.render(match, { previous: state, current: state, alpha: 1, deltaSeconds: 1 / 60 });
    warm();
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    if (this.disposed) return;
    if (intro) for (const [id, { stance }] of this.introRow) {
      const model = this.models.get(id);
      if (model) prepareStance(model, 4, stance);
    }
    warm();
    // A software driver can still be compiling/rasterizing after render() returns.
    // Finish that one-time work behind the loading screen, never inside live play.
    if(this.software) this.renderer.getContext().finish();
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  }

  /** A hit the player should feel: the camera jolts by its strength, and the woodwork shakes the net hanging from it. */
  impact(impact: Impact | BodyImpact): void {
    this.shake = Math.max(this.shake, impactShake(impact));
    if ('landing' in impact) {
      const mirror = this.lastDirection;
      if (this.quality !== 'low') this.spray.burst(burstOf(impact, (impact.x - FIELD_LENGTH / 2) * mirror, impact.y - FIELD_WIDTH / 2, mirror));
      if (!impact.landing) this.kick.hit(impact, impact.dirX * mirror, impact.dirY);
      return;
    }
    if (impact.kind !== 'post' || this.netEntry) return;
    const { x, y, z } = this.ball.position, side = x > 0 ? 1 : -1;
    if (Math.abs(x) < FIELD_LENGTH / 2 - 4) return;
    this.netHit = { index: side > 0 ? 1 : 0, strength: 0.08 + impact.strength * 0.22, time: this.time, px: side * (FIELD_LENGTH / 2 + 0.5), py: Math.min(GOAL_HEIGHT - 0.2, Math.max(0.4, y)), pz: z };
  }

  /** `end` is the goal the ball went into, 1 or -1 in the axes of the picture. */
  triggerGoal(end: 1 | -1 | 0 = 0): void {
    this.goalTime = this.time;
    const side = end || (this.ball.position.x >= 0 ? 1 : -1);
    this.netSide = side;
    for (let i = 0; i < 160; i++) {
      this.confettiOrigins.set([side * (FIELD_LENGTH / 2 + .5), 0.2 + i % 4, (i % 2 ? -1 : 1) * (5 + i % 7)], i * 3);
      this.confettiVelocity.set([((hash32(`gx${i}`) % 100) / 100 - 0.5) * 7, 4 + (hash32(`gy${i}`) % 80) / 10, ((hash32(`gz${i}`) % 100) / 100 - 0.5) * 8], i * 3);
    }
  }

  setReplayShot(shot: ReplayShot): void { this.replayShot = shot; }

  /**
   * After the last step: shows a substitution just made at the touchline, if play is stopped. While this is true the page holds the
   * match and only draws; `skipSubstitution` ends it at once.
   */
  startSubstitution(): boolean { return !!this.touchline && this.quality !== 'low' && this.touchline.startShow(this.quality === 'balanced'); }
  get showsSubstitution(): boolean { return !!this.touchline?.showing; }
  skipSubstitution(): void { this.touchline?.endShow(); }

  /** The scorer is shown celebrating in a close shot before the replay. */
  renderCelebration(match: ArcadeMatch, snapshot: MatchSnapshot, scorerId: string, elapsed: number, deltaSeconds: number): void {
    this.ensureMatch(match);
    const goal = match.replaySnapshots().at(-1), scorer = this.models.get(scorerId);
    // The page hands over its own copy of the goal's frame; here it gets everybody's way and what he does.
    const staged = goal && scorer && goal.players !== snapshot.players && goal.players.length === snapshot.players.length;
    if (staged) this.stage.stage(goal, snapshot, scorerId, elapsed, celebrationVariant(scorer));
    this.celebration = { scorerId, elapsed, staged: !!staged };
    try { this.render(match, { previous: snapshot as never, current: snapshot as never, alpha: 1, deltaSeconds }, snapshot); }
    finally { this.celebration = null; }
  }

  /**
   * The walk-on: both teams jog out of the tunnel and line up while the camera comes down to them and rides along the row;
   * every player's number and name floats above him. Only drawn: the match itself has not started and is not touched.
   */
  renderIntro(match: ArcadeMatch, elapsed: number, deltaSeconds: number): void {
    const base = match.renderState();
    const mirror = base.attackDirection, reduced = match.config.camera.reducedMotion;
    const at = reduced ? INTRO_SECONDS : elapsed;
    this.lineUpForIntro(base.players);
    base.players.forEach((player, index) => {
      const place = this.introRow.get(player.id)!, spot = introPlacement(place.slot, player.side === 'home', at);
      place.rest = spot.rest;
      const shown = Object.assign(this.introPlayers[index] ??= {} as PlayerRuntimeSnapshot, player);
      shown.x = spot.x * mirror + FIELD_LENGTH / 2; shown.y = spot.z + FIELD_WIDTH / 2;
      shown.vx = spot.vx * mirror; shown.vy = spot.vz;
      shown.facingX = spot.facingX * mirror; shown.facingY = spot.facingZ;
      shown.action = spot.arrived ? 'idle' : 'jog';
      shown.animationDistance = spot.distance;
      shown.contact = undefined; shown.actionTarget = undefined;
    });
    this.introPlayers.length = base.players.length;
    const state = { ...base, tick: Math.round(elapsed * 60), players: this.introPlayers } as unknown as MatchSnapshot;
    this.intro = { elapsed };
    try { this.render(match, { previous: state as never, current: state as never, alpha: 1, deltaSeconds }, state); }
    finally { this.intro = null; }
  }

  private lineUpForIntro(players: readonly PlayerRuntimeSnapshot[]): void {
    if (players.length === this.introRow.size && players.every((player) => this.introRow.has(player.id))) return;
    this.introRow.clear();
    for (const side of ['home', 'away'] as const) {
      const team = players.filter((player) => player.side === side);
      standInRow(team.map((player) => this.models.get(player.id))).forEach((place, i) => this.introRow.set(team[i].id, { ...place, rest: 0 }));
    }
  }

  render(match: ArcadeMatch, frame?: MatchRenderFrame, replay?: MatchSnapshot): void {
    if (this.disposed || this.contextLost) return;
    const started = performance.now();
    const dt = this.cadence.consume(Math.min(0.05, Math.max(0.001, frame?.deltaSeconds ?? 1 / 60)));
    if (!dt) return;
    const state = replay ?? (frame ? interpolateThreeFrame(frame, this.interpolation) : match.renderState());
    this.time += dt;
    const tickDelta = this.lastStateTick < 0 ? 0 : state.tick - this.lastStateTick;
    this.lastStateTick = state.tick;
    // Pauses and jumps (replay start, restores) advance nothing; live play and slow motion advance by the ticks shown.
    const simDt = tickDelta > 0 && tickDelta <= 12 ? tickDelta * MATCH_TICK : 0;
    this.poseClock += simDt;
    this.ensureMatch(match);
    const liveTicks = !replay && this.lastLiveTraceTick >= 0 ? state.tick - this.lastLiveTraceTick : 0;
    if (!replay) this.lastLiveTraceTick = state.tick;
    const traceDt = liveTicks > 0 && liveTicks <= 12 ? liveTicks * MATCH_TICK : 0;
    if (!replay && this.quality !== 'low') this.touchline?.observe();
    this.updateCamera(match, state, dt, !!replay);
    this.camera.updateMatrixWorld();
    this.cullFrustum.setFromProjectionMatrix(this.cullMatrix.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse));
    const mirror = state.attackDirection;
    const lookAt = { x: mirror > 0 ? state.ball.x : -state.ball.x, y: state.ball.y, z: state.ball.z };
    if (!replay) this.moods.observe(match, state);
    const touchline = this.quality === 'low' ? null : this.touchline;
    let index = 0, place = -1;
    let mastIndex = 0;
    const cold = match.config.weather === 'snow' && this.quality !== 'low' && !match.config.camera.reducedMotion;
    // The wear map is stamped every sixth frame of the live match (not in replays) and uploaded twice a second.
    this.wearMirror.value = mirror;
    this.wearStamp = !replay && ++this.wearClock % 6 === 0;
    let auraIndex = 0;
    const auraMode = this.quality === 'low' || this.software ? 'off' : match.config.auras ?? 'on';
    // Last frame's set becomes the previous one; swapping avoids a new Set per frame.
    const lastAwake = this.awakeIds;
    this.awakeIds = this.previousAwake;
    this.previousAwake = lastAwake;
    this.awakeIds.clear();
    if (auraMode !== 'off') for (const actor of match.actors) if (actor.sig) for (const runtime of actor.sig) if (runtime.awake) { this.awakeIds.add(actor.player.id); break; }
    for (const id of this.awakeIds) {
      const rarity = this.auraRarity.get(id);
      if (!this.previousAwake.has(id) && (rarity === 'legendary' || rarity === 'mythic') && this.flares.length < 8) this.flares.push({ id, age: 0, color: RARITY_DEFS[rarity].aura });
    }
    this.aura.material.opacity = auraMode === 'subtle' ? 0.38 : 0.75;
    for (const model of this.models.values()) model.mesh.visible = false;
    for (const player of state.players) {
      place++;
      const model = this.models.get(player.id);
      if (!model) continue;
      model.mesh.visible = player.active;
      if (!player.active) continue;
      model.mesh.position.set((player.x - FIELD_LENGTH / 2) * mirror, 0, player.y - FIELD_WIDTH / 2);
      if (touchline?.showing && (touchline.claims(player.id) || touchline.blocks(model.mesh.position.x, model.mesh.position.z))) { model.mesh.visible = false; continue; }
      const marks = this.marks.get(player.id) ?? newMarks(this.marks, player.id, model.recipe.seed);
      if (!replay && !this.software) {
        if (traceDt > 0) markPlayer(marks, player.action, state.tick - player.actionStartedTick,
          player.fitness, match.config.weather, traceDt, player.actionStartedTick);
        marks.history.record(state.tick, marks);
      }
      this.cullSphere.center.copy(model.mesh.position).setY(1);
      if (!this.cullFrustum.intersectsSphere(this.cullSphere)) { model.mesh.visible = false; continue; }
      model.mesh.rotation.y = Math.atan2(player.facingX * mirror, player.facingY);
      // The small picture of the software path is enlarged afterwards: its figures keep the numbers they have at full size.
      const pixels = figurePixels(model.recipe.height, this.camera.position.distanceTo(this.cullSphere.center), this.camera.fov, this.height, this.software ? 1 : this.pixelRatio);
      fitDetail(model, this.sparse ? pixels * SPARSE_SHARE : pixels, this.quality !== 'low' && this.fullFigures, this.time);
      if (!this.software) {
        this.replayMarks.seed = marks.seed;
        model.setTraces(replay ? marks.history.sample(state.tick, this.replayMarks) : marks);
      }
      if (!replay && traceDt > 0) {
        if (cold && breathDue(marks, traceDt, Math.hypot(player.vx, player.vy))) this.spawnBreath(model.mesh.position.x + player.facingX * mirror * 0.22, model.headForm?.mouthHeight ?? model.recipe.height - 0.14, model.mesh.position.z + player.facingY * 0.22);
      }
      // A slide on knees or belly after a goal leaves its track in the grass.
      if (player.action === 'celebrate' && (!replay || this.celebration) && simDt > 0 && slidesOnTurf(celebrationVariant(model), state.tick - player.actionStartedTick) && Math.hypot(player.vx, player.vy) > 0.6) { stampScuff(this.scuff, player.x, player.y, FIELD_LENGTH, FIELD_WIDTH, 7); this.scuffDirty = true; }
      const mood = this.intro ? undefined : this.celebration?.staged ? this.stage.moodAt(place) : (replay ? undefined : touchline?.moodOf(player.id, state.tick)) ?? this.moods.of(player.id, state.tick, mirror);
      // Injuries are known to the match, not to the render state; the limp is a render-only flag that never feeds back.
      poseFootballer(model, playerInCameraSpace(player,mirror,this.mirroredPlayer), state.tick, this.poseClock, match.config.camera.reducedMotion,player.id===state.controlledPlayerId&&!replay?match.actionPower:0, lookAt, match.isInjured(player.id) ? 1 : 0, mood);
      if (this.intro) standAtEase(model, THREE.MathUtils.smoothstep(this.introRow.get(player.id)?.rest ?? 0, 0.15, 0.8), 4, match.config.camera.reducedMotion ? 0 : this.time);
      if (this.quality !== 'low') this.throwTurf(player, state, model.mesh.position, mirror);
      // Footsteps wear the turf: ten stamps a second are plenty; the camera mirror is undone so wear stays where it happened.
      if (!replay && player.action === 'slide' && state.tick - player.actionStartedTick < 34 && Math.hypot(player.vx, player.vy) > 1.5) { stampScuff(this.scuff, player.x, player.y, FIELD_LENGTH, FIELD_WIDTH, 44); this.scuffDirty = true; }
      if (this.wearStamp) stampWear(this.wear, player.x, player.y, FIELD_LENGTH, FIELD_WIDTH, Math.hypot(player.vx, player.vy) > 3 ? 3 : 1);
      this.matrixDummy.position.copy(model.mesh.position).setY(0.014);
      this.matrixDummy.rotation.set(-Math.PI / 2, 0, 0);
      this.matrixDummy.scale.set(1.0, 0.66, 1);
      this.matrixDummy.updateMatrix();
      this.shadow.setMatrixAt(index++, this.matrixDummy.matrix);
      if (this.floodlit && this.quality !== 'low') {
        // One long faint shadow per mast, pointing away from it.
        const px = model.mesh.position.x, pz = model.mesh.position.z;
        this.matrixDummy.rotation.order = 'YXZ';
        for (const [mx, mz] of MAST_POSITIONS) {
          const dx = px - mx, dz = pz - mz, length = Math.hypot(dx, dz) || 1;
          this.matrixDummy.position.set(px + dx / length * 0.55, 0.013, pz + dz / length * 0.55);
          this.matrixDummy.rotation.set(-Math.PI / 2, -Math.atan2(dz, dx), 0);
          this.matrixDummy.scale.set(1.45, 0.46, 1);
          this.matrixDummy.updateMatrix();
          this.mastShadows.setMatrixAt(mastIndex++, this.matrixDummy.matrix);
        }
        this.matrixDummy.rotation.order = 'XYZ';
      }
      const rarity = auraMode === 'off' ? undefined : this.auraRarity.get(player.id);
      const awake = auraMode !== 'off' && this.awakeIds.has(player.id);
      if ((rarity || awake) && auraIndex < 32) {
        const still = match.config.camera.reducedMotion;
        const pulse = still ? 1 : 1 + (awake ? 0.14 : 0.07) * Math.sin(this.time * (awake ? 7 : 3) + auraIndex);
        const size = (rarity === 'mythic' ? 1.28 : rarity === 'legendary' ? 1.14 : 1) * pulse * (awake ? 1.35 : 1);
        this.matrixDummy.position.copy(model.mesh.position).setY(0.02);
        this.matrixDummy.rotation.set(-Math.PI / 2, 0, 0);
        this.matrixDummy.scale.set(size, size, 1);
        this.matrixDummy.updateMatrix();
        this.aura.setMatrixAt(auraIndex, this.matrixDummy.matrix);
        if (rarity === 'mythic') this.auraColor.setHSL(still ? 0.52 : (this.time * 0.2) % 1, 0.9, 0.62);
        else this.auraColor.set(rarity ? RARITY_DEFS[rarity].aura : '#ffffff');
        if (awake) this.auraColor.lerp(AURA_FLASH, 0.5);
        this.aura.setColorAt(auraIndex++, this.auraColor);
      }
      if (player.id === state.controlledPlayerId) {
        this.selection.position.copy(model.mesh.position).setY(0.028);
        this.selection.material.color.copy(match.ball.ownerId === player.id ? SELECTION_OWNER : SELECTION_FREE);
        // Above his name, which is as tall on the screen from any distance and would hide it otherwise.
        const name = 11 + 19 * Math.max(0.8, this.hudView.scale);
        this.arrow.position.copy(model.mesh.position).setY(model.recipe.height + 0.5 + name * this.broadcast.pose.height / (this.height * 0.87));
        this.power.position.copy(model.mesh.position).setY(0.03);
        this.power.visible = match.actionPower > 0.025 && !replay;
        const power = Math.min(1, match.actionPower);
        this.power.scale.setScalar(0.85 + power * 0.30);
        this.power.material.color.setHSL((1 - power) * 0.29, 0.90, 0.65);
        this.power.material.opacity = 0.4 + power * 0.55;
      }
    }
    for (let flare = this.flares.length - 1; flare >= 0; flare--) {
      const entry = this.flares[flare];
      entry.age += dt;
      const model = this.models.get(entry.id);
      if (entry.age > 0.8 || !model || auraIndex >= 32) { if (entry.age > 0.8 || !model) this.flares.splice(flare, 1); continue; }
      const size = 1.4 + entry.age * 5.5;
      this.matrixDummy.position.copy(model.mesh.position).setY(0.024);
      this.matrixDummy.rotation.set(-Math.PI / 2, 0, 0);
      this.matrixDummy.scale.set(size, size, 1);
      this.matrixDummy.updateMatrix();
      this.aura.setMatrixAt(auraIndex, this.matrixDummy.matrix);
      this.auraColor.set(entry.color).multiplyScalar(Math.max(0, 1 - entry.age / 0.8));
      this.aura.setColorAt(auraIndex++, this.auraColor);
    }
    this.shadow.count = index;
    if (this.wearStamp && this.time - this.wearUploaded > 0.5) { this.wearTexture.needsUpdate = true; this.wearUploaded = this.time; }
    // A fresh scrape shows at once: it is the mark of the tackle the player just made.
    if (this.scuffDirty && (this.celebration || this.wearClock % 3 === 0)) { this.scuffTexture.needsUpdate = true; this.scuffDirty = false; }
    this.mastShadows.count = mastIndex;
    this.mastShadows.visible = this.floodlit && this.quality !== 'low' && mastIndex > 0;
    this.mastShadows.instanceMatrix.needsUpdate = true;
    this.aura.count = auraIndex;
    this.aura.instanceMatrix.needsUpdate = true;
    if (this.aura.instanceColor) this.aura.instanceColor.needsUpdate = true;
    this.shadow.instanceMatrix.needsUpdate = true;
    this.drillMarkers?.follow((id) => this.models.get(id)?.mesh.position);
    // Whoever is steered now has nothing to do with the goal in a replay.
    this.selection.visible = !this.intro && !replay && !touchline?.showing && !!this.models.get(state.controlledPlayerId)?.mesh.visible;
    this.arrow.visible = this.selection.visible;
    this.updateSwitchMarks(match, !!replay || !!this.celebration || !!this.intro || !!touchline?.showing);
    this.updateBall(state, dt, simDt, !!replay);
    this.updateAim(match, state, !!replay || !!this.celebration || !!touchline?.showing);
    if (this.referee) {
      this.referee.model.mesh.visible = this.quality !== 'low';
      if (this.quality !== 'low') this.referee.update((state.ball.x - FIELD_LENGTH / 2) * mirror, state.ball.y - FIELD_WIDTH / 2, simDt, this.poseClock, state.tick, match.config.camera.reducedMotion);
      if (touchline?.showing && touchline.blocks(this.referee.model.mesh.position.x, this.referee.model.mesh.position.z)) this.referee.model.mesh.visible = false;
    }
    touchline?.update({
      match, players: state.players, seconds: touchline.showing ? dt : simDt, ballX: (state.ball.x - FIELD_LENGTH / 2) * mirror, ballZ: state.ball.y - FIELD_WIDTH / 2,
      goalBy: this.goalBy, goalAge: this.time - this.goalTime, replay: !!replay && !this.celebration && !this.intro, reduced: match.config.camera.reducedMotion, few: this.quality === 'balanced' || !this.fullFigures,
      camera: this.camera, frustum: this.cullFrustum, height: this.height, pixelRatio: this.pixelRatio, now: this.time,
    });
    this.updateAtmosphere(match, dt);
    this.spray.setWeather(match.config.weather);
    this.spray.calm = match.config.camera.reducedMotion;
    this.spray.update(dt, this.camera.quaternion);
    this.updateBreath(dt);
    if (this.bloom) this.bloom.strength = 0.25 + Math.max(0, 1 - (this.time - this.goalTime) / 1.5) * 0.45;
    this.renderer.info.reset();
    this.gpuTimer?.begin();
    if (this.composer && this.composerActive) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
    this.gpuTimer?.end();
    this.gpuTimer?.poll();
    // The minimap follows every frame; only software rendering keeps the old 11 Hz.
    if (this.time - this.lastHud > (this.software ? 0.09 : 0)) {
      this.drawHud(match, state, !!replay);
      this.lastHud = this.time;
    }
    this.renderMilliseconds = performance.now() - started;
    this.adaptQuality(dt);
  }

  diagnostics(): PitchRenderDiagnostics {
    return { renderer: 'three-webgl2', quality: this.quality, resolutionScale: this.pixelRatio,
      drawCalls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries, textures: this.renderer.info.memory.textures,
      renderMilliseconds: this.renderMilliseconds, gpuMilliseconds: this.gpuTimer?.ms ?? null, contextLost: this.contextLost, targetFps: this.prefs.frameCap || (this.software ? 30 : 60), printCells: printCellsInUse() };
  }

  setQuality(quality: PitchQuality): void {
    this.quality = quality;
    this.pixelRatio = this.pixelRatioFor(quality);
    if (this.startedHigh) {
      // Switching the shadow map off recompiles every material (a stall of about a third of a second). It stays compiled in;
      // below the high profile it simply stops updating and fades to nothing.
      this.renderer.shadowMap.autoUpdate = quality === 'high';
      if (quality === 'high') this.renderer.shadowMap.needsUpdate = true;
      this.sun.shadow.intensity = quality === 'high' ? 1 : 0;
    }
    this.configureComposer();
    this.resize();
    this.canvas.dataset['quality'] = quality;
    this.pitchSurface?.setDetail(quality === 'low' ? 0 : 1);
    this.ground?.setQuality(quality);
    this.touchline?.setVisible(quality !== 'low');
  }

  /** Render resolution for a profile: the device's pixel ratio capped per profile, times the render scale chosen in the settings. */
  private pixelRatioFor(quality: PitchQuality): number {
    if (this.software) return 0.35;
    const cap = quality === 'high' ? 1.75 : quality === 'balanced' ? (this.mobile ? 1.35 : 1.25) : 0.85;
    // Allow room for post-processing on integrated GPUs. Crossing the GPU budget repeatedly
    // also reallocates render targets when adaptive quality steps down.
    const adapterCap = this.integratedAuto ? quality === 'low' ? .65 : .75 : cap;
    return Math.min(window.devicePixelRatio || 1, cap, adapterCap) * this.prefs.renderScale;
  }

  /**
   * Tone mapping, bloom, vignette and grade as a post-process. A match that starts on the high or the balanced profile uses the
   * composer throughout: changing the profile only switches passes on and off, so the materials keep their programs. Balanced
   * gets the look (grade and vignette in one pass) without the bloom.
   */
  private configureComposer(): void {
    const wanted = this.startedPost;
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = this.quality === 'high' ? 0.14 : 0.30;
    // On the shadow-map profile the ball already casts a real shadow; its blob only keeps it readable.
    (this.ballShadow.material as THREE.MeshBasicMaterial).opacity = this.quality === 'high' ? 0.18 : 0.50;
    this.composerActive = wanted;
    if (!wanted) return;
    if (this.composer) { this.setPostPasses(); return; }
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.startedHigh ? 4 : 2 });
    const composer = new EffectComposer(this.renderer, target);
    composer.addPass(new RenderPass(this.scene, this.camera));
    // Only genuinely bright sources (lamps, goal flash) bloom; lit kits and markings stay crisp.
    this.bloom = new UnrealBloomPass(new THREE.Vector2(640, 360), 0.25, 0.4, 2.2);
    composer.addPass(this.bloom);
    // Vignette and grade come last before tone mapping, so they work on the full range of the picture.
    this.gradePass = new ShaderPass(GradeShader);
    composer.addPass(this.gradePass);
    this.pushGrade();
    composer.addPass(new OutputPass());
    this.composer = composer;
    this.setPostPasses();
  }

  private setPostPasses(): void {
    if (this.bloom) this.bloom.enabled = this.quality === 'high';
    if (this.gradePass) this.gradePass.enabled = this.quality !== 'low';
  }

  /** Sets the colour grade of the ground: its atmosphere and the weather of the match. */
  private applyGrade(atmosphere: 'day' | 'sunset' | 'night', weather: 'clear' | 'rain' | 'storm' | 'snow'): void {
    this.grade = gradeFor(atmosphere, weather);
    this.pushGrade();
  }

  private pushGrade(): void {
    if (!this.gradePass) return;
    (this.gradePass.uniforms['tint'].value as THREE.Vector3).set(...this.grade.tint);
    this.gradePass.uniforms['saturation'].value = this.grade.saturation;
    this.gradePass.uniforms['contrast'].value = this.grade.contrast;
  }

  /** The colour of the worn ground decor: the club's shirt for 'club', a fixed colour otherwise, nothing without one. */
  private decorColor(match: ArcadeMatch): string | null {
    const decor = this.cosmetics.decor;
    return !decor ? null : decor === 'club' ? match.home.visuals.kits.home.shirt : decor;
  }

  /** The worn rewards of the Legends Path. Call before `prepare`; the ball is repainted at once. */
  setCosmetics(worn: Partial<Record<CosmeticSlot, CosmeticDef>>): void {
    this.cosmetics = {
      ball: worn.ball?.value,
      cheer: worn.cheer ? Number(worn.cheer.value) : undefined,
      decor: worn.decor?.value,
      kit: worn.kit?.value as KitPattern | undefined,
    };
    const [panel, body] = (this.cosmetics.ball ?? `${BALL_PANEL}|${BALL_BODY}`).split('|');
    paintBall(this.ballMesh, panel, body);
  }

  destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.gpuTimer?.dispose();
    this.composer?.dispose();
    this.composer = null;
    this.resizeObserver?.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.hud.remove();
    for (const model of this.models.values()) model.destroy();
    this.models.clear();
    this.referee?.destroy();
    this.referee = null;
    this.touchline?.destroy();
    this.touchline = null;
    this.softDot?.dispose();
    this.spray.dispose();
    this.scene.environment?.dispose();
    disposeTree(this.scene);
    for (const { ring, edge } of [...this.receiverShapes, ...this.switchMarks.flatMap((entry) => entry.shapes)]) { ring.dispose(); edge.dispose(); }
    this.sun.shadow.dispose();
    this.renderer.renderLists.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.trailPoints.length = 0;
  }

  private resize(): void {
    if (this.disposed) return;
    const bounds = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, bounds.width || this.canvas.clientWidth || 1280);
    this.height = Math.max(1, bounds.height || this.width * 9 / 16);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    if (this.composer) {
      // An idle composer keeps its shaders but shrinks its MSAA target to a single pixel.
      const w = this.composerActive ? this.width : 1, h = this.composerActive ? this.height : 1;
      this.composer.setPixelRatio(this.composerActive ? this.pixelRatio : 1);
      this.composer.setSize(w, h);
      this.bloom?.resolution.set(w / 2, h / 2);
    }
    // The HUD canvas follows the device pixel ratio (capped at 2), so text and minimap stay sharp on HiDPI screens.
    const hudRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.hud.width = Math.round(Math.min(2400, Math.max(640, this.width * hudRatio)));
    this.hud.height = Math.round(this.hud.width * this.height / this.width);
    this.lastHud = -1;
    this.layout = null;
    this.updateFrustum();
  }

  private updateFrustum(): void {
    this.camera.aspect = this.width / Math.max(1,this.height);
    this.camera.updateProjectionMatrix();
  }

  private updateCamera(match: ArcadeMatch, state: VisualState, dt: number, replay: boolean): void {
    const mirror = state.attackDirection;
    const reduced = match.config.camera.reducedMotion;
    const view = this.presetFor(match), preset = CAMERA_PRESETS[view], aspect = this.width / Math.max(1, this.height);
    const touch = this.coarsePointer?.matches ?? false, waiting = match.rule.phase !== 'playing' && match.rule.phase !== 'advantage';
    const clear = { ...clearHeight(this.height, { touch, scale: this.hudView.scale, waiting, named: this.hudView.named, drill: match.scenarioActive }), right: touch ? 0.42 : 0.75 };
    if (!replay) this.layoutHud();
    const options = { preset, aspect, clear, covers: replay || this.hudView.quiet ? undefined : this.covers, reduced, ahead: Math.min(1, (match.config.camera.lookAhead ?? 0.12) / 0.12), onMan: view === 'player', zoom: THREE.MathUtils.clamp(match.config.camera.zoom || 1, 0.6, 1.4) };
    const scene = cameraScene(match, state, { replay, time: this.time, showReceiver: this.hudView.passTarget, markers: this.markers });
    const camera = this.broadcast, epoch = 'teleportEpoch' in state ? state.teleportEpoch : this.cameraEpoch;
    // A new try, a new half or a ball put down somewhere else is a new picture; a pan across half the pitch would only smear.
    if (this.lastDirection !== mirror || (epoch !== this.cameraEpoch && (match.scenarioActive || camera.farFrom(scene, options)))) camera.cut();
    if (camera.waiting) { this.trailPoints.length = 0; this.lastDirection = mirror; }
    this.cameraEpoch = epoch;
    const pose = camera.update(scene, options, dt);
    if (this.intro) {
      const shot = introShot(this.intro.elapsed, reduced);
      this.camera.fov = shot.fov;
      this.camera.position.set(shot.x, shot.y, shot.z);
      this.camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
      this.updateFrustum();
      this.sun.target.position.set(0, 0, -6);
      this.sun.position.set(-35, this.sunHeight, 19);
      return;
    }
    if (this.touchline?.showing && !replay) {
      const shot = this.touchline.shot(this.touchShot);
      this.camera.fov = shot.fov;
      this.camera.position.set(shot.x, shot.y, shot.z);
      this.camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
      this.updateFrustum();
      const texel = 72 / 2048;
      this.sun.target.position.set(Math.round(shot.lookX / texel) * texel, 0, -30);
      this.sun.position.set(this.sun.target.position.x - 35, this.sunHeight, -5);
      return;
    }
    const celebration = this.celebration ? state.players.find(player => player.id === this.celebration!.scorerId) : undefined;
    let fov = preset.fov, pitch = preset.pitch, height = pose.height, focusX = pose.x, focusZ = pose.z, follow = preset.follow;
    if (celebration && !reduced) {
      // Push in on the scorer: low, close and tight.
      const push = THREE.MathUtils.smoothstep(this.celebration!.elapsed, 0, 1.2);
      focusX = THREE.MathUtils.lerp(pose.x, (celebration.x - FIELD_LENGTH / 2) * mirror, push);
      focusZ = THREE.MathUtils.lerp(pose.z, celebration.y - FIELD_WIDTH / 2, push);
      height = THREE.MathUtils.lerp(pose.height, 7.3, push);
      pitch = THREE.MathUtils.lerp(pitch, 18, push);
      follow = 1;
    }
    const from = cameraPlacement({ x: focusX, z: focusZ, height }, { pitch, fov, follow, aspect }, this.placement);
    const position = this.camPosition.set(from.x, from.y, from.z), look = this.camLook.set(from.x, 0, from.lookZ);
    if (celebration && !reduced) {
      // The scorer's moment from close up: at chest height in front of him, circling, then back for the group.
      const hero = celebrationShot(this.celebration!.elapsed, (celebration.x - FIELD_LENGTH / 2) * mirror, celebration.y - FIELD_WIDTH / 2,
        Math.atan2(celebration.facingY, celebration.facingX * mirror), this.heroShot);
      position.lerp(this.heroPoint.set(hero.x, hero.y, hero.z), hero.blend);
      look.lerp(this.heroPoint.set(hero.lookX, hero.lookY, hero.lookZ), hero.blend);
      fov = THREE.MathUtils.lerp(fov, hero.fov, hero.blend);
    }
    // The goal lands like a punch: the picture pushes in and towards the goal for a moment.
    const punch = reduced ? 0 : Math.max(0, 1 - (this.time - this.goalTime) / 0.45);
    if (punch > 0 && !replay) {
      fov -= 3.5 * punch * punch;
      position.x += this.netSide * 1.4 * punch * punch;
    }
    if (replay && !celebration && !reduced && this.replayShot !== 'broadcast') {
      const shot = replayView(this.replayShot, this.netSide, scene.ball, pose, scene.half, match.pitch.id === 'small', aspect, this.replayPicture);
      position.set(shot.x, shot.y, shot.z);
      look.set(shot.lookX, shot.lookY, shot.lookZ);
      fov = shot.fov;
    }
    if (this.shake > 0.001 && match.config.camera.shake && !reduced) {
      position.x += Math.sin(this.time * 71) * this.shake * 0.22;
      position.y += Math.sin(this.time * 53 + 1.3) * this.shake * 0.16;
    }
    if (match.config.camera.shake && !reduced && !replay) this.kick.apply(position, look, dt);
    else this.kick.clear();
    this.shake *= Math.exp(-6 * dt);
    // Inside a replay the lens eases to its new angle instead of jumping.
    if (replay && !celebration && Math.abs(this.camera.fov - fov) > 0.05 && Math.abs(this.camera.fov - fov) < 9) this.camera.fov += (fov - this.camera.fov) * (1 - Math.exp(-9 * dt));
    else if (this.camera.fov !== fov) this.camera.fov = fov;
    this.camera.position.copy(position);
    this.camera.lookAt(look);
    this.updateFrustum();
    // The tight shadow box follows the view; snapping to texels avoids shimmering edges.
    const texel = 72 / 2048;
    const sx2 = Math.round(look.x / texel) * texel, sz2 = Math.round(look.z / texel) * texel;
    this.sun.target.position.set(sx2, 0, sz2);
    this.sun.position.set(sx2 - 35, this.sunHeight, sz2 + 25);
    this.weather.position.x = look.x;
    this.weather.position.z = look.z;
  }

  private presetFor(match: ArcadeMatch): MatchCameraPreset {
    const preset = match.config.camera.preset;
    return preset && preset in CAMERA_PRESETS ? preset : 'arcade';
  }

  /** A slide ploughs up the ground for as long as it has pace, a hard kick tears out a little of it. */
  private throwTurf(player: PlayerRuntimeSnapshot, state: VisualState, at: THREE.Vector3, mirror: number): void {
    const age = state.tick - player.actionStartedTick, pace = Math.hypot(player.vx, player.vy);
    if (player.action === 'slide' && age >= 0 && age < 20 && (age < 3 || pace > 2)) {
      const part = Math.floor(age / 5), key = player.actionStartedTick * 4 + part;
      if (this.sliding.get(player.id) !== key) {
        this.sliding.set(player.id, key);
        this.spray.burst({ x: at.x, z: at.z, dirX: player.facingX * mirror, dirZ: player.facingY, clods: part ? 4 : 10, puffs: part ? 1 : 3, speed: part ? 2.2 : 3.2, size: part ? 0.9 : 1.1 });
      }
    }
    const { contact } = player;
    if (contact && state.tick - contact.tick < 2 && Math.hypot(state.ball.vx, state.ball.vy) > 24 && this.struck.get(player.id) !== contact.tick) {
      this.struck.set(player.id, contact.tick);
      this.spray.burst({ x: (contact.x - FIELD_LENGTH / 2) * mirror, z: contact.y - FIELD_WIDTH / 2, dirX: player.facingX * mirror, dirZ: player.facingY, clods: 6, puffs: 1, speed: 2.4, size: 0.85 });
    }
  }

  private spawnBreath(x: number, y: number, z: number): void {
    const i = this.breathCursor = (this.breathCursor + 1) % 40;
    (this.breath.geometry.getAttribute('position') as THREE.BufferAttribute).setXYZ(i, x, y, z);
    this.breathLife[i] = 1;
  }

  /** Puffs of breath rise, spread and fade within a second. */
  private updateBreath(dt: number): void {
    const position = this.breath.geometry.getAttribute('position') as THREE.BufferAttribute, color = this.breath.geometry.getAttribute('color') as THREE.BufferAttribute;
    let alive = false;
    for (let i = 0; i < 40; i++) {
      const life = this.breathLife[i];
      if (life <= 0) continue;
      alive = true;
      this.breathLife[i] = life - dt * 1.1;
      position.setY(i, position.getY(i) + dt * 0.35);
      color.setXYZW(i, 1, 1, 1, Math.max(0, life) * 0.42);
      if (this.breathLife[i] <= 0) position.setY(i, -100);
    }
    this.breath.visible = alive;
    if (alive) { position.needsUpdate = true; color.needsUpdate = true; }
  }

  private ensureMatch(match: ArcadeMatch): void {
    // Draw with the dimensions of this match (full pitch or five-a-side cage).
    applyPitch(match.pitch);
    if (this.matchId !== match.matchId) {
      this.matchId = match.matchId;
      this.broadcast.cut();
      const kitOverride = this.cosmetics.kit ? { side: match.controlledSide, pattern: this.cosmetics.kit } : undefined;
      this.kits = resolveMatchKits(match.home, match.away, kitOverride);
      this.updateMapDots();
      for (const model of this.models.values()) model.destroy();
      this.models.clear();
      this.marks.clear();
      this.moods.reset();
      this.lastLiveTraceTick = -1;
      this.breathLife.fill(0);
      this.spray.clear();
      this.sliding.clear();
      this.struck.clear();
      this.referee?.destroy();
      this.referee = null;
      this.touchline?.destroy();
      this.touchline = null;
      this.auraRarity.clear();
      this.hudInfo.clear();
      this.playerNames.clear();
      disposeTree(this.stadium);
      this.stadium.clear();
      this.goalNets.length = 0;
      this.ground = null;
      this.goalBy = null;
      this.seenHome = match.homeScore;
      this.seenAway = match.awayScore;
      this.netRestPositions.length = 0;
      this.netEntry = null;
      this.netHit = null;
      this.netRest = 0;
      this.buildStadium(match);
      this.trailPoints.length = 0;
      this.time = 0;
      this.goalTime = -100;
      this.canvas.dataset['quality'] = this.quality;
    }
    for (const actor of match.actors) this.ensurePlayerModel(match, actor.player, actor.side);
    if (!this.referee && !this.software && this.quality !== 'low') {
      const black = { ...this.kits!.home, shirt: '#151515', secondary: '#151515', trim: '#e9c46a', shorts: '#151515', socks: '#151515', number: '#151515' };
      const model = createRefereeFigure(createPlayerVisualIdentity(`referee-${match.matchId}`), black, this.modelled);
      this.scene.add(model.mesh);
      this.referee = new RefereeRig(model);
    }
    if (!this.touchline && this.ground && !this.software && this.quality !== 'low') {
      const { home, away } = this.kits!;
      this.touchline = new Touchline(match, (side) => createCoachFigure(createPlayerVisualIdentity(`coach-${side === 'home' ? match.home.id : match.away.id}`), side === 'home' ? home : away, this.modelled),
        (id) => this.models.get(id), [home.shirt, away.shirt], { geometry: this.shadow.geometry, material: this.shadow.material as THREE.Material });
      this.scene.add(this.touchline.group);
    }
  }

  private updateMapDots(): void {
    if (!this.kits) return;
    const colors = this.hudView.safeColors ? SAFE_TEAM_COLORS : { home: this.kits.home.shirt, away: this.kits.away.shirt };
    // A shirt close to the panel colour gets a strong rim, every other one a hairline.
    const dot = (fill: string) => ({ fill, rim: contrastRatio(fill, HUD_SOLID) > contrastRatio(fill, HUD_TEXT) ? HUD_SOLID : HUD_TEXT, weight: contrastRatio(fill, HUD_SOLID) < 3 ? 1.2 : 0.6 });
    this.mapDots = { home: dot(colors.home), away: dot(colors.away) };
  }

  private ensurePlayerModel(match: ArcadeMatch, player: Player, side: 'home' | 'away'): void {
    if (this.models.has(player.id)) return;
    const kit = player.positionGroup === 'GK'
      ? side === 'home' ? this.kits!.homeGoalkeeper : this.kits!.awayGoalkeeper
      : side === 'home' ? this.kits!.home : this.kits!.away;
    const team = side === 'home' ? match.home : match.away;
    const model = createMatchFootballer(player, kit, this.modelled, this.software, team.tactics.captainId === player.id, 'medium',
      { design: team.visuals.crest, shortName: team.shortName });
    if (side === match.controlledSide && this.cosmetics.cheer !== undefined) model.cheer = this.cosmetics.cheer;
    this.models.set(player.id, model);
    this.hudInfo.set(player.id, { label: String(player.kitNumber), keeper: player.positionGroup === 'GK' });
    this.playerNames.set(player.id, player.lastName || player.firstName);
    model.mesh.visible = false;
    this.scene.add(model.mesh);
    const rarity = dnaOf(player).rarity;
    if (atLeast(rarity, AURA_FROM)) this.auraRarity.set(player.id, rarity);
  }

  /**
   * Image-based light from the sky of this stadium instead of an indoor room: a blue dome with a warm sun and grass bounce below
   * by day, a dark dome with bright floodlights by night. Kits, skin and the ball catch highlights that fit the scene.
   */
  private applySkyEnvironment(sky: { zenith: string; horizon: string }, night: boolean, sunset: boolean): void {
    if (this.software) return;
    const world = new THREE.Scene();
    world.add(createSkyDome(sky.zenith, sky.horizon, 60));
    const ground = new THREE.Mesh(new THREE.CircleGeometry(58, 24), new THREE.MeshBasicMaterial({ color: night ? '#0f2412' : '#4d8a45' }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    world.add(ground);
    const bright = (colour: string, strength: number, radius: number, x: number, y: number, z: number) => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(strength) }));
      lamp.position.set(x, y, z);
      world.add(lamp);
    };
    if (night) for (const [x, z] of [[-34, -26], [34, -26], [-34, 26], [34, 26]]) bright('#e8f2ff', 7, 3.2, x, 36, z);
    else bright(sunset ? '#ffc58a' : '#fff1d2', sunset ? 9 : 12, 5, -28, 42, 18);
    const generator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment?.dispose();
    this.scene.environment = generator.fromScene(world, 0.04).texture;
    generator.dispose();
    disposeTree(world);
    // Brighter than the old indoor map needed: a sky is dimmer on average than a lit room.
    this.scene.environmentIntensity = night ? 0.5 : sunset ? 0.7 : 0.8;
  }

  private buildStadium(match: ArcadeMatch): void {
    const atmosphere = match.home.visuals.stadium.atmosphere;
    const night = atmosphere === 'night';
    this.floodlit = night;
    const sunset = atmosphere === 'sunset';
    this.applyGrade(night ? 'night' : sunset ? 'sunset' : 'day', match.config.weather);
    const sky = SKY[night ? 'night' : sunset ? 'sunset' : 'day'];
    const bg = sky.horizon;
    // Rain and storms close the view in; snow turns the sky and the distance white.
    const weather = match.config.weather;
    const snowy = weather === 'snow';
    const backdrop = snowy ? new THREE.Color(bg).lerp(new THREE.Color('#eef4f8'), 0.55) : new THREE.Color(bg);
    this.scene.background = backdrop;
    this.scene.fog = new THREE.Fog(backdrop, weather === 'storm' ? 60 : weather === 'rain' ? 85 : snowy ? 70 : 140, weather === 'storm' ? 190 : weather === 'rain' ? 230 : snowy ? 210 : 300);
    this.applySkyEnvironment(sky, night, sunset);
    this.sun.color.set(night ? '#e4efff' : sunset ? '#ffd9a0' : '#fff5df');
    // Night: floodlights from high above and a darker ambient; day: warm low sun.
    // Image-based light adds on top, so direct light is a little lower than before.
    this.sun.intensity = (night ? 2.5 : 2.2) * (this.software ? 1.2 : 1);
    this.sunHeight = night ? 95 : 75;
    this.fill.intensity = (night ? 0.7 : sunset ? 0.95 : 1.1) * (this.software ? 1.6 : 1);
    this.rim.intensity = night ? 1.0 : sunset ? 0.9 : 0.6;
    this.fillBase = this.fill.intensity;
    this.rimBase = this.rim.intensity;
    this.rim.color.set(sunset ? '#ffc38a' : '#d4e6ff');
    // A rim of light on every player separates him from the grass: cool under floodlights, warm in the evening sun.
    setFootballerRim(sunset ? '#ffc38a' : night ? '#cfe0ff' : '#eaf2ff', this.software ? 0 : night ? 0.3 : sunset ? 0.26 : 0.16);
    this.stadium.add(createSkyDome(sky.zenith, sky.horizon), createSkyline(sky.horizon, match.home.visuals.seed));
    const surround = new THREE.Mesh(new THREE.PlaneGeometry(160, 116), new THREE.MeshStandardMaterial({ color: '#204c38', roughness: 1 }));
    surround.rotation.x = -Math.PI / 2;
    surround.position.y = -0.04;
    surround.receiveShadow = true;
    this.stadium.add(surround);
    this.wear.fill(0);
    this.scuff.fill(0);
    for (const texture of [this.wearTexture, this.scuffTexture]) { texture.minFilter = texture.magFilter = THREE.LinearFilter; texture.needsUpdate = true; }
    // The grass is a shader: mown bands that change with the camera, wear, puddles where water stands and a growing snow cover.
    this.pitchSurface = createPitchSurface({
      length: FIELD_LENGTH, width: FIELD_WIDTH, seed: match.home.visuals.seed, weather, sky: bg, wear: this.wearTexture, scuff: this.scuffTexture,
      puddles: puddleSpots(match.config.seed, weather, FIELD_LENGTH, FIELD_WIDTH), mirror: this.wearMirror, unlit: this.software,
      bump: this.software ? undefined : createGrassBump(), cage: match.pitch.id === 'small',
    });
    this.pitchSurface.setDetail(this.quality === 'low' ? 0 : 1);
    this.pitchMaterial = this.pitchSurface.material;
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(FIELD_LENGTH, FIELD_WIDTH), this.pitchMaterial);
    pitch.rotation.x = -Math.PI / 2;
    pitch.receiveShadow = true;
    this.stadium.add(pitch);
    // Markings as real geometry stay crisp at every camera distance.
    const markings = new THREE.Mesh(createPitchMarkings(), this.software ? new THREE.MeshBasicMaterial({ color: '#dfe8cf' })
      : new THREE.MeshStandardMaterial({ color: '#dfe7d0', roughness: 0.85, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }));
    markings.position.y = 0.012;
    markings.receiveShadow = true;
    this.stadium.add(markings);
    if (snowy) {
      // The ground staff keep the lines free: a swept strip of grass under every marking.
      const swept = new THREE.Mesh(createPitchMarkings(0.6), this.software ? new THREE.MeshBasicMaterial({ color: '#2f6b47' })
        : new THREE.MeshStandardMaterial({ color: '#2c6a44', roughness: 0.9, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -1 }));
      swept.position.y = 0.006;
      swept.receiveShadow = true;
      this.stadium.add(swept);
    }
    this.buildGoals();
    if (match.pitch.id === 'small') {
      this.buildCage(match, night);
      return;
    }

    const theme = match.home.visuals.stadium;
    this.ground = createGround({
      seed: match.home.visuals.seed, theme, level: match.home.facilities.stadium, clubName: match.home.name,
      home: match.home.visuals.kits.home, away: this.kits?.away ?? match.away.visuals.kits.away, decor: this.decorColor(match),
      atmosphere: night ? 'night' : sunset ? 'sunset' : 'day', weather, quality: this.quality, software: this.software,
      english: typeof document !== 'undefined' && document.documentElement.lang === 'en', softDot: this.softDot!, glow: glowTexture(),
    });
    this.stadium.add(this.ground.group);
  }

  /** Five-a-side: boards around the pitch, a fence behind the goals and four light masts. */
  private buildCage(match: ArcadeMatch, night: boolean): void {
    const halfL = FIELD_LENGTH / 2, halfW = FIELD_WIDTH / 2, goalHalf = GOAL_WIDTH / 2;
    const parts: { position: number[]; scale: number[]; color: string }[] = [];
    const add = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) => parts.push({ position: [x, y, z], scale: [w, h, d], color });
    const board = match.home.visuals.kits.home.shirt;
    for (const side of [-1, 1]) {
      add(0, 0.5, side * (halfW + 0.15), FIELD_LENGTH + 0.6, 1, 0.3, '#e8eef0');
      add(0, 0.82, side * (halfW + 0.31), FIELD_LENGTH + 0.6, 0.22, 0.02, board);
      for (const end of [-1, 1]) {
        const length = halfW - goalHalf - 0.1;
        add(side * (halfL + 0.15), 0.5, end * (goalHalf + 0.1 + length / 2), 0.3, 1, length, '#e8eef0');
      }
      // Netting fence behind each end.
      add(side * (halfL + CAGE_FENCE), 2.2, 0, 0.05, 4.4, FIELD_WIDTH + 0.6, '#3d4c52');
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      add(sx * (halfL + 3), 5, sz * (halfW + 3), 0.3, 10, 0.3, '#8da2a6');
      add(sx * (halfL + 3), 10, sz * (halfW + 3), 2.6, 1, 0.4, '#c2c8c1');
    }
    const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.8 }), parts.length);
    const dummy = new THREE.Object3D();
    parts.forEach((part, index) => {
      dummy.position.fromArray(part.position);
      dummy.scale.fromArray(part.scale);
      dummy.updateMatrix();
      boxes.setMatrixAt(index, dummy.matrix);
      boxes.setColorAt(index, new THREE.Color(part.color));
    });
    this.stadium.add(boxes);
    const fence = new THREE.MeshBasicMaterial({ color: '#9fb4ba', transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });
    for (const side of [-1, 1]) {
      const net = new THREE.Mesh(new THREE.PlaneGeometry(FIELD_LENGTH + 6, 4.4), fence);
      net.position.set(0, 2.2, side * (halfW + 2.6));
      this.stadium.add(net);
    }
    const lampMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff6d8').multiplyScalar(night ? 4 : 2.6) });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 0.1), lampMaterial);
      lamp.position.set(sx * (halfL + 3), 10, sz * (halfW + 3) + (sz > 0 ? -0.25 : 0.25));
      lamp.lookAt(0, 0, 0);
      this.stadium.add(lamp);
    }
  }

  private buildGoals(): void {
    const white = new THREE.MeshStandardMaterial({ color: '#fffbef', roughness: 0.45 });
    for (const sign of [-1, 1]) {
      const x = sign * FIELD_LENGTH / 2;
      const backX = x + sign * 2.1;
      const half = GOAL_WIDTH / 2;
      const post = (a: THREE.Vector3, b: THREE.Vector3) => {
        const delta = b.clone().sub(a);
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, delta.length(), 8), white);
        mesh.position.copy(a).add(b).multiplyScalar(0.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
        mesh.castShadow = true;
        this.stadium.add(mesh);
      };
      for (const z of [-half, half]) {
        post(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, GOAL_HEIGHT, z));
        post(new THREE.Vector3(x, GOAL_HEIGHT, z), new THREE.Vector3(backX, 0.15, z));
        post(new THREE.Vector3(x, 0.05, z), new THREE.Vector3(backX, 0.05, z));
      }
      post(new THREE.Vector3(x, GOAL_HEIGHT, -half), new THREE.Vector3(x, GOAL_HEIGHT, half));
      const topX = x + sign * 0.58;
      const geometry = createNetGeometry(x, topX, backX, half);
      const mesh = new THREE.Mesh(geometry, netMaterial());
      mesh.renderOrder = 2;
      this.goalNets.push(mesh);
      this.netRestPositions.push(new Float32Array((geometry.getAttribute('position') as THREE.BufferAttribute).array));
      this.stadium.add(mesh);
    }
  }

  /**
   * Reading aids for balls in the air: while a lob or cross is charged its flight is dotted in (as much of it as the assist
   * level shows); once a ball is up, a ring marks where it comes down and a thin line drops from the ball to the grass.
   */
  private updateAim(match: ArcadeMatch, state: VisualState, hidden: boolean): void {
    const direction = state.attackDirection;
    this.updateReceiverMark(match, state, hidden || !this.hudView.passTarget);
    this.updateCone(match, direction, hidden || !this.hudView.shotCone);
    const preview = hidden ? null : match.aimPreview();
    this.aimDots.visible = !!preview;
    let ringX = 0, ringZ = 0, ring = false, pulse = 1;
    if (preview) {
      const position = this.aimDots.geometry.getAttribute('position') as THREE.BufferAttribute;
      const out = position.array as Float32Array, source = preview.points;
      for (let index = 0; index < preview.count; index++) {
        out[index * 3] = (source[index * 3] - FIELD_LENGTH / 2) * direction;
        out[index * 3 + 1] = source[index * 3 + 2];
        out[index * 3 + 2] = source[index * 3 + 1] - FIELD_WIDTH / 2;
      }
      position.needsUpdate = true;
      this.aimDots.geometry.setDrawRange(0, preview.count);
      if (preview.landing) {
        const last = (preview.count - 1) * 3;
        ringX = out[last]; ringZ = out[last + 2]; ring = true;
      }
    }
    const landing = hidden || preview ? null : match.flightLanding();
    const airborne = !!landing && state.ball.z > 1;
    this.heightLine.visible = airborne;
    if (airborne) {
      const line = this.heightLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      const ball = this.ball.position;
      line.setXYZ(0, ball.x, ball.y, ball.z); line.setXYZ(1, ball.x, 0.03, ball.z);
      line.needsUpdate = true;
      ringX = (landing!.x - FIELD_LENGTH / 2) * direction; ringZ = landing!.y - FIELD_WIDTH / 2; ring = true;
      // The ring closes in as the ball comes down.
      pulse = 1 + Math.min(1, landing!.seconds) * 0.8;
    }
    this.landingRing.visible = ring;
    if (ring) {
      this.landingRing.position.set(ringX, 0.03, ringZ);
      this.landingRing.scale.setScalar(pulse);
      this.landingRing.material.opacity = preview ? 0.85 : 0.6;
    }
  }

  /** The next two men of the switch button, while the other side or nobody has the ball, or when the player does all the switching himself. */
  private updateSwitchMarks(match: ArcadeMatch, hidden: boolean): void {
    const owner = match.owner();
    const hunting = !hidden && this.hudView.switchMarks && match.config.controllerMode === 'human' && match.rule.phase === 'playing'
      && (owner?.side !== match.controlledSide || (match.config.autoSwitch === 'manual' && owner.player.id !== match.selectedPlayerId));
    const targets = hunting ? match.switchTargets() : null;
    const contrast = this.hudView.highContrast;
    for (let index = 0; index < 2; index++) {
      const { mark, edge, shapes } = this.switchMarks[index];
      const id = this.switchIds[index] = (index ? targets?.second : targets?.first) ?? null;
      const model = id ? this.models.get(id) : undefined;
      mark.visible = edge.visible = !!model?.mesh.visible;
      if (!model || !mark.visible) continue;
      const shape = shapes[contrast ? 1 : 0];
      mark.geometry = shape.ring; edge.geometry = shape.edge;
      mark.position.copy(model.mesh.position).setY(0.029); edge.position.copy(model.mesh.position).setY(0.027);
      mark.material.opacity = contrast ? 1 : index ? 0.7 : 0.85;
      edge.material.opacity = contrast ? 0.95 : 0.4;
    }
  }

  /** A ring at the feet of the man the pass would go to: quieter while only aiming, clear while it is charged; a stripe shows how far an overhit one runs on. */
  private updateReceiverMark(match: ArcadeMatch, state: VisualState, hidden: boolean): void {
    const pass = hidden ? null : match.passPreview();
    const model = pass && state.players.find((player) => player.id === pass.actor.player.id);
    this.receiverMark.visible = this.receiverEdge.visible = !!model;
    this.receiver = pass && model ? { id: model.id, charging: pass.charging } : null;
    this.runOn.visible = !!model && pass!.over > 1;
    if (!pass || !model) return;
    const x = (model.x - FIELD_LENGTH / 2) * state.attackDirection, z = model.y - FIELD_WIDTH / 2;
    const contrast = this.hudView.highContrast, shape = this.receiverShapes[contrast ? 1 : 0];
    this.receiverMark.geometry = shape.ring; this.receiverEdge.geometry = shape.edge;
    this.receiverMark.position.set(x, 0.034, z); this.receiverEdge.position.set(x, 0.032, z);
    this.receiverMark.material.opacity = contrast || pass.charging ? 1 : 0.62;
    this.receiverEdge.material.opacity = contrast ? 0.95 : pass.charging ? 0.7 : 0.4;
    if (!this.runOn.visible) return;
    this.runOn.position.set(x, 0.031, z);
    this.runOn.rotation.y = -Math.atan2(z - this.ball.position.z, x - this.ball.position.x);
    this.runOn.scale.x = Math.min(14, pass.over);
  }

  /** The ground four out of five of these shots pass over: narrow for a man who is set, wide and orange when most would miss. */
  private updateCone(match: ArcadeMatch, direction: number, hidden: boolean): void {
    const shot = hidden ? null : match.shotCone();
    this.cone.visible = !!shot;
    this.coneBar.visible = !!shot && shot.share === 1;
    if (!shot) return;
    const from = this.ball.position, goalX = (shot.goalX - FIELD_LENGTH / 2) * direction;
    const left = shot.left - FIELD_WIDTH / 2, right = shot.right - FIELD_WIDTH / 2;
    const x = from.x + (goalX - from.x) * shot.share;
    const position = this.cone.geometry.getAttribute('position') as THREE.BufferAttribute;
    position.setXYZ(0, from.x, 0.03, from.z - 0.12); position.setXYZ(1, from.x, 0.03, from.z + 0.12);
    position.setXYZ(2, x, 0.03, from.z + (left - from.z) * shot.share); position.setXYZ(3, x, 0.03, from.z + (right - from.z) * shot.share);
    position.needsUpdate = true;
    // From far out the cone says little and covers half the pitch: it fades away there.
    const far = Math.min(1, Math.max(0, (goalX - from.x - SHOT_RANGE) / 9)), clear = 1 - 0.8 * far;
    this.cone.material.opacity = clear;
    this.coneBar.material.opacity = 0.85 * clear;
    // Pale yellow while nine in ten are on target, orange once it is only every second one.
    this.cone.material.color.lerpColors(CONE_GOOD, CONE_POOR, Math.min(1, Math.max(0, (0.9 - shot.onTarget) / 0.4)));
    if (!this.coneBar.visible) return;
    this.coneBar.material.color.copy(this.cone.material.color);
    this.coneBar.position.set(goalX, 0.04, (left + right) / 2);
    this.coneBar.scale.z = Math.max(0.3, right - left);
  }

  private updateBall(state: VisualState, dt: number, simDt: number, replay: boolean): void {
    let x = (state.ball.x - FIELD_LENGTH / 2) * state.attackDirection;
    const z = state.ball.y - FIELD_WIDTH / 2;
    let h = Math.max(0, state.ball.z);
    // A ball that crossed the line stays in the net: the engine resets it at the goal, the picture carries it on into the netting.
    const flight = Math.hypot(state.ball.vx, state.ball.vy, state.ball.vz);
    this.recentBallSpeed = Math.max(flight, this.recentBallSpeed * Math.exp(-dt * 0.8));
    const depth = Math.abs(x) - FIELD_LENGTH / 2;
    if (depth > 0 && Math.abs(z) < GOAL_WIDTH / 2 + 0.02 && h < GOAL_HEIGHT) {
      const side: 1 | -1 = x > 0 ? 1 : -1;
      if (!this.netEntry || this.netEntry.side !== side) {
        const speed = Math.max(flight, this.recentBallSpeed);
        this.netEntry = { side, time: this.time, depth, height: h, z, speed };
        const stop = netStopDepth(speed, h, GOAL_HEIGHT);
        this.netHit = { index: side > 0 ? 1 : 0, strength: netHitStrength(speed), time: this.time, px: side * (FIELD_LENGTH / 2 + stop), py: Math.min(GOAL_HEIGHT - 0.12, Math.max(0.15, h)), pz: z };
      }
      const entry = this.netEntry, motion = netBallMotion(entry.depth, entry.height, entry.speed, this.time - entry.time, GOAL_HEIGHT);
      x = side * (FIELD_LENGTH / 2 + Math.max(depth, motion.depth));
      h = Math.min(h, motion.height);
    } else this.netEntry = null;
    const next = this.ballPosition.set(x, Math.max(0.11, h), z);
    const travelled = next.distanceTo(this.ball.position);
    this.ball.position.copy(next);
    if (simDt > 0) {
      // Roll about the axis perpendicular to the travel direction, in simulation time; Euler x/z drifted on diagonals.
      const rollX = state.ball.vx * state.attackDirection, rollZ = state.ball.vy;
      const rollSpeed = Math.hypot(rollX, rollZ);
      if (rollSpeed > 1e-3) {
        this.spinAxis.set(rollZ / rollSpeed, 0, -rollX / rollSpeed);
        this.ball.quaternion.premultiply(this.spinQuat.setFromAxisAngle(this.spinAxis, rollSpeed * simDt / 0.11));
      }
      if (state.ball.spin) this.ball.quaternion.premultiply(this.spinQuat.setFromAxisAngle(this.spinAxis.set(0, 1, 0), state.ball.spin * simDt));
      this.ball.quaternion.normalize();
    }
    this.ballShadow.position.set(x, 0.02, z);
    this.ballShadow.scale.setScalar(1 + h * 0.15);
    this.ballHalo.position.set(x, 0.025, z);
    this.ballHalo.scale.setScalar(1 + Math.min(1, h * 0.08));
    this.ballHalo.material.opacity = h > 0.4 ? 0.76 : 0.42;
    if (travelled > 8) this.trailPoints.length = 0;
    const speed = Math.hypot(state.ball.vx, state.ball.vy);
    this.trail.visible = speed > 15 && !state.ball.ownerId;
    if (this.trail.visible) {
      if (travelled > 0.04 || !this.trailPoints.length) this.trailPoints.unshift(this.trailPoints.length >= 12 ? this.trailPoints.pop()!.copy(next) : next.clone());
      if (this.trailPoints.length > 12) this.trailPoints.length = 12;
      const position = this.trail.geometry.getAttribute('position') as THREE.BufferAttribute;
      // Ribbon half-width shrinks along the trail and faces the camera.
      for (let i = 0; i < 12; i++) {
        const p = this.trailPoints[Math.min(i, this.trailPoints.length - 1)] ?? next;
        const q = this.trailPoints[Math.min(i + 1, this.trailPoints.length - 1)] ?? p;
        this.ribbonAxis.subVectors(p, q);
        if (this.ribbonAxis.lengthSq() < 1e-6) this.ribbonAxis.set(1, 0, 0);
        this.ribbonSide.subVectors(this.camera.position, p).cross(this.ribbonAxis).normalize().multiplyScalar(0.075 * (1 - i / 12));
        position.setXYZ(i * 2, p.x + this.ribbonSide.x, p.y + this.ribbonSide.y, p.z + this.ribbonSide.z);
        position.setXYZ(i * 2 + 1, p.x - this.ribbonSide.x, p.y - this.ribbonSide.y, p.z - this.ribbonSide.z);
      }
      position.needsUpdate = true;
      this.trail.geometry.setDrawRange(0, Math.max(0, this.trailPoints.length - 1) * 6);
      this.trail.material.opacity = replay ? 0.3 : 0.45;
    } else this.trailPoints.length = 0;
  }

  private updateAtmosphere(match: ArcadeMatch, dt: number): void {
    const reduced = match.config.camera.reducedMotion;
    const goalAge = this.time - this.goalTime;
    // Who scored: the stands of that side celebrate.
    if (match.homeScore !== this.seenHome || match.awayScore !== this.seenAway) {
      this.goalBy = match.homeScore > this.seenHome ? 'home' : match.awayScore > this.seenAway ? 'away' : this.goalBy;
      this.seenHome = match.homeScore; this.seenAway = match.awayScore;
    }
    const stage = match.phase;
    this.ground?.update({
      time: this.time, dt, reduced, goalAge, goalBy: this.goalBy, homeLeads: match.homeScore > match.awayScore,
      preKickoff: match.rule.phase === 'kickoff' && match.homeScore + match.awayScore === 0 && match.footballMinute < 1 && stage !== 'halftime' && stage !== 'fulltime',
      interval: stage === 'halftime' || stage === 'fulltime' || stage === 'report', cameraZ: this.camera.position.z, viewportHeight: this.height * this.pixelRatio,
    });
    if (match.config.weather === 'snow') this.pitchSurface?.setSnow(snowCover(match.footballMinute));
    this.weather.visible = !reduced && match.config.weather !== 'clear' && match.config.weather !== 'snow' && this.quality !== 'low';
    if (this.weather.visible) {
      this.weather.position.y = -(this.time * (match.config.weather === 'storm' ? 14 : 10) % 11.4);
      (this.weather.material as THREE.LineBasicMaterial).opacity = match.config.weather === 'storm' ? 0.32 : 0.2;
    }
    this.splashes.visible = this.weather.visible;
    if (this.splashes.visible) {
      const positions = this.splashes.geometry.getAttribute('position') as THREE.BufferAttribute;
      const storm = match.config.weather === 'storm';
      for (let i = 0; i < positions.count; i++) {
        // Each dot lives a fifth of a short cycle, then it is somewhere else.
        const cycle = this.time * (storm ? 2.6 : 1.8) + i * 0.173;
        const phase = cycle % 1, round = Math.floor(cycle);
        if (phase > 0.22) { positions.setXYZ(i, 0, -9, 0); continue; }
        positions.setXYZ(i, ((hash32(`splash-x-${i}-${round}`) % 560) / 10 - 28) + this.weather.position.x, 0.05 + phase * 0.5, ((hash32(`splash-z-${i}-${round}`) % 400) / 10 - 20) + this.weather.position.z);
      }
      positions.needsUpdate = true;
    }
    this.snow.visible = !reduced && match.config.weather === 'snow' && this.quality !== 'low';
    if (this.snow.visible) {
      const positions = this.snow.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < positions.count; i++) {
        const fall = (hash32(`snow-y-${i}`) % 140) / 10 - this.time * (0.9 + (i % 5) * 0.18);
        positions.setY(i, ((fall % 14) + 14) % 14);
        positions.setX(i, (hash32(`snow-x-${i}`) % 1250) / 10 - 62.5 + Math.sin(this.time * 0.7 + i) * 0.5);
      }
      positions.needsUpdate = true;
      this.snow.position.x = this.weather.position.x;
      this.snow.position.z = this.weather.position.z;
    }
    if (match.config.weather === 'storm' && !reduced) {
      const flash = lightningFlash(this.time);
      this.fill.intensity = this.fillBase * (1 + 2.2 * flash);
      this.rim.intensity = this.rimBase * (1 + 2 * flash);
    }
    this.confetti.visible = !reduced && goalAge >= 0 && goalAge < 3;
    // Confetti flutters: the size swells and shrinks as the pieces turn over in the air.
    (this.confetti.material as THREE.PointsMaterial).size = 0.2 + Math.abs(Math.sin(this.time * 9)) * 0.12;
    if (this.confetti.visible) {
      const pos = this.confetti.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < 160; i++) {
        const a = i * 3;
        pos.setXYZ(i, this.confettiOrigins[a] + this.confettiVelocity[a] * goalAge,
          Math.max(0.08, this.confettiOrigins[a + 1] + this.confettiVelocity[a + 1] * goalAge - 3.0 * goalAge * goalAge),
          this.confettiOrigins[a + 2] + this.confettiVelocity[a + 2] * goalAge);
      }
      pos.needsUpdate = true;
      (this.confetti.material as THREE.PointsMaterial).opacity = Math.min(1, (3 - goalAge) * 1.2);
    }
    this.updateNet(dt, reduced);
  }

  /** Only the net the ball hit moves: a bulge around the stopped ball swings out and settles into a pocket while the ball lies in it. */
  private updateNet(dt: number, reduced: boolean): void {
    const hit = this.netHit;
    if (!hit) return;
    const mesh = this.goalNets[hit.index], rest = this.netRestPositions[hit.index];
    if (!mesh || !rest) { this.netHit = null; return; }
    const age = this.time - hit.time;
    this.netRest += ((this.netEntry ? 1 : 0) - this.netRest) * Math.min(1, dt * 4);
    const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const sign = hit.index === 1 ? 1 : -1;
    const done = age > 5 && this.netRest < 0.01;
    for (let i = 0; i < pos.count; i++) {
      const rx = rest[i * 3], ry = rest[i * 3 + 1], rz = rest[i * 3 + 2];
      const distance = Math.hypot(rx - hit.px, ry - hit.py, rz - hit.pz);
      pos.setX(i, done ? rx : rx + sign * netBulge(distance, age, hit.strength, this.netRest, reduced));
    }
    pos.needsUpdate = true;
    if (done) this.netHit = null;
  }

  /** The layout in CSS pixels; computed again only when the picture, the pointer, the pitch or the options change. */
  private layoutHud(): HudLayout {
    const touch = this.coarsePointer?.matches ?? false, aspect = FIELD_WIDTH / FIELD_LENGTH;
    if (!this.layout || this.layoutView.touch !== touch || this.layoutView.mapAspect !== aspect) {
      this.layoutView = { width: this.width, height: this.height, pixelRatio: this.hud.width / this.width, touch, mapAspect: aspect };
      this.layout = hudLayout(this.layoutView, this.hudView);
      // The key hints (second area) are not there on touch, and badges sit above them with a mouse.
      const { card, map } = this.layout;
      const reserved = reservedAreas(this.layoutView, this.hudView.scale), panels = map ? [card, map] : [card];
      this.badgeObstacles = [...panels, ...reserved.filter((_, index) => index !== 1)];
      this.tagObstacles = [...panels, reserved[0]];
      this.covers = inShares(coveredCorners(this.layoutView, this.layout, this.hudView.thumbs), this.layoutView, 6);
      this.labelWidths.clear();
      const u = this.layout.unit, font = (weight: number, size: number) => `${weight} ${size}px ${HUD_FONT}`;
      this.fonts = {
        tag: font(700, Math.max(12, 12 * u)), plate: font(600, Math.max(12, 11 * u)), mate: font(700, 11 * Math.max(1, u)), replay: font(700, Math.max(13, 15 * u)),
        number: font(700, Math.max(13, 18 * u)), name: font(600, Math.max(13, 15 * u)), position: font(600, Math.max(12, 12 * u)), restart: font(600, Math.max(13, 14 * u)),
      };
    }
    return this.layout;
  }

  /** Width of a text in the font that is set, measured once per layout. Every text is only ever drawn in one font. */
  private textWidth(ctx: CanvasRenderingContext2D, text: string): number {
    let width = this.labelWidths.get(text);
    if (width === undefined) this.labelWidths.set(text, width = ctx.measureText(text).width);
    return width;
  }

  private panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number): void {
    ctx.fillStyle = this.hudView.highContrast ? HUD_SOLID : HUD_PANEL;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill();
    if (!this.hudView.highContrast) return;
    ctx.strokeStyle = HUD_TEXT; ctx.lineWidth = 1.5; ctx.stroke();
  }

  /** Stamina: a notch marks where he slows down; below it the bar changes colour and gets a warning triangle at its end. */
  private staminaBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stamina: number): void {
    const low = stamina < LOW_STAMINA, sign = h * 2.4, length = low ? w - sign - h * 0.8 : w;
    ctx.fillStyle = HUD_TRACK; ctx.fillRect(x, y, length, h);
    ctx.fillStyle = low ? HUD_WARN : HUD_GOOD; ctx.fillRect(x, y, length * Math.max(0, Math.min(1, stamina / 100)), h);
    ctx.fillStyle = HUD_TEXT; ctx.fillRect(x + length * LOW_STAMINA / 100, y - h * 0.3, Math.max(1, h * 0.3), h * 1.6);
    if (!low) return;
    const left = x + w - sign, top = y + h / 2 - sign / 2;
    ctx.fillStyle = HUD_WARN;
    ctx.beginPath(); ctx.moveTo(left + sign / 2, top); ctx.lineTo(left + sign, top + sign); ctx.lineTo(left, top + sign); ctx.closePath(); ctx.fill();
    ctx.fillStyle = HUD_SOLID;
    ctx.fillRect(left + sign * 0.44, top + sign * 0.36, sign * 0.12, sign * 0.32);
    ctx.fillRect(left + sign * 0.44, top + sign * 0.76, sign * 0.12, sign * 0.12);
  }

  /** Name of the controlled player above his head, with a short stamina bar. */
  private drawPlayerTag(ctx: CanvasRenderingContext2D, actor: ArcadeActor, w: number, h: number, s: number): void {
    const model = this.models.get(actor.player.id);
    if (!model || !model.mesh.visible) return;
    this.tagPoint.set(model.mesh.position.x, model.recipe.height + 0.42, model.mesh.position.z).project(this.camera);
    if (this.tagPoint.z > 1 || Math.abs(this.tagPoint.x) > 1.1 || Math.abs(this.tagPoint.y) > 1.1) return;
    const x = (this.tagPoint.x * 0.5 + 0.5) * w, y = (-this.tagPoint.y * 0.5 + 0.5) * h;
    const name = this.playerNames.get(actor.player.id) ?? '', contrast = this.hudView.highContrast;
    ctx.font = this.fonts.tag;
    // Under a translucent panel the name would mix with the text there.
    const half = Math.max(this.textWidth(ctx, name), 48 * s) / 2, top = y - 7 * s - Math.max(12, 12 * s);
    const tag = { x: x - half, y: top, w: 2 * half, h: y + 5 * s - top };
    if (this.tagObstacles.some(area => overlaps(tag, area))) return;
    ctx.textAlign = 'center';
    ctx.lineWidth = (contrast ? 5 : 3) * s;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = contrast ? HUD_SOLID : HUD_OUTLINE;
    ctx.strokeText(name, x, y - 7 * s);
    ctx.fillStyle = HUD_TEXT;
    ctx.fillText(name, x, y - 7 * s);
    ctx.textAlign = 'left';
    const width = 46 * s, height = 4 * s;
    ctx.fillStyle = contrast ? HUD_SOLID : HUD_OUTLINE;
    ctx.fillRect(x - width / 2 - s, y - s, width + 2 * s, height + 2 * s);
    this.staminaBar(ctx, x - width / 2, y, width, height, actor.stamina);
  }

  /** Walk-on: number and name of every player who stands in the line, in his team's colours, above his head. */
  private drawNamePlates(ctx: CanvasRenderingContext2D, state: VisualState, w: number, h: number, s: number): void {
    ctx.textBaseline = 'middle';
    ctx.font = this.fonts.plate;
    for (const player of state.players) {
      const model = this.models.get(player.id), info = this.hudInfo.get(player.id);
      if (!model || !info || !player.active || player.action !== 'idle') continue;
      this.tagPoint.set(model.mesh.position.x, model.recipe.height + (model.headForm ? 0.24 : 0.16), model.mesh.position.z).project(this.camera);
      if (this.tagPoint.z > 1 || Math.abs(this.tagPoint.x) > 1.05 || Math.abs(this.tagPoint.y) > 1.05) continue;
      // Plates far from the camera would only be clutter.
      const distance = this.camera.position.distanceTo(model.mesh.position);
      if (distance > 16) continue;
      const x = (this.tagPoint.x * 0.5 + 0.5) * w, y = (-this.tagPoint.y * 0.5 + 0.5) * h;
      const dot = this.mapDots[player.side], name = this.playerNames.get(player.id) ?? '';
      const numberWidth = ctx.measureText(info.label).width + 10 * s, width = numberWidth + ctx.measureText(name).width + 14 * s, height = 20 * s;
      ctx.globalAlpha = Math.min(1, (16 - distance) / 4);
      this.panel(ctx, x - width / 2, y - height, width, height, 4 * s);
      ctx.fillStyle = dot.fill;
      ctx.beginPath(); ctx.roundRect(x - width / 2, y - height, numberWidth, height, [4 * s, 0, 0, 4 * s]); ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = dot.rim;
      ctx.fillText(info.label, x - width / 2 + numberWidth / 2, y - height / 2 + 0.5 * s);
      ctx.textAlign = 'left';
      ctx.fillStyle = HUD_TEXT;
      ctx.fillText(name, x - width / 2 + numberWidth + 7 * s, y - height / 2 + 0.5 * s);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }

  /** Team-mates near the ball but outside the picture get a badge with their number at the edge, pointing towards them. */
  private drawMateArrows(ctx: CanvasRenderingContext2D, match: ArcadeMatch, state: VisualState, w: number, h: number, s: number): void {
    const dot = this.mapDots[match.controlledSide];
    const ballX = state.ball.x, ballY = state.ball.y, margin = 22 * s;
    const hintsTop = h - HINTS_AREA.bottom - HINTS_AREA.h * Math.max(1, this.hudView.scale);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = this.fonts.mate;
    for (const player of state.players) {
      if (!player.active || player.side !== match.controlledSide || player.id === state.controlledPlayerId) continue;
      const info = this.hudInfo.get(player.id);
      const gap = Math.hypot(player.x - ballX, player.y - ballY);
      const chosen = this.receiver?.id === player.id ? this.receiver : null;
      const next = this.switchIds.indexOf(player.id);
      if (!info || (!chosen && next < 0 && (info.keeper || gap > MATE_ARROW_RANGE))) continue;
      this.tagPoint.set((player.x - FIELD_LENGTH / 2) * state.attackDirection, 1, player.y - FIELD_WIDTH / 2).project(this.camera);
      const edge = edgeMarker(this.tagPoint.x, this.tagPoint.y, this.tagPoint.z > 1);
      if (!edge) continue;
      const x = Math.min(w - margin, Math.max(margin, (edge.x * 0.5 + 0.5) * w));
      // Above the key hints at the bottom centre.
      const floor = !this.layoutView.touch && Math.abs(x - w / 2) < HINTS_AREA.w / 2 + margin ? hintsTop : h;
      const y = Math.min(floor - margin, Math.max(margin, (-edge.y * 0.5 + 0.5) * h));
      // A badge half under a panel or a thumb button only adds clutter.
      const badge = { x: x - 10 * s, y: y - 10 * s, w: 20 * s, h: 20 * s };
      if (!chosen && next !== 0 && this.badgeObstacles.some(area => overlaps(badge, area))) continue;
      ctx.globalAlpha = this.hudView.highContrast || chosen || next >= 0 ? 1 : 0.95 - 0.5 * gap / MATE_ARROW_RANGE;
      // The pointer: a small triangle outside the badge, towards the player.
      const cos = Math.cos(edge.angle), sin = -Math.sin(edge.angle), r = 9 * s;
      if (chosen) this.receiverRing(ctx, x, y, r + 3.4 * s, s, chosen.charging);
      else if (next >= 0) this.switchArcs(ctx, x, y, r + 3.4 * s, s, next === 1);
      ctx.fillStyle = dot.rim;
      ctx.beginPath();
      ctx.moveTo(x + cos * (r + 6 * s), y + sin * (r + 6 * s));
      ctx.lineTo(x + cos * r * 0.6 - sin * r * 0.8, y + sin * r * 0.6 + cos * r * 0.8);
      ctx.lineTo(x + cos * r * 0.6 + sin * r * 0.8, y + sin * r * 0.6 - cos * r * 0.8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = dot.fill;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = dot.rim; ctx.lineWidth = 1.4 * s; ctx.stroke();
      ctx.fillStyle = dot.rim;
      ctx.fillText(info.label, x, y + 0.5 * s);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }

  /** What a drill asks for next, while it is outside the picture: a lime pointer at the edge and how far it is from the player. */
  private drawMarkArrow(ctx: CanvasRenderingContext2D, state: VisualState, w: number, h: number, s: number): void {
    const mark = this.markers.find((marker) => !marker.done), player = mark && state.players.find((entry) => entry.id === state.controlledPlayerId);
    if (!mark || !player) return;
    this.tagPoint.set((mark.x - FIELD_LENGTH / 2) * state.attackDirection, 0.3, mark.y - FIELD_WIDTH / 2).project(this.camera);
    const edge = edgeMarker(this.tagPoint.x, this.tagPoint.y, this.tagPoint.z > 1);
    if (!edge) return;
    const margin = 34 * s, { x, y } = this.freeBadge({ x: THREE.MathUtils.clamp((edge.x * 0.5 + 0.5) * w, margin, w - margin), y: THREE.MathUtils.clamp((-edge.y * 0.5 + 0.5) * h, margin, h - margin) }, 17 * s, w, h);
    const cos = Math.cos(edge.angle), sin = -Math.sin(edge.angle), r = 15 * s;
    ctx.fillStyle = HUD_SOLID; ctx.strokeStyle = HUD_NEXT; ctx.lineWidth = 2.4 * s;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = HUD_NEXT;
    ctx.beginPath();
    ctx.moveTo(x + cos * (r + 11 * s), y + sin * (r + 11 * s));
    ctx.lineTo(x + cos * (r + 1.5 * s) - sin * 9 * s, y + sin * (r + 1.5 * s) + cos * 9 * s);
    ctx.lineTo(x + cos * (r + 1.5 * s) + sin * 9 * s, y + sin * (r + 1.5 * s) - cos * 9 * s);
    ctx.closePath(); ctx.fill();
    ctx.font = this.fonts.number; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = HUD_TEXT;
    ctx.fillText(String(Math.round(Math.hypot(mark.x - player.x, mark.y - player.y))), x, y + 0.5 * s);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }

  /** A badge that matters slides along the edge until no panel covers it. */
  private freeBadge(at: { x: number; y: number }, r: number, w: number, h: number): { x: number; y: number } {
    const covered = (x: number, y: number) => this.badgeObstacles.some((area) => overlaps({ x: x - r, y: y - r, w: 2 * r, h: 2 * r }, area, 6));
    if (!covered(at.x, at.y)) return at;
    const upright = Math.min(at.x, w - at.x) < Math.min(at.y, h - at.y);
    for (let step = r; step < Math.max(w, h); step += r) for (const way of [step, -step]) {
      const x = upright ? at.x : at.x + way, y = upright ? at.y + way : at.y;
      if (x > 2 * r && x < w - 2 * r && y > 2 * r && y < h - 2 * r && !covered(x, y)) return { x, y };
    }
    return at;
  }

  /** The man a pass would go to, on the edge badge and on the map: a pale ring on a dark one, heavier once the pass is loaded. */
  private receiverRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, s: number, charging: boolean): void {
    const width = (charging || this.hudView.highContrast ? 2.6 : 1.6) * s;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = HUD_SOLID; ctx.lineWidth = width + 2 * s; ctx.stroke();
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = width; ctx.stroke();
  }

  /** The next men of the switch button on badge and map, in the same two forms as on the grass: four pieces for the first, two brackets for the second. */
  private switchArcs(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, s: number, second: boolean): void {
    const width = (this.hudView.highContrast ? 2.6 : 1.7) * s, half = second ? 0.55 : 0.5;
    for (const [color, line, more] of [[HUD_SOLID, width + 1.8 * s, 0.12], ['#81e6ed', width, 0]] as const) {
      ctx.strokeStyle = color; ctx.lineWidth = line;
      for (let piece = 0; piece < (second ? 2 : 4); piece++) {
        const centre = second ? piece * Math.PI : (piece + 0.5) * Math.PI / 2;
        ctx.beginPath(); ctx.arc(x, y, r, centre - half - more, centre + half + more); ctx.stroke();
      }
    }
  }

  private drawMinimap(ctx: CanvasRenderingContext2D, state: VisualState, map: HudRect, u: number): void {
    // On a small phone the map is drawn smaller than the rest; its contents shrink with it.
    const inner = map.w / (1 + 2 * MAP_PADDING / MAP_WIDTH), pad = (map.w - inner) / 2, s = Math.min(u, inner / MAP_WIDTH);
    const x0 = map.x + pad, y0 = map.y + pad, mapW = inner, mapH = map.h - 2 * pad;
    const { safeColors, highContrast } = this.hudView;
    const forward = state.attackDirection > 0;
    this.panel(ctx, map.x, map.y, map.w, map.h, 6 * s);

    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, mapW, mapH); ctx.clip();
    // What the camera sees, as a lighter patch under the players.
    const view = groundView(this.camera, this.viewCorners);
    ctx.beginPath();
    for (let corner = 0; corner < 4; corner++) {
      const x = x0 + (view[corner * 2] + FIELD_LENGTH / 2) / FIELD_LENGTH * mapW, y = y0 + (view[corner * 2 + 1] + FIELD_WIDTH / 2) / FIELD_WIDTH * mapH;
      if (corner) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(243,246,236,.1)'; ctx.fill();
    ctx.strokeStyle = 'rgba(243,246,236,.35)'; ctx.lineWidth = s; ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = highContrast ? 'rgba(243,246,236,.75)' : 'rgba(243,246,236,.3)'; ctx.lineWidth = s;
    ctx.beginPath();
    ctx.rect(x0, y0, mapW, mapH);
    ctx.moveTo(x0 + mapW / 2, y0); ctx.lineTo(x0 + mapW / 2, y0 + mapH);
    const circle = 9.15 / FIELD_LENGTH * mapW;
    ctx.moveTo(x0 + mapW / 2 + circle, y0 + mapH / 2); ctx.arc(x0 + mapW / 2, y0 + mapH / 2, circle, 0, Math.PI * 2);
    ctx.stroke();

    let own: PlayerRuntimeSnapshot | null = null;
    for (const p of state.players) {
      if (!p.active) continue;
      if (p.id === state.controlledPlayerId) { own = p; continue; }
      const x = x0 + (forward ? p.x : FIELD_LENGTH - p.x) / FIELD_LENGTH * mapW, y = y0 + p.y / FIELD_WIDTH * mapH;
      if (this.receiver?.id === p.id) this.receiverRing(ctx, x, y, 5 * s, s, this.receiver.charging);
      else if (this.switchIds.includes(p.id)) this.switchArcs(ctx, x, y, 5 * s, s, this.switchIds[1] === p.id);
      this.mapPlayer(ctx, p.side, x, y, 2.7 * s, safeColors, highContrast);
    }
    if (own) {
      const x = x0 + (forward ? own.x : FIELD_LENGTH - own.x) / FIELD_LENGTH * mapW, y = y0 + own.y / FIELD_WIDTH * mapH;
      // A chalk ring with a dark edge around the controlled player, readable on both shirts and on the pitch.
      ctx.beginPath(); ctx.arc(x, y, 6 * s, 0, Math.PI * 2);
      ctx.strokeStyle = HUD_SOLID; ctx.lineWidth = 3.4 * s; ctx.stroke();
      ctx.strokeStyle = HUD_TEXT; ctx.lineWidth = 1.7 * s; ctx.stroke();
      this.mapPlayer(ctx, own.side, x, y, 3.2 * s, safeColors, highContrast);
    }
    // The ball comes last, so nobody covers it.
    ctx.beginPath();
    ctx.arc(x0 + (forward ? state.ball.x : FIELD_LENGTH - state.ball.x) / FIELD_LENGTH * mapW, y0 + state.ball.y / FIELD_WIDTH * mapH, 2.2 * s, 0, Math.PI * 2);
    ctx.strokeStyle = HUD_SOLID; ctx.lineWidth = 2.2 * s; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fill();
  }

  private goalUnder(map: HudRect, state: VisualState, w: number, h: number): boolean {
    const end = Math.sign(state.ball.x - FIELD_LENGTH / 2) * state.attackDirection * FIELD_LENGTH / 2, half = PITCH.goalWidth / 2;
    return this.boxUnder(map, [[end, 0, -half], [end, 0, half], [end, PITCH.goalHeight, -half], [end, PITCH.goalHeight, half]], w, h);
  }

  private manUnder(map: HudRect, state: VisualState, w: number, h: number): boolean {
    const man = state.players.find((player) => player.id === state.controlledPlayerId && player.active);
    if (!man) return false;
    const x = (man.x - FIELD_LENGTH / 2) * state.attackDirection, z = man.y - FIELD_WIDTH / 2;
    return this.boxUnder(map, [[x - 0.4, 0, z], [x + 0.4, 0, z], [x - 0.4, 1.9, z], [x + 0.4, 1.9, z]], w, h);
  }

  private ballUnder(map: HudRect, { ball, attackDirection }: VisualState, w: number, h: number): boolean {
    const x = (ball.x - FIELD_LENGTH / 2) * attackDirection, z = ball.y - FIELD_WIDTH / 2;
    return this.boxUnder(map, [[x - 0.3, ball.z, z], [x + 0.3, ball.z + 0.4, z]], w, h);
  }

  private boxUnder(map: HudRect, corners: readonly (readonly [number, number, number])[], w: number, h: number): boolean {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const [across, height, deep] of corners) {
      const { x, y, z: depth } = this.tagPoint.set(across, height, deep).project(this.camera);
      if (depth > 1) return false;
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, -y); bottom = Math.max(bottom, -y);
    }
    return overlaps({ x: (left + 1) / 2 * w, y: (top + 1) / 2 * h, w: (right - left) / 2 * w, h: (bottom - top) / 2 * h }, map);
  }

  /** One player on the map: a dot, or with safe colours a circle for the home side and a diamond for the away side. */
  private mapPlayer(ctx: CanvasRenderingContext2D, side: 'home' | 'away', x: number, y: number, r: number, safe: boolean, contrast: boolean): void {
    const dot = this.mapDots[side];
    ctx.beginPath();
    if (safe && side === 'away') {
      const d = r * 1.4;
      ctx.moveTo(x, y - d); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d); ctx.lineTo(x - d, y); ctx.closePath();
    } else ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = dot.fill; ctx.fill();
    // A shirt close to the panel colour needs a full rim, every other one a faint line.
    ctx.strokeStyle = dot.rim; ctx.lineWidth = r * (dot.weight > 1 ? 0.45 : 0.25);
    ctx.globalAlpha = contrast || dot.weight > 1 ? 1 : 0.6;
    ctx.stroke(); ctx.globalAlpha = 1;
  }

  /** Bottom left: number in the shirt colour, name, position, stamina and, with a Mythic player on the side, the focus meter. */
  private drawPlayerCard(ctx: CanvasRenderingContext2D, match: ArcadeMatch, state: VisualState, actor: ArcadeActor, card: HudRect, u: number): void {
    const { player, side } = actor, { x, y, w, h } = card, dot = this.mapDots[side];
    const badge = 38 * u, left = x + badge + 10 * u, right = x + w - 10 * u, radius = 6 * u;
    this.panel(ctx, x, y, w, h, radius);
    ctx.fillStyle = dot.fill;
    ctx.beginPath(); ctx.roundRect(x, y, badge, h, [radius, 0, 0, radius]); ctx.fill();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.font = this.fonts.number; ctx.fillStyle = dot.rim;
    ctx.fillText(this.hudInfo.get(player.id)?.label ?? '', x + badge / 2, y + h / 2 + 0.5 * u);
    ctx.textAlign = 'right';
    ctx.font = this.fonts.position; ctx.fillStyle = this.hudView.highContrast ? HUD_TEXT : HUD_DIM;
    ctx.fillText(player.position, right, y + 18 * u);
    const room = right - left - this.textWidth(ctx, player.position) - 6 * u;
    ctx.textAlign = 'left';
    ctx.font = this.fonts.name; ctx.fillStyle = HUD_TEXT;
    if (this.cardName.id !== player.id || this.cardName.room !== room) {
      this.cardName = { id: player.id, room, text: fitText(this.playerNames.get(player.id) ?? '', room, text => ctx.measureText(text).width) };
    }
    ctx.fillText(this.cardName.text, left, y + 18 * u);
    ctx.textBaseline = 'alphabetic';

    let fitness = 100;
    for (const p of state.players) if (p.id === player.id) { fitness = p.fitness; break; }
    const ultimate = match.hasUltimate(side);
    this.staminaBar(ctx, left, y + (ultimate ? 32 : 35) * u, right - left, 5 * u, fitness);
    if (!ultimate) return;
    const share = Math.max(0, Math.min(1, match.focus[side] / ULTIMATE_COST)), top = y + 44 * u, bar = 3 * u, ready = share >= 1;
    const length = ready ? right - left - 12 * u : right - left;
    ctx.fillStyle = HUD_TRACK; ctx.fillRect(left, top, length, bar);
    ctx.fillStyle = HUD_FOCUS; ctx.fillRect(left, top, length * share, bar);
    if (!ready) return;
    // Full: the diamond of the signatures says that the ultimate is ready.
    const cx = right - 4.5 * u, cy = top + bar / 2, d = 4.5 * u;
    ctx.beginPath(); ctx.moveTo(cx, cy - d); ctx.lineTo(cx + d, cy); ctx.lineTo(cx, cy + d); ctx.lineTo(cx - d, cy); ctx.closePath(); ctx.fill();
  }

  private drawHud(match: ArcadeMatch, state: VisualState, replay: boolean): void {
    const ctx = this.hudContext;
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.hud.width, this.hud.height);
    if (this.hudView.quiet) return;
    // Everything below is drawn in CSS pixels.
    const w = this.width, h = this.height, ratio = this.hud.width / w;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const layout = this.layoutHud(), s = layout.unit;
    // The walk-on shows the name plates and nothing of the match HUD.
    if (this.intro) { this.drawNamePlates(ctx, state, w, h, s); return; }
    if (this.touchline?.showing) return;
    const english = typeof document !== 'undefined' && document.documentElement.lang === 'en';
    if (replay && !this.celebration) {
      // Cinema bars mark the replay unmistakably; map and player card belong to the live picture.
      const bar = h * REPLAY_BAR, { x, y } = layout.replay;
      ctx.fillStyle = 'rgba(0,0,0,.82)';
      ctx.fillRect(0, 0, w, bar); ctx.fillRect(0, h - bar, w, bar);
      ctx.fillStyle = HUD_WARN;
      ctx.beginPath(); ctx.arc(x + 5 * s, y - 5 * s, 4.5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.font = this.fonts.replay; ctx.fillStyle = HUD_TEXT;
      ctx.lineWidth = 3 * s; ctx.lineJoin = 'round'; ctx.strokeStyle = HUD_OUTLINE;
      const label = english ? 'Replay' : 'Wiederholung';
      ctx.strokeText(label, x + 16 * s, y); ctx.fillText(label, x + 16 * s, y);
      return;
    }
    let selected: ArcadeActor | null = null;
    for (const actor of match.actors) if (actor.player.id === state.controlledPlayerId) { selected = actor; break; }
    // The panels come after the marks on the pitch, so they stay readable.
    if (!replay) {
      if (match.config.controllerMode === 'human') this.drawMateArrows(ctx, match, state, w, h, Math.max(1, s));
      this.drawMarkArrow(ctx, state, w, h, Math.max(1, s));
      if (selected) this.drawPlayerTag(ctx, selected, w, h, s);
    }
    if (layout.map) {
      // Where the map lies over the goal that is played at, the steered man or the ball, it lets them through.
      this.mapAlpha += ((!replay && (this.goalUnder(layout.map, state, w, h) || this.manUnder(layout.map, state, w, h) || this.ballUnder(layout.map, state, w, h)) ? 0.25 : 1) - this.mapAlpha) * 0.12;
      ctx.globalAlpha = this.mapAlpha;
      this.drawMinimap(ctx, state, layout.map, s);
      ctx.globalAlpha = 1;
    }
    if (selected) this.drawPlayerCard(ctx, match, state, selected, layout.card, s);
    const label = replay || this.hudView.named ? undefined : (english ? RESTART_LABELS.en : RESTART_LABELS.de)[match.rule.phase];
    if (label) {
      const { x, y, w: room, h: height } = layout.restart;
      ctx.font = this.fonts.restart;
      const width = Math.min(room, this.textWidth(ctx, label) + 28 * s);
      this.panel(ctx, x + (room - width) / 2, y, width, height, 6 * s);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = HUD_TEXT; ctx.fillText(label, x + room / 2, y + height / 2 + 0.5 * s);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    }
  }

  private drawRecoveryMessage(): void {
    const ctx = this.hudContext;
    if (!ctx) return;
    const ratio = this.hud.width / this.width;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.fillStyle = 'rgba(7,20,27,.88)'; ctx.fillRect(0, 0, this.width, this.height);
    ctx.fillStyle = HUD_TEXT; ctx.textAlign = 'center'; ctx.font = `600 20px ${HUD_FONT}`;
    ctx.fillText(document.documentElement.lang === 'en' ? 'Restoring graphics …' : 'Grafik wird wiederhergestellt …', this.width / 2, this.height / 2);
    ctx.textAlign = 'left';
  }

  private drillMarkers: DrillMarkers | null = null;
  private markers: readonly DrillMarker[] = [];

  /** What a challenge or a lesson marks on the pitch. */
  setMarkers(markers: readonly DrillMarker[]): void {
    this.markers = markers;
    if (!markers.length && !this.drillMarkers) return;
    (this.drillMarkers ??= new DrillMarkers(this.scene)).update(markers, this.lastDirection);
  }

  /** Size, colours and minimap corner of the HUD; `quiet` clears it while a menu lies over the match. */
  setHud(options: HudViewOptions): void {
    this.hudView = { ...options };
    this.layout = null;
    this.updateMapDots();
    this.lastHud = -1;
    if (this.contextLost) { this.drawRecoveryMessage(); return; }
    if (!options.quiet) return;
    this.hudContext?.setTransform(1, 0, 0, 1, 0, 0);
    this.hudContext?.clearRect(0, 0, this.hud.width, this.hud.height);
  }

  /** One step down after a stalled frame burst instead of dropping straight to the lowest profile. */
  stepDownQuality(): void {
    if (!this.adaptive || this.quality === 'low' || this.qualityCooldown > 0) return;
    this.setQuality(this.quality === 'high' ? 'balanced' : 'low');
    this.qualityCooldown = 8;
    this.stableSamples = 0;
    this.downgrades++;
  }

  private adaptQuality(dt: number): void {
    if (!this.adaptive) return;
    this.qualityCooldown -= dt;
    this.sampleFrames++;
    this.sampleTime += dt;
    if (this.sampleFrames < 150) return;
    const outcome = decideQuality({
      average: this.sampleTime / this.sampleFrames, gpuMs: this.gpuTimer?.ms ?? null, quality: this.quality, ceiling: this.ceilingQuality,
      cooldown: this.qualityCooldown, stable: this.stableSamples, downgrades: this.downgrades, software: this.software,
    });
    this.stableSamples = outcome.stable;
    // Still too slow on the lowest profile: from here on only the men close to the camera get the middle model.
    if (this.quality === 'low' && !this.software && this.sampleTime / this.sampleFrames > 1.25 / Math.min(50, this.prefs.frameCap || 50)) this.sparse = true;
    if (outcome.action === 'down') this.stepDownQuality();
    else if (outcome.action === 'up') {
      this.setQuality(this.quality === 'low' ? 'balanced' : 'high');
      this.qualityCooldown = 12;
      this.stableSamples = 0;
    }
    this.sampleTime = 0;
    this.sampleFrames = 0;
  }
}

/** On a device that cannot keep up a figure counts as so much smaller for its level of detail. */
const SPARSE_SHARE = 0.4;
/** Team-mates farther from the ball than this (metres) get no marker at the edge of the picture. */
export const MATE_ARROW_RANGE = 40;
const VIEW_POINT = new THREE.Vector3();
const VIEW_SIGNS = [-1, -1, 1, -1, 1, 1, -1, 1];

/**
 * Where a point outside the picture is marked on its edge. Takes normalized device coordinates (-1 to 1, y up) and whether the
 * point lies behind the camera; returns the spot on the border in the same coordinates and the direction towards the point,
 * or null when the point is in the picture.
 */
export function edgeMarker(x: number, y: number, behind: boolean): { x: number; y: number; angle: number } | null {
  // A point behind the camera projects mirrored through the centre.
  if (behind) { x = -x; y = -y; }
  const reach = Math.max(Math.abs(x), Math.abs(y));
  if (!behind && reach <= 1) return null;
  if (reach < 1e-6) return { x: 0, y: -1, angle: -Math.PI / 2 };
  return { x: x / reach, y: y / reach, angle: Math.atan2(y, x) };
}

/**
 * The patch of grass the camera sees: scene x and z where the four corners of the picture meet the ground, in the order bottom
 * left, bottom right, top right, top left. A corner that looks above the horizon is pushed far out along its direction.
 */
export function groundView(camera: THREE.Camera, out = new Float32Array(8)): Float32Array {
  const eye = camera.position;
  for (let corner = 0; corner < 4; corner++) {
    VIEW_POINT.set(VIEW_SIGNS[corner * 2], VIEW_SIGNS[corner * 2 + 1], 0.5).unproject(camera).sub(eye).normalize();
    const reach = VIEW_POINT.y < -1e-4 ? Math.min(400, -eye.y / VIEW_POINT.y) : 400;
    out[corner * 2] = eye.x + VIEW_POINT.x * reach;
    out[corner * 2 + 1] = eye.z + VIEW_POINT.z * reach;
  }
  return out;
}

/** Gradient dome: zenith colour overhead fading to the horizon (and fog) colour. */
function createSkyDome(zenith: string, horizon: string, radius = 280): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(radius, 24, 12);
  const top = new THREE.Color(zenith), bottom = new THREE.Color(horizon), colour = new THREE.Color();
  const pos = geometry.getAttribute('position');
  const colours: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp(pos.getY(i) / radius, 0, 1);
    colour.copy(bottom).lerp(top, Math.pow(t, 0.6));
    colours.push(colour.r, colour.g, colour.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const dome = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.renderOrder = -1;
  return dome;
}

/**
 * Brightness of a lightning flash (0 to 1) at renderer time `seconds`: one bolt in every nine-second window, at a fixed
 * offset per window, flickering for half a second. Pure, so the same time always gives the same light.
 */
export function lightningFlash(seconds: number): number {
  const window = Math.floor(seconds / 9);
  const age = seconds - (window * 9 + 1 + (hash32(`bolt-${window}`) % 100) * 0.06);
  if (age < 0 || age >= 0.5) return 0;
  return Math.max(0, 1 - age / 0.5) * (age < 0.12 ? 1 : 0.55 + 0.45 * Math.sin(age * 60));
}

/** A soft round dot for confetti and snow, so they are not hard squares. */
function createSoftDot(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.55, 'rgba(255,255,255,0.85)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
  }
  return new THREE.CanvasTexture(canvas);
}

/** A distant city silhouette beyond the stands. */
function createSkyline(horizon: string, seed: number): THREE.InstancedMesh {
  const count = 46;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(horizon).multiplyScalar(0.55), fog: true }), count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const n = hash32(`${seed}|skyline|${i}`);
    const angle = i / count * Math.PI * 2;
    const radius = 125 + n % 30;
    const height = 8 + (n >>> 5) % 28;
    dummy.position.set(Math.cos(angle) * radius, height / 2 - 1, Math.sin(angle) * radius * 0.8);
    dummy.scale.set(6 + (n >>> 10) % 10, height, 6 + (n >>> 14) % 8);
    dummy.lookAt(0, height / 2, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  return mesh;
}

/** Fine tiled height noise gives the turf light-dependent texture. */
let grassBump: THREE.CanvasTexture | null = null;
function createGrassBump(): THREE.CanvasTexture {
  if (grassBump) return grassBump;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const n = hash32(`bump|${i}`);
    ctx.fillStyle = `rgba(${n % 2 ? 255 : 0},${n % 2 ? 255 : 0},${n % 2 ? 255 : 0},.18)`;
    ctx.fillRect(n % 256, (n >>> 8) % 256, 1, 2 + (n >>> 16) % 3);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(42, 27);
  return grassBump = texture;
}

/** All pitch markings merged into one flat mesh (sim coordinates: x 0..105, y 0..68). */
function createPitchMarkings(width = 0.12): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const place = (geometry: THREE.BufferGeometry, x: number, y: number) => {
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(x - FIELD_LENGTH / 2, 0, y - FIELD_WIDTH / 2);
    parts.push(geometry.index ? geometry : geometry);
  };
  const line = (ax: number, ay: number, bx: number, by: number) => {
    const length = Math.hypot(bx - ax, by - ay);
    const geometry = new THREE.PlaneGeometry(length + width, width);
    geometry.rotateZ(-Math.atan2(by - ay, bx - ax));
    place(geometry, (ax + bx) / 2, (ay + by) / 2);
  };
  const rect = (x: number, y: number, w: number, h: number) => { line(x, y, x + w, y); line(x + w, y, x + w, y + h); line(x + w, y + h, x, y + h); line(x, y + h, x, y); };
  const arc = (x: number, y: number, r: number, start: number, length: number) => place(new THREE.RingGeometry(r - width / 2, r + width / 2, 72, 1, start, length), x, y);
  const spot = (x: number, y: number) => place(new THREE.CircleGeometry(0.11 + width / 2, 16), x, y);
  const L = FIELD_LENGTH, W = FIELD_WIDTH, mid = W / 2, p = PITCH;
  const boxW = p.penaltyHalfWidth * 2, areaHalf = GOAL_WIDTH / 2 + p.goalAreaDepth;
  rect(0.06, 0.06, L - 0.12, W - 0.12);
  line(L / 2, 0.06, L / 2, W - 0.06);
  arc(L / 2, mid, p.restartDistance, 0, Math.PI * 2); spot(L / 2, mid);
  rect(0.06, mid - p.penaltyHalfWidth, p.penaltyDepth - 0.06, boxW); rect(L - p.penaltyDepth, mid - p.penaltyHalfWidth, p.penaltyDepth - 0.06, boxW);
  rect(0.06, mid - areaHalf, p.goalAreaDepth - 0.06, areaHalf * 2); rect(L - p.goalAreaDepth, mid - areaHalf, p.goalAreaDepth - 0.06, areaHalf * 2);
  spot(p.penaltySpot, mid); spot(L - p.penaltySpot, mid);
  // The penalty arc only exists where the circle reaches beyond the box.
  if (p.restartDistance > p.penaltyDepth - p.penaltySpot) {
    const a = Math.acos((p.penaltyDepth - p.penaltySpot) / p.restartDistance);
    arc(p.penaltySpot, mid, p.restartDistance, -a, 2 * a); arc(L - p.penaltySpot, mid, p.restartDistance, Math.PI - a, 2 * a);
  }
  arc(0, 0, 1, -Math.PI / 2, Math.PI / 2); arc(L, 0, 1, -Math.PI, Math.PI / 2);
  arc(0, W, 1, 0, Math.PI / 2); arc(L, W, 1, Math.PI / 2, Math.PI / 2);
  const merged = mergeGeometries(parts.map(part => part.index ? part.toNonIndexed() : part), false)!;
  parts.forEach(part => part.dispose());
  return merged;
}

/** Net surfaces (roof, sloping back, two sides) with UVs in 18 cm mesh cells. */
function createNetGeometry(x: number, topX: number, backX: number, half: number): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], index: number[] = [];
  const cell = 0.18;
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, su: number, sv: number, slack?: (u: number, v: number) => THREE.Vector3) => {
    const base = positions.length / 3, lu = a.distanceTo(b) / cell, lv = a.distanceTo(d) / cell;
    for (let v = 0; v <= sv; v++) for (let u = 0; u <= su; u++) {
      const top = new THREE.Vector3().lerpVectors(a, b, u / su), bottom = new THREE.Vector3().lerpVectors(d, c, u / su);
      const p = top.lerp(bottom, v / sv);
      if (slack) p.add(slack(u / su, v / sv));
      positions.push(p.x, p.y, p.z); uvs.push(u / su * lu, v / sv * lv);
    }
    for (let v = 0; v < sv; v++) for (let u = 0; u < su; u++) {
      const i = base + v * (su + 1) + u;
      index.push(i, i + 1, i + su + 1, i + 1, i + su + 2, i + su + 1);
    }
  };
  const H = GOAL_HEIGHT;
  const V = (px: number, py: number, pz: number) => new THREE.Vector3(px, py, pz);
  // A hung net is not taut: the roof sags, the back net bellies out and the sides give a little, fixed along their edges.
  const out = Math.sign(backX - x) || 1;
  quad(V(x, H, -half), V(x, H, half), V(topX, H - .08, half), V(topX, H - .08, -half), 14, 2, (u, v) => V(0, -netSlack(u, v, 0.07), 0));
  quad(V(topX, H - .08, -half), V(topX, H - .08, half), V(backX, .06, half), V(backX, .06, -half), 14, 8, (u, v) => V(out * netSlack(u, v, 0.14), 0, 0));
  for (const z of [-half, half]) {
    quad(V(x, H, z), V(topX, H - .08, z), V(backX, .06, z), V(x, .06, z), 4, 8, (u, v) => V(0, 0, Math.sign(z) * netSlack(u, v, 0.06)));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

let sharedNetMaterial: THREE.MeshStandardMaterial | null = null;
function netMaterial(): THREE.MeshStandardMaterial {
  if (sharedNetMaterial) return sharedNetMaterial;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  ctx.strokeStyle = 'rgba(240,246,242,1)'; ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 32, 32);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return sharedNetMaterial = new THREE.MeshStandardMaterial({ map: texture, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, roughness: 0.9 });
}

let sharedGlow: THREE.CanvasTexture | null = null;
function glowTexture(): THREE.CanvasTexture {
  if (sharedGlow) return sharedGlow;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,248,220,1)'); gradient.addColorStop(0.35, 'rgba(255,240,200,.35)'); gradient.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  return sharedGlow = new THREE.CanvasTexture(canvas);
}

function disposeTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    if (mesh.material) for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
      // Shader materials keep their textures in uniforms.
      const uniforms = (material as THREE.ShaderMaterial).uniforms;
      if (uniforms) for (const uniform of Object.values(uniforms)) if (uniform?.value instanceof THREE.Texture) textures.add(uniform.value);
    }
  });
  geometries.forEach(geometry => geometry.dispose());
  textures.forEach(texture => texture.dispose());
  materials.forEach(material => material.dispose());
}
