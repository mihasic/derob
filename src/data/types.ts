export type VehicleCategory =
  | 'Starter'
  | 'Sedan'
  | 'Muscle'
  | 'JDM'
  | 'SUV'
  | 'Sports'
  | 'Supercar'
  | 'Hypercar'
  | 'Police'
  | 'Motorcycle'
  | 'Bicycle'
  | 'Boat'
  | 'Aircraft';

export type Drivetrain = 'FWD' | 'RWD' | 'AWD';

export type PaintFinish = 'gloss' | 'metallic' | 'matte' | 'chrome' | 'iridescent';

export type WrapStyle = 'none' | 'stripes' | 'carbon' | 'cyber' | 'camo' | 'sunset';

export type RimStyle = 'stock' | 'sport5' | 'mesh' | 'turbofan' | 'forged';

export type SpoilerStyle = 'none' | 'lip' | 'gt' | 'swan';

export type AspirationType = 'na' | 'turbo' | 'supercharger';

export type ExhaustFlameColor = 'orange' | 'blue' | 'purple' | 'cyan' | 'green';

export type HornType = 'standard' | 'sport' | 'airhorn' | 'classic';

export type TeamRole = 'citizen' | 'police' | 'outlaw';

export type CameraMode = 'chase' | 'far' | 'hood' | 'cockpit' | 'orbit' | 'photo';

export type TimeOfDayMode = 'auto' | 'morning' | 'noon' | 'sunset' | 'night';

export type ActiveModal =
  | 'none'
  | 'garage'
  | 'dealership'
  | 'customize'
  | 'races'
  | 'map'
  | 'quests'
  | 'jobs'
  | 'houses'
  | 'cafe'
  | 'brookhaven_rp'
  | 'settings';

export type ModelKind =
  | 'glb_ferrari'
  | 'glb_pmndrs'
  | 'glb_kenney_car'
  | 'glb_kenney_moto'
  | 'glb_kenney_truck'
  | 'proc_hatchback'
  | 'proc_sedan'
  | 'proc_muscle'
  | 'proc_jdm'
  | 'proc_suv'
  | 'proc_sports'
  | 'proc_supercar'
  | 'proc_hypercar'
  | 'proc_police'
  | 'proc_bicycle'
  | 'proc_boat'
  | 'proc_helicopter'
  | 'proc_airplane'
  | 'proc_jet';

export interface VehicleStats {
  topSpeedMph: number;      // e.g. 112 .. 320
  zeroToSixty: number;      // seconds e.g. 7.8 .. 1.8
  handling: number;         // 0..100
  braking: number;          // 0..100
  boost: number;            // 0..100
}

export interface VehicleSpec {
  id: string;
  name: string;
  brand: string;
  year: number;
  category: VehicleCategory;
  price: number;
  drivetrain: Drivetrain;
  massKg: number;
  stats: VehicleStats;
  modelKind: ModelKind;
  glbPath?: string;
  defaultColor: string;
  secondaryColor: string;
  bodykitSupported: boolean;
  openableDoors: boolean;
  isLimited?: boolean;
  limitedTotal?: number;
  cashPerMileMultiplier: number;
  description: string;
}

export interface PerformanceUpgrades {
  engine: number;           // 0..5
  aspiration: AspirationType;
  aspirationLevel: number;  // 0..3
  transmission: number;     // 0..4
  brakes: number;           // 0..4
  tires: number;            // 0..4
  suspension: number;       // 0..4
  nitrous: number;          // 0..4
  weightReduction: number;  // 0..3
}

export interface VehicleCustomization {
  primaryColor: string;
  secondaryColor: string;
  finish: PaintFinish;
  wrap: WrapStyle;
  rimStyle: RimStyle;
  rimColor: string;
  caliperColor: string;
  spoiler: SpoilerStyle;
  windowTint: number;       // 0..0.95
  underglowEnabled: boolean;
  underglowColor: string;
  rideHeight: number;       // -0.18..0.22
  camberDeg: number;        // 0..-14
  wheelOffset: number;      // -0.06..0.14
  licensePlate: string;
  exhaustFlame: ExhaustFlameColor;
  horn: HornType;
}

export interface OwnedVehicle {
  id: string;               // instance id
  specId: string;
  purchasedAt: number;
  milesDriven: number;
  serialNumber?: number;
  isFavorite: boolean;
  upgrades: PerformanceUpgrades;
  customization: VehicleCustomization;
}

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface RaceSpec {
  id: string;
  name: string;
  subtitle: string;
  discipline: 'Highway' | 'Circuit' | 'Cross Country' | 'Drag' | 'Drawbridge' | 'Rush Hour';
  laps: number;
  aiCount: number;
  maxPayout: number;
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Extreme';
  startPos: Vec3Tuple;
  startHeading: number; // radians
  checkpoints: Vec3Tuple[];
  description: string;
}

export interface HouseSpec {
  id: string;
  name: string;
  district: string;
  price: number;
  garageSlots: number;
  spawnPos: Vec3Tuple;
  spawnHeading: number;
  displaySlots: { pos: Vec3Tuple; heading: number }[];
  description: string;
  accentColor: string;
}

export interface QuestItem {
  id: string;
  title: string;
  description: string;
  kind: 'miles' | 'races_won' | 'top_speed' | 'drift_sec' | 'customize' | 'job_action';
  target: number;
  progress: number;
  rewardCash: number;
  rewardTuningKits: number;
  claimed: boolean;
}

export interface GameSettings {
  units: 'mph' | 'kmh';
  transmissionDefault: 'auto' | 'manual';
  timeOfDay: TimeOfDayMode;
  graphicsQuality: 'low' | 'medium' | 'high';
  showMinimap: boolean;
  minimapRotate: boolean;
  trafficEnabled: boolean;
  touchControls: 'auto' | 'on' | 'off';
  masterVolume: number;     // 0..1
  engineVolume: number;     // 0..1
  sfxVolume: number;        // 0..1
}

export interface ToastMessage {
  id: string;
  text: string;
  accent: 'cash' | 'info' | 'race' | 'warn';
  createdAt: number;
}

export interface RaceResultSummary {
  raceId: string;
  raceName: string;
  placement: number;
  totalRacers: number;
  elapsedMs: number;
  bestLapMs: number | null;
  topSpeedMph: number;
  cashEarned: number;
  xpEarned: number;
  isPersonalBest: boolean;
  standings: { name: string; carName: string; timeMs: number; isPlayer: boolean }[];
}

export interface MapPoi {
  id: string;
  name: string;
  category: 'dealership' | 'garage' | 'race' | 'house' | 'landmark' | 'job';
  pos: Vec3Tuple;
  heading?: number;
  color: string;
}
