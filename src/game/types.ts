export type GamePhase = 'title' | 'playing' | 'paused' | 'victory';

export type CameraMode = 'chase' | 'side' | 'hood' | 'orbit';

export type Gear = -1 | 0 | 1 | 2 | 3 | 4;

export interface FieldZone {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  baseHeight: number;
  targetCoverage: number;
}

export interface ControlInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left) .. 1 (right)
}

export interface TractorState {
  x: number;
  y: number;
  z: number;
  heading: number; // radians, 0 = +Z, Math.PI/2 = +X
  speed: number; // m/s signed
  steerAngle: number; // radians front wheel angle
  gear: Gear;
  rpm: number; // 650..2450
  wheelSpinRear: number;
  wheelSpinFront: number;
  pitch: number;
  roll: number;
  pitchVel: number;
  rollVel: number;
  engineLoad: number; // 0..1
  implementAttached: boolean;
  implementLowered: boolean;
  implementLift: number; // 0 = lowered (working), 1 = raised
  ptoAngle: number;
  bladeAngle: number;
  headlightsOn: boolean;
  fuel: number; // 0..100
  distanceTraveled: number;
  tillingActive: boolean;
}

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type TimeOfDay = 'morning' | 'noon' | 'golden' | 'sunset';

export type ControlStyle = 'wheel' | 'buttons';

export type ShopCategory =
  | 'tractors'
  | 'cars'
  | 'harvesters'
  | 'trucks'
  | 'trailers'
  | 'animals';

export interface GameSettings {
  graphics: GraphicsQuality;
  timeOfDay: TimeOfDay;
  volume: number; // 0..1
  steerSensitivity: number; // 0.6..1.6
  showMinimap: boolean;
  controlStyle: ControlStyle;
}

export interface HudSnapshot {
  phase: GamePhase;
  speedKmh: number;
  rpm: number;
  gear: Gear;
  fieldId: string;
  fieldName: string;
  fieldProgress: number; // 0..100 integer
  totalProgress: number; // 0..100 integer
  acresTilled: number;
  earnedPkr: number;
  cashPkr: number;
  fuel: number; // 0..100 integer
  seedLevel: number; // 0..100 integer
  cruiseControl: boolean;
  canRefuel: boolean;
  implementAttached: boolean;
  implementLowered: boolean;
  tillingActive: boolean;
  headlightsOn: boolean;
  cameraMode: CameraMode;
  muted: boolean;
  slopeDeg: number;
  canAttach: boolean;
  elapsedSec: number;
  bestTimeSec: number | null;
  tractorX: number;
  tractorZ: number;
  tractorHeading: number;
  drillX: number;
  drillZ: number;
  activeVehicleId: string;
  activeVehicleName: string;
  activeVehicleCategory: 'tractors' | 'cars' | 'harvesters' | 'trucks';
  activeTrailerId: string;
  activeTrailerName: string;
  ownedVehicleIds: string[];
  ownedTrailerIds: string[];
  ownedAnimalIds: string[];
  settings: GameSettings;
}

export interface VillagerHouseSpec {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY: number;
  style: 'brick' | 'mud' | 'whitewash' | 'terracotta' | 'concrete';
  doorColor: 'blue' | 'red' | 'green' | 'wood';
  hasTank: boolean;
  hasSecondFloor: boolean;
  hasParapet: boolean;
}
