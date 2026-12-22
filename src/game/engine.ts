import * as THREE from 'three';
import { TractorAudio } from './audio';
import { buildPakistanEnvironment, type EnvironmentRig } from './environment';
import {
  FieldCoverageTracker,
  IMPLEMENT_WORK_WIDTH,
  canAttachImplement,
  createInitialTractorState,
  getImplementWorldPosition,
  shiftGear,
  stepTractorPhysics,
} from './physics';
import { FIELD_ZONES, getFieldAt, groundHeightAt, groundSlopeAlongHeading } from './terrain';
import { createProceduralTextures, type TextureBundle } from './textures';
import { FarmAnimalsManager } from './animals';
import {
  ANIMAL_CATALOG,
  STARTING_CASH_PKR,
  TRAILER_CATALOG,
  VEHICLE_CATALOG,
  findTrailerById,
  findVehicleById,
} from './catalog';
import {
  type SeedDrillRig,
  type TractorRig,
} from './tractor';
import { buildTrailerBySpec, buildVehicleBySpec } from './vehicles';
import type {
  CameraMode,
  ControlInput,
  GamePhase,
  GameSettings,
  Gear,
  HudSnapshot,
  TractorState,
} from './types';

// Pre-allocated scratch helpers (zero GC inside frame loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _lookDesired = new THREE.Vector3();
const _camLookSmooth = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

const _euler = new THREE.Euler();

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vRot: number;
  size: number;
  growRate: number;
  gravity: number;
  kind: 'smoke' | 'dust' | 'clod' | 'leaf';
}

const PARTICLE_POOL_SIZE = 280;
const BEST_TIME_KEY = 'pak_tractor_best_time_v1';
const SETTINGS_KEY = 'pakistan_farm_settings_v1';
const SHOP_KEY = 'pakistan_farm_shop_v1';

