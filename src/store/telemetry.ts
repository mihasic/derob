import type { CameraMode, Vec3Tuple } from '../data/types';

export interface LiveTelemetry {
  // Player & Vehicle Pose
  playerPos: Vec3Tuple;
  playerHeading: number;
  isInVehicle: boolean;
  hasActiveVehicle: boolean;
  activeOwnedVehicleId: string | null;
  vehiclePos: Vec3Tuple;
  vehicleHeading: number;
  activeVehicleSpecId: string | null;

  // Driving Gauges
  speedMph: number;
  speedKmh: number;
  rpm: number;             // 800 .. 9000
  maxRpm: number;
  gear: number;            // -1 = R, 0 = N, 1..7
  transmissionMode: 'auto' | 'manual';
  nitro: number;           // 0..100
  isBoosting: boolean;
  isDrifting: boolean;
  isBraking: boolean;
  isUpsideDown: boolean;
  headlightsOn: boolean;
  highBeamsOn: boolean;
  leftBlinker: boolean;
  rightBlinker: boolean;
  hazardsOn: boolean;
  cruiseControlMph: number | null;
  doorsOpen: boolean;
  sirenOn: boolean;
  cameraMode: CameraMode;

  // Economy & Streak
  cleanStreakMultiplier: number; // 1.0 .. 1.5
  lastCashPopup: { amount: number; id: number } | null;
  actionBanner: {
    id: number;
    title: string;
    subtitle: string;
    cash: number;
    accent: 'stunt' | 'speed' | 'ring' | 'drift';
  } | null;

  // World Context
  touchPrompt: string | null;
  nearPrompt: string | null;
  nearFollowingCat: { id: string; name: string } | null;
  followingCats: { id: string; name: string }[];
  inGarageBay: boolean;
  timeOfDayHours: number;  // 0..24
  fps: number;

  // GPS & Race State
  gpsTarget: { name: string; pos: Vec3Tuple } | null;
  raceActive: boolean;
  raceCountdown: number;   // 3, 2, 1, 0 (-1 when running)
  racePosition: number;
  raceTotalRacers: number;
  raceLap: number;
  raceTotalLaps: number;
  raceCheckpoint: number;
  raceTotalCheckpoints: number;
  raceElapsedMs: number;
  raceSplitDeltaMs: number | null;
  raceMissedWarning: boolean;
  aiPositions: { x: number; z: number; isPolice?: boolean; isTarget?: boolean }[];

  // Job / Police / Outlaw Live State
  wantedStars: number;       // 0..5
  outlawPayloadCash: number;
  policeRadarTargetMph: number | null;
  policePursuitDistance: number | null;
  testDriveRemainingSec: number;
}

export const telemetry: LiveTelemetry = {
  playerPos: { x: 0, y: 0.5, z: 32 },
  playerHeading: 0,
  isInVehicle: false,
  hasActiveVehicle: false,
  activeOwnedVehicleId: null,
  vehiclePos: { x: 10, y: 0.5, z: 24 },
  vehicleHeading: Math.PI / 2,
  activeVehicleSpecId: null,

  speedMph: 0,
  speedKmh: 0,
  rpm: 900,
  maxRpm: 8000,
  gear: 0,
  transmissionMode: 'auto',
  nitro: 100,
  isBoosting: false,
  isDrifting: false,
  isBraking: false,
  isUpsideDown: false,
  headlightsOn: false,
  highBeamsOn: false,
  leftBlinker: false,
  rightBlinker: false,
  hazardsOn: false,
  cruiseControlMph: null,
  doorsOpen: false,
  sirenOn: false,
  cameraMode: 'chase',

  cleanStreakMultiplier: 1.0,
  lastCashPopup: null,
  actionBanner: null,

  touchPrompt: null,
  nearPrompt: null,
  nearFollowingCat: null,
  followingCats: [],
  inGarageBay: false,
  timeOfDayHours: 11.5,
  fps: 60,

  gpsTarget: null,
  raceActive: false,
  raceCountdown: -1,
  racePosition: 1,
  raceTotalRacers: 1,
  raceLap: 1,
  raceTotalLaps: 1,
  raceCheckpoint: 0,
  raceTotalCheckpoints: 1,
  raceElapsedMs: 0,
  raceSplitDeltaMs: null,
  raceMissedWarning: false,
  aiPositions: [],

  wantedStars: 0,
  outlawPayloadCash: 0,
  policeRadarTargetMph: null,
  policePursuitDistance: null,
  testDriveRemainingSec: 0,
};