const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'ultra',
  timeOfDay: 'golden',
  volume: 0.85,
  steerSensitivity: 1.0,
  showMinimap: true,
  controlStyle: 'wheel',
};

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class FarmingGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private textures!: TextureBundle;
  private env!: EnvironmentRig;
  private tractorRig!: TractorRig;
  private drillRig!: SeedDrillRig;
  private animalsManager = new FarmAnimalsManager();
  private audio = new TractorAudio();
  private isSoftwareGl: boolean;
  private settings: GameSettings = { ...DEFAULT_SETTINGS };

  private cashPkr = STARTING_CASH_PKR;
  private activeVehicleId = 'nh-850';
  private activeTrailerId = 'alqasim-drill';
  private ownedVehicleIds = new Set<string>(['nh-850']);
  private ownedTrailerIds = new Set<string>(['alqasim-drill']);
  private ownedAnimalIds = new Set<string>();

  private phase: GamePhase = 'title';
  private cameraMode: CameraMode = 'chase';
  private state: TractorState = createInitialTractorState();
  private detachedDrillPos = { x: -2.5, z: 14.2, heading: Math.PI * 0.96 };
  private coverage = new FieldCoverageTracker(28, 24);
  private earnedPkr = 0;
  private seedLevel = 100;
  private cruiseControl = false;
  private elapsedPlaySec = 0;
  private bestTimeSec: number | null = null;
  private worldTime = 0;
  private lastTillPaintX = -999;
  private lastTillPaintZ = -999;
  private lastTrackX = -999;
  private lastTrackZ = -999;
  private dirtLevel = 0;
  private deformDirty = false;
  private normalFlushAccum = 0;
  private trauma = 0;
  private orbitYaw = Math.PI * 0.25;
  private orbitPitch = 0.28;
  private pointerDown = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Soft billboard Points pool (smoke & dust clouds) + solid InstancedMesh pool (tumbling soil clods & drifting leaves)
  private particleMesh!: THREE.InstancedMesh;
  private softPoints!: THREE.Points;
  private softPosArr!: Float32Array;
  private softColorArr!: Float32Array;
  private softSizeArr!: Float32Array;
  private softAlphaArr!: Float32Array;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private smokeAccum = 0;
  private dustAccum = 0;
  private leafAccum = 0;

  // Input state
  private keys = new Set<string>();
  private touchInput: ControlInput = { throttle: 0, brake: 0, steer: 0 };

  // Loop & lifecycle
  private frameId = 0;
  private lastFrameMs = 0;
  private hudAccum = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundVisibility: () => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: () => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    autostart: boolean,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();

    try {
      const saved = window.localStorage.getItem(BEST_TIME_KEY);
      if (saved) this.bestTimeSec = Number(saved) || null;
      const savedSettings = window.localStorage.getItem(SETTINGS_KEY);
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings) as Partial<GameSettings>;
        this.settings = {
          ...DEFAULT_SETTINGS,
          ...parsed,
          volume:
            typeof parsed.volume === 'number'
              ? Math.max(0, Math.min(1, parsed.volume))
              : DEFAULT_SETTINGS.volume,
          steerSensitivity:
            typeof parsed.steerSensitivity === 'number'
              ? Math.max(0.6, Math.min(1.6, parsed.steerSensitivity))
              : DEFAULT_SETTINGS.steerSensitivity,
          controlStyle: parsed.controlStyle === 'buttons' ? 'buttons' : 'wheel',
        };
      }
      const savedShop = window.localStorage.getItem(SHOP_KEY);
      if (savedShop) {
        const parsedShop = JSON.parse(savedShop) as {
          cashPkr?: number;
          activeVehicleId?: string;
          activeTrailerId?: string;
          ownedVehicleIds?: string[];
          ownedTrailerIds?: string[];
          ownedAnimalIds?: string[];
        };
        if (typeof parsedShop.cashPkr === 'number') this.cashPkr = parsedShop.cashPkr;
        if (parsedShop.activeVehicleId) this.activeVehicleId = parsedShop.activeVehicleId;
        if (parsedShop.activeTrailerId) this.activeTrailerId = parsedShop.activeTrailerId;
        if (Array.isArray(parsedShop.ownedVehicleIds)) {
          this.ownedVehicleIds = new Set(['nh-850', ...parsedShop.ownedVehicleIds]);
        }
        if (Array.isArray(parsedShop.ownedTrailerIds)) {
          this.ownedTrailerIds = new Set(['alqasim-drill', ...parsedShop.ownedTrailerIds]);
        }
        if (Array.isArray(parsedShop.ownedAnimalIds)) {
          this.ownedAnimalIds = new Set(parsedShop.ownedAnimalIds);
        }
      }
    } catch {
      // ignore storage errors
    }

    this.initScene();
    this.applySettings();

    if (autostart) {
      this.phase = 'playing';
      document.body.dataset.state = 'playing';
    } else {
      this.phase = 'title';
      document.body.dataset.state = 'title';
    }

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = () => {
      this.keys.clear();
      this.touchInput.throttle = 0;
      this.touchInput.brake = 0;
      this.touchInput.steer = 0;
    };
    this.boundVisibility = () => {
      if (document.hidden) {
        this.keys.clear();
        this.touchInput.throttle = 0;
        this.touchInput.brake = 0;
        this.touchInput.steer = 0;
      }
    };
    this.boundPointerDown = (e: PointerEvent) => {
      if (e.target === this.renderer.domElement) {
        this.pointerDown = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.audio.unlock();
      }
    };
    this.boundPointerMove = (e: PointerEvent) => {
      if (!this.pointerDown) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.orbitYaw -= dx * 0.007;
      this.orbitPitch = Math.max(0.12, Math.min(0.85, this.orbitPitch + dy * 0.005));
    };
    this.boundPointerUp = () => {
      this.pointerDown = false;
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    document.addEventListener('visibilitychange', this.boundVisibility);
    this.renderer.domElement.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.handleResize();

    this.lastFrameMs = performance.now();
    this.emitHud();
    this.tick();
  }

  private initScene(): void {
    const renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !this.isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    this.container.appendChild(renderer.domElement);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcfa97e);
    scene.fog = new THREE.FogExp2(0xd4b38b, 0.0042);
    this.scene = scene;

    // RTX-grade Procedural Golden-Hour Outdoor PMREM Environment (reflects blue zenith, warm sun horizon & terracotta earth!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const skyDomeGeo = new THREE.SphereGeometry(20, 24, 16);
    const skyDomeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uZenith: { value: new THREE.Color(0x4c84cc) },
        uHorizon: { value: new THREE.Color(0xf2d09c) },
        uGround: { value: new THREE.Color(0x6e4a2c) },
        uSunDir: { value: new THREE.Vector3(-0.62, 0.42, 0.66).normalize() },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunDir;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.58))
            : mix(uHorizon * 0.72, uGround, pow(clamp(-h, 0.0, 1.0), 0.42));
          float sun = pow(max(dot(normalize(vDir), uSunDir), 0.0), 36.0);
          col += vec3(1.8, 1.35, 0.72) * sun;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    envScene.add(new THREE.Mesh(skyDomeGeo, skyDomeMat));
    scene.environment = pmrem.fromScene(envScene, 0.02).texture;
    skyDomeGeo.dispose();
    skyDomeMat.dispose();
    pmrem.dispose();

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const camera = new THREE.PerspectiveCamera(52, width / height, 0.25, 450);
    camera.position.set(-7.2, 2.75, 4.2);
    camera.lookAt(-2.5, 1.65, 12.2);
    this.camera = camera;

    // Generate procedural PBR textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // Build Pakistani terraced hillside village & dynamic soil shader terrain
    this.env = buildPakistanEnvironment(this.textures, this.isSoftwareGl);
    scene.add(this.env.group);

    // Warm golden sunlight key light + deeper cool sky / warm ochre ground HemisphereLight fill
    const sunLight = new THREE.DirectionalLight(0xffd896, 3.45);
    sunLight.position.copy(this.env.sunDirection).multiplyScalar(75);
    sunLight.castShadow = !this.isSoftwareGl;
    sunLight.shadow.mapSize.set(2048, 2048);
    const d = 28;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 160;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.022;
    scene.add(sunLight);
    scene.add(sunLight.target);
    this.sunLight = sunLight;

    const hemiLight = new THREE.HemisphereLight(0x7fb4f2, 0x744724, 0.58);
    scene.add(hemiLight);
    this.hemiLight = hemiLight;

    // Subtle cool sky rim backlight accentuating metal silhouettes, tire lugs & leaf sprays
    const rimLight = new THREE.DirectionalLight(0xd2e6ff, 0.58);
    rimLight.position.set(-40, 22, -35);
    scene.add(rimLight);
    this.rimLight = rimLight;

    // Build active vehicle (default New Holland NH 850) + active trailer/implement + farm animals
    const activeV = findVehicleById(this.activeVehicleId);
    const activeT = findTrailerById(this.activeTrailerId);
    this.tractorRig = buildVehicleBySpec(activeV, this.textures);
    scene.add(this.tractorRig.root);

    this.drillRig = buildTrailerBySpec(activeT, this.textures);
    this.drillRig.root.visible = activeV.canPullTrailer;
    scene.add(this.drillRig.root);

    if (!activeV.canPullTrailer) {
      this.state.implementAttached = false;
      this.state.implementLowered = false;
    }

    scene.add(this.animalsManager.group);
    this.animalsManager.syncOwnedPacks(ANIMAL_CATALOG, this.ownedAnimalIds);

    // Initialize zero-GC dual particle system:
    // (a) solid InstancedMesh for tumbling dark soil clods & drifting neem leaves
    const pGeo = new THREE.DodecahedronGeometry(0.16, 0);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_POOL_SIZE);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    // (b) soft radial-gradient billboard Points shader for velvety dust plumes & diesel exhaust smoke
    this.softPosArr = new Float32Array(PARTICLE_POOL_SIZE * 3);
    this.softColorArr = new Float32Array(PARTICLE_POOL_SIZE * 3);
    this.softSizeArr = new Float32Array(PARTICLE_POOL_SIZE);
    this.softAlphaArr = new Float32Array(PARTICLE_POOL_SIZE);

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vRot: 0,
        size: 0.1,
        growRate: 0,
        gravity: 0,
        kind: 'dust',
      });
      _scale.set(0, 0, 0);
      _mat4.compose(_vec3A.set(0, -50, 0), _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
      this.softPosArr[i * 3 + 1] = -50;
      this.softAlphaArr[i] = 0;
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    scene.add(this.particleMesh);

    const softGeo = new THREE.BufferGeometry();
    softGeo.setAttribute('position', new THREE.BufferAttribute(this.softPosArr, 3));
    softGeo.setAttribute('aColor', new THREE.BufferAttribute(this.softColorArr, 3));
    softGeo.setAttribute('aSize', new THREE.BufferAttribute(this.softSizeArr, 1));
    softGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.softAlphaArr, 1));

    const softMat = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: this.textures.particleSoftMap },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aAlpha;
        attribute vec3 aColor;
        varying float vAlpha;
        varying vec3 vColor;
        void main() {
          vAlpha = aAlpha;
          vColor = aColor;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * (340.0 / max(1.0, -mvPos.z)), 0.0, 140.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        varying float vAlpha;
        varying vec3 vColor;
        void main() {
          if (vAlpha <= 0.01) discard;
          vec4 tex = texture2D(uTex, gl_PointCoord);
          float alpha = tex.a * vAlpha;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(vColor * tex.rgb, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
    });
    this.softPoints = new THREE.Points(softGeo, softMat);
    this.softPoints.frustumCulled = false;
    scene.add(this.softPoints);

    this.syncTransforms();
    _camLookSmooth.set(this.state.x, this.state.y + 1.5, this.state.z);

    if (!this.isSoftwareGl) {
      renderer.compile(scene, camera);
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    // Slightly widen FOV on narrow portrait mobile screens so tractor & field stay clearly framed
    this.camera.fov = w / h < 0.85 ? 64 : 52;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.setPhase('playing');
      }
      return;
    }

    if (this.phase !== 'playing') return;

    this.audio.unlock();
    this.keys.add(code);

    if (e.repeat) return;

    if (code === 'KeyE') {
      this.toggleImplementLower();
    } else if (code === 'KeyQ') {
      this.toggleImplementHitch();
    } else if (code === 'KeyC') {
      this.cycleCamera();
    } else if (code === 'KeyL') {
      this.toggleHeadlights();
    } else if (code === 'KeyB' || code === 'KeyH') {
      this.honkHorn();
    } else if (code === 'KeyM') {
      this.toggleMute();
    } else if (code === 'KeyK') {
      this.toggleCruiseControl();
    } else if (code === 'KeyR' || code === 'Equal' || code === 'NumpadAdd') {
      this.shiftGearBy(1);
    } else if (code === 'KeyF' || code === 'Minus' || code === 'NumpadSubtract') {
      this.shiftGearBy(-1);
    } else if (code === 'Digit1') {
      this.setGear(1);
    } else if (code === 'Digit2') {
      this.setGear(2);
    } else if (code === 'Digit3') {
      this.setGear(3);
    } else if (code === 'Digit4') {
      this.setGear(4);
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    document.body.dataset.state = phase === 'victory' ? 'gameover' : phase;
    if (phase === 'playing') {
      this.keys.clear();
      this.audio.unlock();
    }
    this.emitHud();
  }

  public startGame(): void {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.audio.unlock();
    this.setPhase('playing');
  }

  public restartGame(): void {
    this.state = createInitialTractorState();
    this.detachedDrillPos = { x: -2.5, z: 14.2, heading: Math.PI * 0.96 };
    this.coverage.reset();
    this.env.clearTillMap();
    this.earnedPkr = 0;
    this.seedLevel = 100;
    this.cruiseControl = false;
    this.elapsedPlaySec = 0;
    this.lastTillPaintX = -999;
    this.lastTillPaintZ = -999;
    this.lastTrackX = -999;
    this.lastTrackZ = -999;
    this.dirtLevel = 0;
    this.deformDirty = false;
    this.normalFlushAccum = 0;
    this.tractorRig.setDirtLevel(0);
    this.drillRig.setDirtLevel(0);
    this.keys.clear();
    this.touchInput = { throttle: 0, brake: 0, steer: 0 };
    this.syncTransforms();
    this.setPhase('playing');
  }

  public resetTractorPosition(): void {
    const fresh = createInitialTractorState();
    this.state.x = fresh.x;
    this.state.y = fresh.y;
    this.state.z = fresh.z;
    this.state.heading = fresh.heading;
    this.state.speed = 0;
    this.state.steerAngle = 0;
    this.state.pitch = 0;
    this.state.roll = 0;
    this.state.pitchVel = 0;
    this.state.rollVel = 0;
    this.state.implementLowered = false;
    this.state.implementAttached = true;
    this.cruiseControl = false;
    this.syncTransforms();
    this.emitHud();
  }

  public refuelAndRefill(): void {
    this.audio.unlock();
    this.state.fuel = 100;
    this.seedLevel = 100;
    this.audio.playHydraulicHiss();
    this.emitHud();
  }

  public toggleCruiseControl(): void {
    this.audio.unlock();
    this.cruiseControl = !this.cruiseControl;
    this.emitHud();
  }

  private saveShopState(): void {
    try {
      window.localStorage.setItem(
        SHOP_KEY,
        JSON.stringify({
          cashPkr: this.cashPkr,
          activeVehicleId: this.activeVehicleId,
          activeTrailerId: this.activeTrailerId,
          ownedVehicleIds: Array.from(this.ownedVehicleIds),
          ownedTrailerIds: Array.from(this.ownedTrailerIds),
          ownedAnimalIds: Array.from(this.ownedAnimalIds),
        }),
      );
    } catch {
      // ignore storage errors
    }
  }

  public buyOrSelectVehicle(id: string): void {
    const spec = VEHICLE_CATALOG.find((v) => v.id === id);
    if (!spec) return;
    this.audio.unlock();
    if (!this.ownedVehicleIds.has(id)) {
      if (this.cashPkr < spec.pricePkr) return;
      this.cashPkr -= spec.pricePkr;
      this.ownedVehicleIds.add(id);
    }
    if (this.activeVehicleId !== id) {
      this.scene.remove(this.tractorRig.root);
      this.tractorRig.dispose();
      this.activeVehicleId = id;
      this.tractorRig = buildVehicleBySpec(spec, this.textures);
      this.scene.add(this.tractorRig.root);
      this.state.speed = 0;
      this.state.implementLowered = false;
      this.state.implementAttached = spec.canPullTrailer;
      this.drillRig.root.visible = spec.canPullTrailer;
      this.applySettings();
      this.syncTransforms();
      this.audio.playHydraulicHiss();
    }
    this.saveShopState();
    this.emitHud();
  }

  public buyOrSelectTrailer(id: string): void {
    const spec = TRAILER_CATALOG.find((t) => t.id === id);
    if (!spec) return;
    this.audio.unlock();
    if (!this.ownedTrailerIds.has(id)) {
      if (this.cashPkr < spec.pricePkr) return;
      this.cashPkr -= spec.pricePkr;
      this.ownedTrailerIds.add(id);
    }
    this.scene.remove(this.drillRig.root);
    this.drillRig.dispose();
    this.activeTrailerId = id;
    this.drillRig = buildTrailerBySpec(spec, this.textures);
    const activeV = findVehicleById(this.activeVehicleId);
    this.drillRig.root.visible = activeV.canPullTrailer;
    this.scene.add(this.drillRig.root);
    if (activeV.canPullTrailer) {
      this.state.implementAttached = true;
    }
    this.syncTransforms();
    this.audio.playHydraulicHiss();
    this.saveShopState();
    this.emitHud();
  }

  public buyAnimalPack(id: string): void {
    const pack = ANIMAL_CATALOG.find((a) => a.id === id);
    if (!pack || this.ownedAnimalIds.has(id)) return;
    this.audio.unlock();
    if (this.cashPkr < pack.pricePkr) return;
    this.cashPkr -= pack.pricePkr;
    this.ownedAnimalIds.add(id);
    this.animalsManager.syncOwnedPacks(ANIMAL_CATALOG, this.ownedAnimalIds);
    this.audio.playHorn();
    this.saveShopState();
    this.emitHud();
  }

  public updateSettings(patch: Partial<GameSettings>): void {
    this.settings = {
      ...this.settings,
      ...patch,
    };
    if (patch.volume !== undefined) {
      this.settings.volume = Math.max(0, Math.min(1, patch.volume));
    }
    if (patch.steerSensitivity !== undefined) {
      this.settings.steerSensitivity = Math.max(0.6, Math.min(1.6, patch.steerSensitivity));
    }
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore storage errors
    }
    this.applySettings();
    this.emitHud();
  }

  private applySettings(): void {
    const { graphics, timeOfDay, volume } = this.settings;
    this.audio.setVolume(volume);

    if (!this.isSoftwareGl) {
      const targetPr =
        graphics === 'low'
          ? 0.85
          : graphics === 'medium'
            ? 1.0
            : graphics === 'high'
              ? Math.min(window.devicePixelRatio, 1.5)
              : Math.min(window.devicePixelRatio, 2);
      this.renderer.setPixelRatio(targetPr);
      this.renderer.shadowMap.enabled = graphics !== 'low';
      this.sunLight.castShadow = graphics !== 'low';
    }

    this.env.setVegetationQuality(graphics);
    this.env.setTimeOfDay(timeOfDay);

    const metallicBoost =
      graphics === 'low' ? 0.9 : graphics === 'medium' ? 1.2 : graphics === 'high' ? 1.45 : 1.85;
    this.tractorRig.setMetallicIntensity(metallicBoost);

    // Sync sun, hemi, rim, fog, background & tone mapping with Time of Day
    let sunHex = 0xffd896;
    let sunInt = 3.45;
    let hemiSky = 0x7fb4f2;
    let hemiGnd = 0x744724;
    let hemiInt = 0.58;
    let rimHex = 0xd2e6ff;
    let rimInt = 0.58;
    let fogHex = 0xd4b38b;
    let fogDens = 0.0042;
    let exposure = 0.98;

    if (timeOfDay === 'morning') {
      sunHex = 0xfff0d2;
      sunInt = 3.1;
      hemiSky = 0x99ccff;
      hemiGnd = 0x6f5a3f;
      hemiInt = 0.68;
      rimHex = 0xdceeff;
      rimInt = 0.55;
      fogHex = 0xdce0da;
      fogDens = 0.0052;
      exposure = 0.96;
    } else if (timeOfDay === 'noon') {
      sunHex = 0xfff8eb;
      sunInt = 3.6;
      hemiSky = 0x8ac4ff;
      hemiGnd = 0x82623c;
      hemiInt = 0.78;
      rimHex = 0xe4f0ff;
      rimInt = 0.48;
      fogHex = 0xd8d3c8;
      fogDens = 0.0032;
      exposure = 0.94;
    } else if (timeOfDay === 'sunset') {
      sunHex = 0xff8e4e;
      sunInt = 3.35;
      hemiSky = 0x5c6ea8;
      hemiGnd = 0x592d18;
      hemiInt = 0.48;
      rimHex = 0xffb388;
      rimInt = 0.65;
      fogHex = 0xc47e5c;
      fogDens = 0.005;
      exposure = 1.04;
    }

    if (graphics === 'ultra') {
      sunInt *= 1.06;
      rimInt *= 1.18;
      exposure = Math.min(1.08, exposure + 0.03);
    }

    this.sunLight.position.copy(this.env.sunDirection).multiplyScalar(75);
    this.sunLight.color.setHex(sunHex);
    this.sunLight.intensity = sunInt;
    this.hemiLight.color.setHex(hemiSky);
    this.hemiLight.groundColor.setHex(hemiGnd);
    this.hemiLight.intensity = hemiInt;
    this.rimLight.color.setHex(rimHex);
    this.rimLight.intensity = rimInt;

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(fogHex);
      this.scene.fog.density = fogDens;
    }
    this.scene.background = new THREE.Color(fogHex);
    this.renderer.toneMappingExposure = exposure;
  }

  public setTouchThrottle(val: number): void {
    this.audio.unlock();
    this.touchInput.throttle = Math.max(0, Math.min(1, val));
  }

  public setTouchBrake(val: number): void {
    this.audio.unlock();
    this.touchInput.brake = Math.max(0, Math.min(1, val));
  }

  public setTouchSteer(val: number): void {
    this.touchInput.steer = Math.max(-1, Math.min(1, val));
  }

  public toggleImplementLower(): void {
    if (!this.state.implementAttached) return;
    this.audio.unlock();
    this.state.implementLowered = !this.state.implementLowered;
    this.audio.playHydraulicHiss();
    this.emitHud();
  }

  public toggleImplementHitch(): void {
    this.audio.unlock();
    if (this.state.implementAttached) {
      const pos = getImplementWorldPosition(this.state);
      this.detachedDrillPos = { x: pos.x, z: pos.z, heading: this.state.heading };
      this.state.implementAttached = false;
      this.state.implementLowered = false;
      this.audio.playHydraulicHiss();
      this.trauma = Math.min(1, this.trauma + 0.18);
    } else if (canAttachImplement(this.state, this.detachedDrillPos)) {
      this.state.implementAttached = true;
      this.state.implementLowered = false;
      this.audio.playHydraulicHiss();
      this.trauma = Math.min(1, this.trauma + 0.25);
    }
    this.emitHud();
  }

  public shiftGearBy(delta: 1 | -1): void {
    this.state.gear = shiftGear(this.state.gear, delta);
    this.emitHud();
  }

  public setGear(g: Gear): void {
    this.state.gear = g;
    this.emitHud();
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'side', 'hood', 'orbit'];
    const nextIdx = (order.indexOf(this.cameraMode) + 1) % order.length;
    this.cameraMode = order[nextIdx];
    this.emitHud();
  }

  public toggleHeadlights(): void {
    this.state.headlightsOn = !this.state.headlightsOn;
    const emissiveInt = this.state.headlightsOn ? 1.65 : 0.0;
    this.tractorRig.headlightMeshes.forEach((m) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = emissiveInt;
    });
    this.tractorRig.headlightSpots.forEach((s) => {
      s.intensity = this.state.headlightsOn ? 6.0 : 0.0;
    });
    this.emitHud();
  }

  public honkHorn(): void {
    this.audio.unlock();
    this.audio.playHorn();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  private getEffectiveInput(): ControlInput {
    let throttle = this.touchInput.throttle;
    let brake = this.touchInput.brake;
    let steer = this.touchInput.steer;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle = Math.max(throttle, 1);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) brake = Math.max(brake, 1);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer = Math.max(-1, steer - 1);
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer = Math.min(1, steer + 1);

    if (brake > 0.1 && this.cruiseControl) {
      this.cruiseControl = false;
    }
    if (this.cruiseControl && throttle < 0.65) {
      throttle = 0.65;
    }

    steer = Math.max(-1, Math.min(1, steer * this.settings.steerSensitivity));

    return { throttle, brake, steer };
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    growRate: number,
    gravity: number,
    maxLife: number,
    kind: ParticleSlot['kind'],
  ): void {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.rx = Math.random() * Math.PI * 2;
    slot.ry = Math.random() * Math.PI * 2;
    slot.rz = Math.random() * Math.PI * 2;
    slot.vRot = kind === 'clod' ? 6 + Math.random() * 6 : kind === 'leaf' ? 2.4 + Math.random() * 2.2 : 0.8;
    slot.size = size;
    slot.growRate = growRate;
    slot.gravity = gravity;
    slot.kind = kind;
  }

  private updateParticles(dt: number): void {
    const s = this.state;
    const sinH = Math.sin(s.heading);
    const cosH = Math.cos(s.heading);

    // 1. Tall vertical black exhaust pipe puffs (idles softly, thick dark diesel smoke under load)
    this.smokeAccum += dt * (this.phase === 'playing' ? 5 + s.engineLoad * 15 : 4);
    while (this.smokeAccum >= 1) {
      this.smokeAccum -= 1;
      this.tractorRig.exhaustTipWorld.getWorldPosition(_vec3A);
      const darkMix = s.engineLoad > 0.5 ? 0.35 : 0.15;
      this.spawnParticle(
        _vec3A.x,
        _vec3A.y,
        _vec3A.z,
        (Math.random() - 0.5) * 0.42 + sinH * (s.speed * 0.16),
        1.75 + s.engineLoad * 1.55 + Math.random() * 0.55,
        (Math.random() - 0.5) * 0.42 + cosH * (s.speed * 0.16),
        0.19 + darkMix * 0.22,
        0.92,
        -0.45,
        1.05 + Math.random() * 0.45,
        'smoke',
      );
    }

    // 2. Ambient sunlit drifting neem/acacia leaves around the tractor & fields
    this.leafAccum += dt * 2.4;
    while (this.leafAccum >= 1) {
      this.leafAccum -= 1;
      this.spawnParticle(
        s.x + (Math.random() - 0.5) * 26,
        s.y + 4.0 + Math.random() * 4.5,
        s.z + (Math.random() - 0.5) * 26,
        0.85 + Math.random() * 0.6,
        -0.55 - Math.random() * 0.35,
        (Math.random() - 0.5) * 0.65,
        0.26 + Math.random() * 0.14,
        0.0,
        0.0,
        4.2 + Math.random() * 2.0,
        'leaf',
      );
    }

    // 3. Heavy twin rear-tire dust rooster-tails & spinning blue rotavator tumbling soil clod bursts
    const movingFast = Math.abs(s.speed) > 0.55;
    if (this.phase === 'playing' && (movingFast || s.tillingActive)) {
      this.dustAccum += dt * (s.tillingActive ? 34 : 16);
      while (this.dustAccum >= 1) {
        this.dustAccum -= 1;
        if (s.tillingActive) {
          const rPick = Math.random();
          const anchor =
            rPick < 0.33
              ? this.drillRig.soilEmitLeft
              : rPick < 0.66
                ? this.drillRig.soilEmitCenter
                : this.drillRig.soilEmitRight;
          anchor.getWorldPosition(_vec3A);
          // Heavy tumbling dark moist soil clod flung backwards & up by J-blades
          this.spawnParticle(
            _vec3A.x + (Math.random() - 0.5) * 0.58,
            _vec3A.y,
            _vec3A.z,
            (Math.random() - 0.5) * 2.1 - sinH * (1.4 + Math.abs(s.speed) * 0.25),
            1.9 + Math.random() * 2.0,
            (Math.random() - 0.5) * 2.1 - cosH * (1.4 + Math.abs(s.speed) * 0.25),
            0.24 + Math.random() * 0.22,
            0.08,
            8.8,
            0.62 + Math.random() * 0.28,
            'clod',
          );
          // Billowing golden-ochre field dust cloud behind the seed drill
          this.spawnParticle(
            _vec3A.x + (Math.random() - 0.5) * 1.9,
            _vec3A.y + 0.25,
            _vec3A.z,
            (Math.random() - 0.5) * 1.0 - sinH * 0.4,
            0.85 + Math.random() * 0.78,
            (Math.random() - 0.5) * 1.0 - cosH * 0.4,
            0.62,
            1.55,
            0.18,
            1.28,
            'dust',
          );
        }
        // Twin rear-tire rooster-tail dust plumes (always active when rolling)
        if (movingFast) {
          const side = Math.random() > 0.5 ? 1.02 : -1.02;
          const rx = s.x + cosH * side - sinH * 0.80;
          const rz = s.z - sinH * side - cosH * 0.80;
          this.spawnParticle(
            rx + (Math.random() - 0.5) * 0.22,
            groundHeightAt(rx, rz) + 0.16,
            rz + (Math.random() - 0.5) * 0.22,
            (Math.random() - 0.5) * 0.8 - sinH * (s.speed * 0.18),
            0.55 + Math.random() * 0.55 + Math.abs(s.speed) * 0.06,
            (Math.random() - 0.5) * 0.8 - cosH * (s.speed * 0.18),
            0.34 + Math.min(0.28, Math.abs(s.speed) * 0.03),
            1.15,
            0.12,
            0.92,
            'dust',
          );
          // Occasional dry pebble/soil speck kicked up by chevron lugs
          if (Math.random() < 0.28) {
            this.spawnParticle(
              rx,
              groundHeightAt(rx, rz) + 0.18,
              rz,
              (Math.random() - 0.5) * 1.2 - sinH * (s.speed * 0.35),
              1.1 + Math.random() * 0.9,
              (Math.random() - 0.5) * 1.2 - cosH * (s.speed * 0.35),
              0.14 + Math.random() * 0.1,
              0.0,
              9.0,
              0.45 + Math.random() * 0.18,
              'clod',
            );
          }
        }
      }
    }

    // Update active particle slots into InstancedMesh (solid clods/leaves) & soft billboard Points (smoke/dust)
    let softDirty = false;
    let solidDirty = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        if (p.kind === 'smoke' || p.kind === 'dust') {
          this.softAlphaArr[i] = 0;
          this.softPosArr[i * 3 + 1] = -50;
          softDirty = true;
        } else {
          _scale.set(0, 0, 0);
          _mat4.compose(_vec3A.set(0, -50, 0), _quat, _scale);
          this.particleMesh.setMatrixAt(i, _mat4);
          solidDirty = true;
        }
        continue;
      }
      if (p.kind === 'leaf') {
        // Gentle sinusoidal sway as leaf drifts on breeze
        p.vx += Math.sin(this.worldTime * 2.2 + i) * 0.45 * dt;
        p.vz += Math.cos(this.worldTime * 1.7 + i * 0.7) * 0.35 * dt;
      } else {
        p.vy -= p.gravity * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += p.vRot * dt;
      p.ry += p.vRot * 0.75 * dt;
      p.rz += p.vRot * 0.5 * dt;

      const t = p.life / p.maxLife;
      if (p.kind === 'smoke' || p.kind === 'dust') {
        const sc = p.size * (1 + t * p.growRate * 1.25) * 3.1;
        const fadeIn = Math.min(1, t * 6.0);
        const fadeOut = Math.pow(1 - t, 1.35);
        this.softPosArr[i * 3] = p.x;
        this.softPosArr[i * 3 + 1] = p.y;
        this.softPosArr[i * 3 + 2] = p.z;
        this.softSizeArr[i] = sc;
        this.softAlphaArr[i] = fadeIn * fadeOut * (p.kind === 'smoke' ? 0.52 : 0.46);
        if (p.kind === 'smoke') {
          const shade = 0.14 + t * 0.28;
          this.softColorArr[i * 3] = shade;
          this.softColorArr[i * 3 + 1] = shade;
          this.softColorArr[i * 3 + 2] = shade + 0.02;
        } else {
          this.softColorArr[i * 3] = 0.78;
          this.softColorArr[i * 3 + 1] = 0.61;
          this.softColorArr[i * 3 + 2] = 0.42;
        }
        // Keep solid instance hidden for soft slot
        _scale.set(0, 0, 0);
        _mat4.compose(_vec3A.set(0, -50, 0), _quat, _scale);
        this.particleMesh.setMatrixAt(i, _mat4);
        softDirty = true;
      } else {
        const sc = p.size * (1 + t * p.growRate) * (p.kind === 'leaf' ? Math.min(1, (1 - t) * 4) : 1 - t * t * 0.7);
        _vec3A.set(p.x, p.y, p.z);
        _euler.set(p.rx, p.ry, p.rz);
        _quat.setFromEuler(_euler);
        if (p.kind === 'leaf') {
          _scale.set(Math.max(0.01, sc * 1.35), Math.max(0.01, sc * 0.18), Math.max(0.01, sc * 0.75));
          _color.setRGB(0.32, 0.48, 0.18);
        } else {
          _scale.setScalar(Math.max(0.01, sc));
          _color.setRGB(0.26, 0.15, 0.08);
        }
        _mat4.compose(_vec3A, _quat, _scale);
        this.particleMesh.setMatrixAt(i, _mat4);
        this.particleMesh.setColorAt(i, _color);
        this.softAlphaArr[i] = 0;
        solidDirty = true;
      }
    }
    if (solidDirty || softDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
      const sg = this.softPoints.geometry;
      (sg.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (sg.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
      (sg.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
      (sg.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private syncTransforms(): void {
    const s = this.state;

    // Subtle diesel engine idle rumble shake on chassis body
    const vib = Math.sin(this.worldTime * (28 + (s.rpm - 700) * 0.025)) * (0.004 + s.engineLoad * 0.004);

    this.tractorRig.root.position.set(s.x, s.y, s.z);
    this.tractorRig.root.rotation.order = 'YXZ';
    this.tractorRig.root.rotation.set(0, s.heading, 0);

    this.tractorRig.bodyGroup.position.y = vib;
    this.tractorRig.bodyGroup.rotation.set(s.pitch, 0, s.roll);

    // Real-time wheel spins & articulated front steering knuckles
    this.tractorRig.rearWheelLeft.rotation.x = s.wheelSpinRear;
    this.tractorRig.rearWheelRight.rotation.x = s.wheelSpinRear;
    this.tractorRig.frontKnuckleLeft.rotation.y = s.steerAngle;
    this.tractorRig.frontKnuckleRight.rotation.y = s.steerAngle;
    this.tractorRig.frontWheelLeft.rotation.x = s.wheelSpinFront;
    this.tractorRig.frontWheelRight.rotation.x = s.wheelSpinFront;
    this.tractorRig.steeringWheel.rotation.z = -s.steerAngle * 2.2;

    // Rear 3-point hydraulic linkage pitch
    const armAngle = (1 - s.implementLift) * -0.45 + 0.12;
    this.tractorRig.hitchArmLeft.rotation.x = armAngle;
    this.tractorRig.hitchArmRight.rotation.x = armAngle;
    const activeV = findVehicleById(this.activeVehicleId);
    if (activeV.canHarvest) {
      // Spin combine harvester cutter reel continuously while lowered/moving
      this.tractorRig.ptoStub.rotation.x += 0.08 * (this.state.implementLowered ? 2.2 : 0.6);
    } else {
      this.tractorRig.ptoStub.rotation.z = s.ptoAngle;
    }

    // Al-Qasim red/blue seed drill implement transform
    if (s.implementAttached) {
      const impPos = getImplementWorldPosition(s);
      this.drillRig.root.position.set(impPos.x, impPos.y, impPos.z);
      this.drillRig.root.rotation.set(0, s.heading, 0);
      this.drillRig.frameGroup.position.y = s.implementLift * 0.42;
      this.drillRig.frameGroup.rotation.set(s.pitch * 0.65, 0, s.roll * 0.75);
      this.drillRig.ptoShaft.visible = true;
      this.drillRig.ptoShaft.rotation.y = s.ptoAngle;
      this.drillRig.bladeDrum.rotation.x = -s.bladeAngle;
      this.drillRig.gaugeWheelLeft.rotation.x = s.wheelSpinRear * 1.6;
      this.drillRig.gaugeWheelRight.rotation.x = s.wheelSpinRear * 1.6;
    } else {
      const dy = groundHeightAt(this.detachedDrillPos.x, this.detachedDrillPos.z);
      this.drillRig.root.position.set(this.detachedDrillPos.x, dy, this.detachedDrillPos.z);
      this.drillRig.root.rotation.set(0, this.detachedDrillPos.heading, 0);
      this.drillRig.frameGroup.position.y = 0;
      this.drillRig.frameGroup.rotation.set(0, 0, 0);
      this.drillRig.ptoShaft.visible = false;
    }

    // Keep tight directional sun shadow frustum centered on tractor
    if (!this.isSoftwareGl) {
      this.sunLight.target.position.set(s.x, s.y, s.z);
      this.sunLight.position
        .copy(this.env.sunDirection)
        .multiplyScalar(68)
        .add(this.sunLight.target.position);
    }
  }

  private updateCamera(dt: number): void {
    const s = this.state;
    const sinH = Math.sin(s.heading);
    const cosH = Math.cos(s.heading);
    const rightX = cosH;
    const rightZ = -sinH;

    if (this.phase === 'title') {
      const vSpec = findVehicleById(this.activeVehicleId);
      const sway = Math.sin(this.worldTime * 0.22) * 0.55;
      const fDist = Math.max(7.4, vSpec.chaseDist * 0.72);
      const sideDist = Math.max(5.4, vSpec.chaseDist * 0.52) + sway;
      _camDesired.set(
        s.x + sinH * fDist + rightX * sideDist,
        s.y + vSpec.chaseHeight * 0.68 + Math.sin(this.worldTime * 0.18) * 0.12,
        s.z + cosH * fDist + rightZ * sideDist,
      );
      _lookDesired.set(s.x - sinH * 0.65, s.y + 1.65, s.z - cosH * 0.65);
    } else if (this.cameraMode === 'chase') {
      const vSpec = findVehicleById(this.activeVehicleId);
      const isPortrait = this.camera.aspect < 0.85;
      const dist =
        (isPortrait ? vSpec.chaseDist * 1.32 : vSpec.chaseDist) +
        Math.min(2.6, Math.abs(s.speed) * 0.15);
      _camDesired.set(
        s.x - sinH * dist + rightX * (isPortrait ? 0.4 : 0.8),
        s.y + (isPortrait ? vSpec.chaseHeight * 1.18 : vSpec.chaseHeight),
        s.z - cosH * dist + rightZ * (isPortrait ? 0.4 : 0.8),
      );
      _lookDesired.set(s.x + sinH * 1.8, s.y + 1.65, s.z + cosH * 1.8);
    } else if (this.cameraMode === 'side') {
      _camDesired.set(s.x + rightX * 8.2 - sinH * 1.6, s.y + 2.35, s.z + rightZ * 8.2 - cosH * 1.6);
      _lookDesired.set(s.x - sinH * 0.5, s.y + 1.55, s.z - cosH * 0.5);
    } else if (this.cameraMode === 'hood') {
      _camDesired.set(s.x - sinH * 0.55, s.y + 2.95, s.z - cosH * 0.55);
      _lookDesired.set(s.x + sinH * 12, s.y + 1.85, s.z + cosH * 12);
    } else {
      // Orbit drag inspection view
      const dist = 9.8;
      _camDesired.set(
        s.x + Math.cos(this.orbitPitch) * Math.sin(this.orbitYaw) * dist,
        s.y + 1.3 + Math.sin(this.orbitPitch) * dist,
        s.z + Math.cos(this.orbitPitch) * Math.cos(this.orbitYaw) * dist,
      );
      _lookDesired.set(s.x, s.y + 1.65, s.z);
    }

    // Prevent camera from clipping below terrain surface
    const minGroundY = groundHeightAt(_camDesired.x, _camDesired.z) + 0.85;
    if (_camDesired.y < minGroundY) _camDesired.y = minGroundY;

    const dampK = this.cameraMode === 'hood' ? 14 : 5.5;
    const t = 1 - Math.exp(-dampK * dt);
    this.camera.position.lerp(_camDesired, t);
    _camLookSmooth.lerp(_lookDesired, t);

    // Subtle decaying trauma shake on bumps/hitch
    if (this.trauma > 0.001) {
      const sh = this.trauma * this.trauma * 0.14;
      _vec3B.set(
        _camLookSmooth.x + (Math.random() - 0.5) * sh,
        _camLookSmooth.y + (Math.random() - 0.5) * sh,
        _camLookSmooth.z + (Math.random() - 0.5) * sh,
      );
      this.camera.lookAt(_vec3B);
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
    } else {
      this.camera.lookAt(_camLookSmooth);
    }
  }

  private emitHud(): void {
    const s = this.state;
    const field = getFieldAt(s.x, s.z) ?? FIELD_ZONES[0];
    const slopeDeg = Math.round(
      THREE.MathUtils.radToDeg(groundSlopeAlongHeading(s.x, s.z, s.heading)),
    );
    const totalCov = this.coverage.getTotalCoverage();
    const drillPos = s.implementAttached
      ? getImplementWorldPosition(s)
      : { x: this.detachedDrillPos.x, z: this.detachedDrillPos.z };
    const canRefuel = Math.hypot(s.x - 30.5, s.z - 9.0) < 11.5;

    const activeV = findVehicleById(this.activeVehicleId);
    const activeT = findTrailerById(this.activeTrailerId);

    this.onHudUpdate({
      phase: this.phase,
      speedKmh: Math.round(Math.abs(s.speed) * activeV.speedScale * 3.6),
      rpm: Math.round(s.rpm),
      gear: s.gear,
      fieldId: field.id,
      fieldName: field.name,
      fieldProgress: Math.round(this.coverage.getFieldCoverage(field.id)),
      totalProgress: Math.round(totalCov),
      acresTilled: Number(((totalCov / 100) * 6.4).toFixed(2)),
      earnedPkr: Math.round(this.earnedPkr),
      cashPkr: Math.round(this.cashPkr),
      fuel: Math.round(s.fuel),
      seedLevel: Math.round(this.seedLevel),
      cruiseControl: this.cruiseControl,
      canRefuel,
      implementAttached: s.implementAttached,
      implementLowered: s.implementLowered,
      tillingActive: s.tillingActive,
      headlightsOn: s.headlightsOn,
      cameraMode: this.cameraMode,
      muted: this.audio.isMuted(),
      slopeDeg,
      canAttach: activeV.canPullTrailer && canAttachImplement(s, this.detachedDrillPos),
      elapsedSec: Math.round(this.elapsedPlaySec),
      bestTimeSec: this.bestTimeSec,
      tractorX: s.x,
      tractorZ: s.z,
      tractorHeading: s.heading,
      drillX: drillPos.x,
      drillZ: drillPos.z,
      activeVehicleId: activeV.id,
      activeVehicleName: activeV.name,
      activeVehicleCategory: activeV.category,
      activeTrailerId: activeT.id,
      activeTrailerName: activeT.name,
      ownedVehicleIds: Array.from(this.ownedVehicleIds),
      ownedTrailerIds: Array.from(this.ownedTrailerIds),
      ownedAnimalIds: Array.from(this.ownedAnimalIds),
      settings: { ...this.settings },
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.worldTime += dt;
    this.env.updateShaders(this.worldTime);

    if (this.phase === 'playing') {
      this.elapsedPlaySec += dt;
      const input = this.getEffectiveInput();
      const result = stepTractorPhysics(this.state, input, dt, this.detachedDrillPos);
      const activeV = findVehicleById(this.activeVehicleId);
      if (activeV.speedScale > 1.02 && Math.abs(this.state.speed) > 0.05) {
        const extra = this.state.speed * (activeV.speedScale - 1.0) * dt;
        this.state.x = Math.max(-44, Math.min(44, this.state.x + Math.sin(this.state.heading) * extra));
        this.state.z = Math.max(-48, Math.min(38, this.state.z + Math.cos(this.state.heading) * extra));
        this.state.y = groundHeightAt(this.state.x, this.state.z);
      }
      if (result.impactBump > 0.15) {
        this.trauma = Math.min(1, this.trauma + result.impactBump * 0.4);
      }

      // Paint dual rear chevron tire ruts & accumulate subtle dust/dirt while driving
      const s = this.state;
      const trackDist = Math.hypot(s.x - this.lastTrackX, s.z - this.lastTrackZ);
      if (trackDist > 0.34 && Math.abs(s.speed) > 0.15) {
        const sinH = Math.sin(s.heading);
        const cosH = Math.cos(s.heading);
        const lx = s.x - cosH * 1.02 - sinH * 0.80;
        const lz = s.z + sinH * 1.02 - cosH * 0.80;
        const rx = s.x + cosH * 1.02 - sinH * 0.80;
        const rz = s.z - sinH * 1.02 - cosH * 0.80;
        this.env.paintTireTrack(lx, lz, s.heading, 0.50);
        this.env.paintTireTrack(rx, rz, s.heading, 0.50);
        if (getFieldAt(lx, lz)) {
          this.env.deformTerrainAt(lx, lz, s.heading, 0.52, 0.035);
          this.deformDirty = true;
        }
        if (getFieldAt(rx, rz)) {
          this.env.deformTerrainAt(rx, rz, s.heading, 0.52, 0.035);
          this.deformDirty = true;
        }
        this.lastTrackX = s.x;
        this.lastTrackZ = s.z;
        const dirtStep = result.isTillingNow ? 0.022 : 0.005;
        if (this.dirtLevel < 1) {
          this.dirtLevel = Math.min(1, this.dirtLevel + dirtStep);
          this.tractorRig.setDirtLevel(this.dirtLevel);
          this.drillRig.setDirtLevel(this.dirtLevel);
        }
      }

      if (result.isTillingNow) {
        this.seedLevel = Math.max(0, this.seedLevel - dt * 0.65);
        const imp = result.implementWorldPos;
        const distSincePaint = Math.hypot(imp.x - this.lastTillPaintX, imp.z - this.lastTillPaintZ);
        if (distSincePaint > 0.38) {
          this.env.paintTillFurrow(imp.x, imp.z, this.state.heading, IMPLEMENT_WORK_WIDTH);
          this.env.deformTerrainAt(imp.x, imp.z, this.state.heading, IMPLEMENT_WORK_WIDTH, 0.14);
          this.deformDirty = true;
          this.lastTillPaintX = imp.x;
          this.lastTillPaintZ = imp.z;
          const newly = this.coverage.markTilled(imp.x, imp.z, this.state.heading);
          if (newly > 0) {
            const reward = newly * 120;
            this.earnedPkr += reward;
            this.cashPkr += reward;
            // Check victory condition: all terraced fields >= targetCoverage
            if (this.coverage.getCompletedCount() >= FIELD_ZONES.length) {
              const clearSec = Math.round(this.elapsedPlaySec);
              if (this.bestTimeSec === null || clearSec < this.bestTimeSec) {
                this.bestTimeSec = clearSec;
                try {
                  window.localStorage.setItem(BEST_TIME_KEY, String(clearSec));
                } catch {
                  // ignore storage errors
                }
              }
              this.audio.playVictoryFanfare();
              this.setPhase('victory');
            }
          }
        }
      }

      // Throttled terrain normal recomputation for crisp sunlit 3D furrow shadows
      if (this.deformDirty) {
        this.normalFlushAccum += dt;
        if (this.normalFlushAccum >= 0.45) {
          this.env.flushTerrainNormals();
          this.normalFlushAccum = 0;
          this.deformDirty = false;
        }
      }
    }

    this.animalsManager.update(dt, this.worldTime);

    this.audio.update(
      this.state.rpm,
      this.state.engineLoad,
      this.state.tillingActive,
      this.phase === 'playing',
    );

    this.syncTransforms();
    this.updateParticles(dt);
    this.updateCamera(dt);

    this.renderer.render(this.scene, this.camera);

    this.hudAccum += dt;
    if (this.hudAccum >= 0.12) {
      this.hudAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    document.removeEventListener('visibilitychange', this.boundVisibility);
    this.renderer.domElement.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    this.resizeObserver?.disconnect();
    this.audio.dispose();
    this.tractorRig.dispose();
    this.drillRig.dispose();
    this.animalsManager.dispose();
    this.env.dispose();
    this.textures.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.softPoints.geometry.dispose();
    (this.softPoints.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
