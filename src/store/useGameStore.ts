import { isIPad } from '../engine/display';
import { create } from 'zustand';
import { profileStorage } from './profileStorage';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  ActiveModal,
  GameSettings,
  OwnedVehicle,
  PerformanceUpgrades,
  QuestItem,
  RaceResultSummary,
  TeamRole,
  VehicleCustomization,
} from '../data/types';
import {
  createDefaultCustomization,
  DEFAULT_UPGRADES,
  getVehicleSpec,
  VEHICLE_CATALOG,
} from '../data/vehicles';
import { HOUSE_CATALOG } from '../data/houses';
import { PROMO_CODES } from '../data/codes';
import {
  DEFAULT_RP_PROFILE,
  type BackpackToolId,
  type BrookhavenJobId,
  type EmoteId,
  type RpAvatarProfile,
} from '../data/brookhaven';
import {
  DEFAULT_BROOKHAVEN_HOME,
  type BrookhavenHomeState,
  type FurnitureId,
} from '../world/BrookhavenHouseManager';

export const LICENSE_TIERS = [
  { tier: 1, name: 'Новичок', minXp: 0, payoutBonus: 1.0 },
  { tier: 2, name: 'Уличный', minXp: 500, payoutBonus: 1.1 },
  { tier: 3, name: 'Профи', minXp: 2000, payoutBonus: 1.2 },
  { tier: 4, name: 'Гипер', minXp: 6000, payoutBonus: 1.35 },
  { tier: 5, name: 'Легенда', minXp: 15000, payoutBonus: 1.5 },
];

export function getLicenseForXp(xp: number) {
  let current = LICENSE_TIERS[0];
  for (const t of LICENSE_TIERS) {
    if (xp >= t.minXp) current = t;
  }
  const next = LICENSE_TIERS.find((t) => t.tier === current.tier + 1) ?? null;
  return { current, next };
}

export const DAILY_REWARDS_SCHEDULE = [
  { day: 1, cash: 10000, kits: 0, label: '€10 000' },
  { day: 2, cash: 18000, kits: 1, label: '€18 000 + 1 набор' },
  { day: 3, cash: 28000, kits: 0, label: '€28 000' },
  { day: 4, cash: 40000, kits: 1, label: '€40 000 + 1 набор' },
  { day: 5, cash: 60000, kits: 2, label: '€60 000 + 2 набора' },
  { day: 6, cash: 85000, kits: 1, label: '€85 000 + 1 набор' },
  { day: 7, cash: 150000, kits: 3, label: '€150 000 + 3 набора' },
];

function createInitialQuests(): QuestItem[] {
  return [
    {
      id: 'q-miles-5',
      title: 'Городская прогулка',
      description: 'Проедьте 8 км по городу, каналам и шоссе.',
      kind: 'miles',
      target: 5,
      progress: 0,
      rewardCash: 15000,
      rewardTuningKits: 1,
      claimed: false,
    },
    {
      id: 'q-speed-150',
      title: 'Скорость трассы A2',
      description: 'Разгонитесь до 240 км/ч на любом авто.',
      kind: 'top_speed',
      target: 150,
      progress: 0,
      rewardCash: 20000,
      rewardTuningKits: 1,
      claimed: false,
    },
    {
      id: 'q-race-1',
      title: 'Подиум гонок',
      description: 'Финишируйте в тройке лидеров в любой гонке.',
      kind: 'races_won',
      target: 1,
      progress: 0,
      rewardCash: 30000,
      rewardTuningKits: 1,
      claimed: false,
    },
    {
      id: 'q-drift-8',
      title: 'Мастер дрифта',
      description: 'Удерживайте контролируемый дрифт суммарно 8 секунд.',
      kind: 'drift_sec',
      target: 8,
      progress: 0,
      rewardCash: 18000,
      rewardTuningKits: 0,
      claimed: false,
    },
    {
      id: 'q-custom-1',
      title: 'Свежая покраска',
      description: 'Измените цвет, диски или тюнинг любого автомобиля.',
      kind: 'customize',
      target: 1,
      progress: 0,
      rewardCash: 12000,
      rewardTuningKits: 1,
      claimed: false,
    },
  ];
}

function createStarterBicycle(): OwnedVehicle {
  const bikeSpec = getVehicleSpec('amsterdam-city-bike');
  return {
    id: 'veh-starter-bike-1',
    specId: bikeSpec.id,
    purchasedAt: Date.now(),
    milesDriven: 0,
    isFavorite: false,
    upgrades: { ...DEFAULT_UPGRADES },
    customization: createDefaultCustomization(bikeSpec),
  };
}

function createStarterVehicle(): OwnedVehicle {
  const starterSpec = VEHICLE_CATALOG[0];
  return {
    id: 'veh-starter-1',
    specId: starterSpec.id,
    purchasedAt: Date.now(),
    milesDriven: 0,
    isFavorite: true,
    upgrades: { ...DEFAULT_UPGRADES },
    customization: createDefaultCustomization(starterSpec),
  };
}

export interface GameStoreState {
  // Persistent Profile
  cash: number;
  xp: number;
  tuningKits: number;
  totalMilesDriven: number;
  highestSpeedMph: number;
  racesCompleted: number;
  racesWon: number;

  ownedVehicles: OwnedVehicle[];
  activeVehicleId: string;

  ownedHouses: string[];
  homeHouseId: string | null;
  houseDisplaySlots: Record<string, (string | null)[]>;

  raceBestTimes: Record<string, number>;
  quests: QuestItem[];
  redeemedCodes: string[];
  dailyStreakDay: number;
  lastDailyClaimDate: string | null;
  playtimeSeconds: number;
  claimedPlaytimeMilestones: number[];

  teamRole: TeamRole;
  rpJob: BrookhavenJobId;
  rpProfile: RpAvatarProfile;
  equippedTool: BackpackToolId;
  activeEmote: EmoteId;
  brookhavenHome: BrookhavenHomeState;
  settings: GameSettings;
  checkpoint: { x: number; y: number; z: number; heading: number } | null;
  followingCatIds: string[];

  // Ephemeral UI State (not persisted)
  activeModal: ActiveModal;
  dealershipPreviewSpecId: string | null;
  raceResult: RaceResultSummary | null;
  toasts: { id: string; text: string; accent: 'cash' | 'info' | 'race' | 'warn' }[];

  // Actions
  setActiveModal: (modal: ActiveModal) => void;
  setDealershipPreviewSpecId: (specId: string | null) => void;
  setRaceResult: (res: RaceResultSummary | null) => void;
  pushToast: (text: string, accent?: 'cash' | 'info' | 'race' | 'warn') => void;
  dismissToast: (id: string) => void;

  addCash: (amount: number, xpGain?: number) => void;
  spendCash: (amount: number) => boolean;
  recordDrivingProgress: (milesDelta: number, currentSpeedMph: number, driftSecDelta: number, cashEarned: number) => void;

  buyVehicle: (specId: string) => { ok: boolean; vehicle?: OwnedVehicle; error?: string };
  sellVehicle: (ownedId: string) => boolean;
  setActiveVehicle: (ownedId: string) => void;
  toggleFavoriteVehicle: (ownedId: string) => void;

  applyVehicleCustomization: (ownedId: string, patch: Partial<VehicleCustomization>, cost: number) => boolean;
  applyVehicleUpgrade: (ownedId: string, patch: Partial<PerformanceUpgrades>, cost: number, useTuningKit?: boolean) => boolean;

  buyHouse: (houseId: string) => boolean;
  setHomeHouse: (houseId: string) => void;
  assignHouseSlot: (houseId: string, slotIndex: number, ownedVehicleId: string | null) => void;

  recordRaceFinish: (summary: RaceResultSummary) => void;
  claimQuest: (questId: string) => boolean;
  claimDailyReward: () => boolean;
  tickPlaytime: (seconds: number) => void;
  redeemCode: (codeInput: string) => { ok: boolean; message: string };

  setTeamRole: (role: TeamRole) => void;
  setRpJob: (job: BrookhavenJobId) => void;
  updateRpProfile: (patch: Partial<RpAvatarProfile>) => void;
  setEquippedTool: (tool: BackpackToolId) => void;
  setActiveEmote: (emote: EmoteId) => void;
  updateBrookhavenHome: (patch: Partial<BrookhavenHomeState>) => void;
  toggleHouseFurniture: (item: FurnitureId) => void;
  recordJobAction: (cashReward: number, label: string) => void;
  updateSettings: (patch: Partial<GameSettings>) => void;
  setFollowingCatIds: (catIds: string[]) => void;
  resetSave: () => void;
}

const DEFAULT_SETTINGS: GameSettings = {
  units: 'kmh',
  transmissionDefault: 'auto',
  timeOfDay: 'noon',
  graphicsQuality: isIPad ? 'medium' : 'high',
  showMinimap: true,
  minimapRotate: true,
  trafficEnabled: true,
  touchControls: 'auto',
  masterVolume: 0.55,
  engineVolume: 0.6,
  sfxVolume: 0.7,
};

export const useGameStore = create<GameStoreState>()(
  persist(
    (set, get) => ({
      cash: 35000,
      xp: 0,
      tuningKits: 2,
      totalMilesDriven: 0,
      highestSpeedMph: 0,
      racesCompleted: 0,
      racesWon: 0,

      ownedVehicles: [createStarterVehicle(), createStarterBicycle()],
      activeVehicleId: 'veh-starter-1',

      ownedHouses: [],
      homeHouseId: null,
      houseDisplaySlots: {},

      raceBestTimes: {},
      quests: createInitialQuests(),
      redeemedCodes: [],
      dailyStreakDay: 1,
      lastDailyClaimDate: null,
      playtimeSeconds: 0,
      claimedPlaytimeMilestones: [],

      teamRole: 'citizen',
      rpJob: 'citizen',
      rpProfile: { ...DEFAULT_RP_PROFILE },
      equippedTool: 'none',
      activeEmote: 'none',
      brookhavenHome: { ...DEFAULT_BROOKHAVEN_HOME },
      settings: { ...DEFAULT_SETTINGS },
      checkpoint: null,
      followingCatIds: [],

      activeModal: 'none',
      dealershipPreviewSpecId: null,
      raceResult: null,
      toasts: [],

      setActiveModal: (modal) => set({ activeModal: modal }),
      setDealershipPreviewSpecId: (specId) => set({ dealershipPreviewSpecId: specId }),
      setRaceResult: (res) => set({ raceResult: res }),

      pushToast: (text, accent = 'info') => {
        const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, accent }] }));
        setTimeout(() => {
          set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
        }, 3600);
      },

      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      addCash: (amount, xpGain = 0) =>
        set((s) => ({
          cash: Math.max(0, Math.round(s.cash + amount)),
          xp: Math.max(0, Math.round(s.xp + xpGain)),
        })),

      spendCash: (amount) => {
        const cur = get().cash;
        if (cur < amount) return false;
        set({ cash: Math.round(cur - amount) });
        return true;
      },

      recordDrivingProgress: (milesDelta, currentSpeedMph, driftSecDelta, cashEarned) => {
        set((s) => {
          const updatedVehicles = s.ownedVehicles.map((v) =>
            v.id === s.activeVehicleId ? { ...v, milesDriven: v.milesDriven + milesDelta } : v,
          );
          const updatedQuests = s.quests.map((q) => {
            if (q.claimed) return q;
            if (q.kind === 'miles') return { ...q, progress: Math.min(q.target, q.progress + milesDelta) };
            if (q.kind === 'top_speed') return { ...q, progress: Math.min(q.target, Math.max(q.progress, currentSpeedMph)) };
            if (q.kind === 'drift_sec' && driftSecDelta > 0)
              return { ...q, progress: Math.min(q.target, q.progress + driftSecDelta) };
            return q;
          });
          return {
            cash: Math.round(s.cash + cashEarned),
            xp: Math.round(s.xp + milesDelta * 35),
            totalMilesDriven: s.totalMilesDriven + milesDelta,
            highestSpeedMph: Math.max(s.highestSpeedMph, Math.round(currentSpeedMph)),
            ownedVehicles: updatedVehicles,
            quests: updatedQuests,
          };
        });
      },

      buyVehicle: (specId) => {
        const spec = getVehicleSpec(specId);
        const state = get();
        if (state.cash < spec.price) {
          return { ok: false, error: 'Недостаточно евро!' };
        }
        const instance: OwnedVehicle = {
          id: `veh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          specId: spec.id,
          purchasedAt: Date.now(),
          milesDriven: 0,
          serialNumber: spec.isLimited ? Math.floor(1 + Math.random() * (spec.limitedTotal ?? 1000)) : undefined,
          isFavorite: false,
          upgrades: { ...DEFAULT_UPGRADES },
          customization: createDefaultCustomization(spec),
        };
        set((s) => ({
          cash: Math.round(s.cash - spec.price),
          xp: s.xp + Math.round(spec.price * 0.004) + 50,
          ownedVehicles: [...s.ownedVehicles, instance],
          activeVehicleId: instance.id,
        }));
        get().pushToast(`Куплено: ${spec.name}!`, 'cash');
        return { ok: true, vehicle: instance };
      },

      sellVehicle: (ownedId) => {
        const s = get();
        if (s.ownedVehicles.length <= 1) {
          s.pushToast('Нужно оставить хотя бы 1 автомобиль!', 'warn');
          return false;
        }
        const target = s.ownedVehicles.find((v) => v.id === ownedId);
        if (!target) return false;
        const spec = getVehicleSpec(target.specId);
        const refund = Math.round(spec.price * 0.7);
        const remaining = s.ownedVehicles.filter((v) => v.id !== ownedId);
        set({
          cash: s.cash + refund,
          ownedVehicles: remaining,
          activeVehicleId: s.activeVehicleId === ownedId ? remaining[0].id : s.activeVehicleId,
        });
        s.pushToast(`Продано: ${spec.name} за €${refund.toLocaleString()}`, 'cash');
        return true;
      },

      setActiveVehicle: (ownedId) => set({ activeVehicleId: ownedId }),

      toggleFavoriteVehicle: (ownedId) =>
        set((s) => ({
          ownedVehicles: s.ownedVehicles.map((v) =>
            v.id === ownedId ? { ...v, isFavorite: !v.isFavorite } : v,
          ),
        })),

      applyVehicleCustomization: (ownedId, patch, cost) => {
        const s = get();
        if (cost > 0 && s.cash < cost) {
          s.pushToast('Недостаточно евро для кастомизации!', 'warn');
          return false;
        }
        set((prev) => ({
          cash: Math.round(prev.cash - cost),
          ownedVehicles: prev.ownedVehicles.map((v) =>
            v.id === ownedId ? { ...v, customization: { ...v.customization, ...patch } } : v,
          ),
          quests: prev.quests.map((q) =>
            q.kind === 'customize' && !q.claimed ? { ...q, progress: Math.min(q.target, q.progress + 1) } : q,
          ),
        }));
        return true;
      },

      applyVehicleUpgrade: (ownedId, patch, cost, useTuningKit = false) => {
        const s = get();
        if (useTuningKit) {
          if (s.tuningKits < 1) {
            s.pushToast('Нет доступных наборов тюнинга!', 'warn');
            return false;
          }
        } else if (cost > 0 && s.cash < cost) {
          s.pushToast('Недостаточно евро для улучшения!', 'warn');
          return false;
        }
        set((prev) => ({
          cash: useTuningKit ? prev.cash : Math.round(prev.cash - cost),
          tuningKits: useTuningKit ? prev.tuningKits - 1 : prev.tuningKits,
          xp: prev.xp + 40,
          ownedVehicles: prev.ownedVehicles.map((v) =>
            v.id === ownedId ? { ...v, upgrades: { ...v.upgrades, ...patch } } : v,
          ),
          quests: prev.quests.map((q) =>
            q.kind === 'customize' && !q.claimed ? { ...q, progress: Math.min(q.target, q.progress + 1) } : q,
          ),
        }));
        return true;
      },

      buyHouse: (houseId) => {
        const s = get();
        const house = HOUSE_CATALOG.find((h) => h.id === houseId);
        if (!house || s.ownedHouses.includes(houseId)) return false;
        if (s.cash < house.price) {
          s.pushToast('Недостаточно евро для покупки этого дома!', 'warn');
          return false;
        }
        set({
          cash: s.cash - house.price,
          ownedHouses: [...s.ownedHouses, houseId],
          homeHouseId: houseId,
          houseDisplaySlots: {
            ...s.houseDisplaySlots,
            [houseId]: Array(house.garageSlots).fill(null),
          },
        });
        s.pushToast(`Куплен дом: ${house.name}!`, 'cash');
        return true;
      },

      setHomeHouse: (houseId) => set({ homeHouseId: houseId }),

      assignHouseSlot: (houseId, slotIndex, ownedVehicleId) =>
        set((s) => {
          const house = HOUSE_CATALOG.find((h) => h.id === houseId);
          if (!house) return s;
          const slots = [...(s.houseDisplaySlots[houseId] ?? Array(house.garageSlots).fill(null))];
          slots[slotIndex] = ownedVehicleId;
          return {
            houseDisplaySlots: {
              ...s.houseDisplaySlots,
              [houseId]: slots,
            },
          };
        }),

      recordRaceFinish: (summary) => {
        set((s) => {
          const prevBest = s.raceBestTimes[summary.raceId];
          const bestTimes =
            !prevBest || summary.elapsedMs < prevBest
              ? { ...s.raceBestTimes, [summary.raceId]: summary.elapsedMs }
              : s.raceBestTimes;
          const won = summary.placement === 1;
          const podium = summary.placement <= 3;
          const updatedQuests = s.quests.map((q) =>
            q.kind === 'races_won' && podium && !q.claimed
              ? { ...q, progress: Math.min(q.target, q.progress + 1) }
              : q,
          );
          return {
            cash: Math.round(s.cash + summary.cashEarned),
            xp: Math.round(s.xp + summary.xpEarned),
            racesCompleted: s.racesCompleted + 1,
            racesWon: s.racesWon + (won ? 1 : 0),
            highestSpeedMph: Math.max(s.highestSpeedMph, Math.round(summary.topSpeedMph)),
            raceBestTimes: bestTimes,
            quests: updatedQuests,
            raceResult: summary,
          };
        });
      },

      claimQuest: (questId) => {
        const s = get();
        const q = s.quests.find((item) => item.id === questId);
        if (!q || q.claimed || q.progress < q.target) return false;
        set({
          cash: s.cash + q.rewardCash,
          tuningKits: s.tuningKits + q.rewardTuningKits,
          xp: s.xp + 150,
          quests: s.quests.map((item) => (item.id === questId ? { ...item, claimed: true } : item)),
        });
        s.pushToast(`Награда за задание: +€${q.rewardCash.toLocaleString()}`, 'cash');
        return true;
      },

      claimDailyReward: () => {
        const s = get();
        const today = new Date().toISOString().slice(0, 10);
        if (s.lastDailyClaimDate === today) return false;
        const reward = DAILY_REWARDS_SCHEDULE[(s.dailyStreakDay - 1) % DAILY_REWARDS_SCHEDULE.length];
        set({
          cash: s.cash + reward.cash,
          tuningKits: s.tuningKits + reward.kits,
          xp: s.xp + 120,
          lastDailyClaimDate: today,
          dailyStreakDay: s.dailyStreakDay >= 7 ? 1 : s.dailyStreakDay + 1,
        });
        s.pushToast(`Ежедневная награда (День ${reward.day}): ${reward.label}`, 'cash');
        return true;
      },

      tickPlaytime: (seconds) => {
        const s = get();
        const nextSec = s.playtimeSeconds + seconds;
        const milestones = [
          { sec: 300, cash: 10000, label: 'Бонус за 5 минут игры: +€10 000!' },
          { sec: 900, cash: 25000, label: 'Бонус за 15 минут игры: +€25 000!' },
          { sec: 1800, cash: 50000, label: 'Бонус за 30 минут игры: +€50 000!' },
        ];
        let bonusCash = 0;
        const newlyClaimed: number[] = [];
        for (const m of milestones) {
          if (nextSec >= m.sec && !s.claimedPlaytimeMilestones.includes(m.sec)) {
            bonusCash += m.cash;
            newlyClaimed.push(m.sec);
            s.pushToast(m.label, 'cash');
          }
        }
        set({
          playtimeSeconds: nextSec,
          cash: s.cash + bonusCash,
          claimedPlaytimeMilestones: newlyClaimed.length
            ? [...s.claimedPlaytimeMilestones, ...newlyClaimed]
            : s.claimedPlaytimeMilestones,
        });
      },

      redeemCode: (codeInput) => {
        const code = codeInput.trim();
        const s = get();
        const def = PROMO_CODES.find((c) => c.code === code);
        if (!def) return { ok: false, message: 'Неверный промокод (учитывается регистр).' };
        if (s.redeemedCodes.includes(code)) return { ok: false, message: 'Этот промокод уже активирован!' };
        set({
          cash: s.cash + def.rewardCash,
          tuningKits: s.tuningKits + (def.rewardTuningKits ?? 0),
          redeemedCodes: [...s.redeemedCodes, code],
        });
        s.pushToast(`Промокод активирован: ${def.label}`, 'cash');
        return { ok: true, message: `Активировано! ${def.label}` };
      },

      setTeamRole: (role) => {
        set({ teamRole: role, rpJob: role });
        const labels: Record<TeamRole, string> = {
          citizen: 'Роль: Житель города',
          police: 'Вы в полиции — сирена и радар скорости активны!',
          outlaw: 'Режим взломщика — грабьте банкоматы и хранилище банка!',
        };
        get().pushToast(labels[role], 'info');
      },

      setRpJob: (job) => {
        const mappedTeam: TeamRole = job === 'police' ? 'police' : job === 'outlaw' ? 'outlaw' : 'citizen';
        set({ rpJob: job, teamRole: mappedTeam });
        const jobRu: Record<BrookhavenJobId, string> = {
          citizen: 'Житель',
          police: 'Полиция',
          firefighter: 'Пожарный',
          doctor: 'Врач',
          barista: 'Бариста',
          student: 'Ученик',
          outlaw: 'Взломщик',
          racer: 'Гонщик',
        };
        get().pushToast(`Профессия: ${jobRu[job]}`, 'info');
      },

      updateRpProfile: (patch) =>
        set((s) => ({ rpProfile: { ...s.rpProfile, ...patch } })),

      setEquippedTool: (tool) => set({ equippedTool: tool }),

      setActiveEmote: (emote) => set({ activeEmote: emote }),

      updateBrookhavenHome: (patch) =>
        set((s) => ({ brookhavenHome: { ...s.brookhavenHome, ...patch } })),

      toggleHouseFurniture: (item) =>
        set((s) => {
          const exists = s.brookhavenHome.furniture.includes(item);
          const next = exists
            ? s.brookhavenHome.furniture.filter((x) => x !== item)
            : [...s.brookhavenHome.furniture, item];
          return { brookhavenHome: { ...s.brookhavenHome, furniture: next } };
        }),

      recordJobAction: (cashReward, label) => {
        set((s) => ({
          cash: s.cash + cashReward,
          xp: s.xp + 120,
        }));
        get().pushToast(`${label} (+€${cashReward.toLocaleString()})`, 'cash');
      },

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      setFollowingCatIds: (catIds) => set({ followingCatIds: catIds }),

      resetSave: () => {
        const starter = createStarterVehicle();
        set({
          cash: 35000,
          xp: 0,
          tuningKits: 2,
          totalMilesDriven: 0,
          highestSpeedMph: 0,
          racesCompleted: 0,
          racesWon: 0,
          ownedVehicles: [starter, createStarterBicycle()],
          activeVehicleId: starter.id,
          ownedHouses: [],
          homeHouseId: null,
          houseDisplaySlots: {},
          raceBestTimes: {},
          quests: createInitialQuests(),
          redeemedCodes: [],
          dailyStreakDay: 1,
          lastDailyClaimDate: null,
          playtimeSeconds: 0,
          claimedPlaytimeMilestones: [],
          rpJob: 'citizen',
          equippedTool: 'none',
          rpProfile: { ...DEFAULT_RP_PROFILE },
          brookhavenHome: { ...DEFAULT_BROOKHAVEN_HOME },
          settings: { ...DEFAULT_SETTINGS },
          checkpoint: null,
          followingCatIds: [],
          teamRole: 'citizen',
          raceResult: null,
        });
        get().pushToast('Сохранение сброшено к начальному профилю.', 'info');
      },
    }),
    {
      name: 'derob_driving_empire_v1',
      storage: createJSONStorage(() => profileStorage),
      skipHydration: true,
      partialize: (s) => ({
        cash: s.cash,
        xp: s.xp,
        tuningKits: s.tuningKits,
        totalMilesDriven: s.totalMilesDriven,
        highestSpeedMph: s.highestSpeedMph,
        racesCompleted: s.racesCompleted,
        racesWon: s.racesWon,
        ownedVehicles: s.ownedVehicles,
        activeVehicleId: s.activeVehicleId,
        ownedHouses: s.ownedHouses,
        homeHouseId: s.homeHouseId,
        houseDisplaySlots: s.houseDisplaySlots,
        raceBestTimes: s.raceBestTimes,
        quests: s.quests,
        redeemedCodes: s.redeemedCodes,
        dailyStreakDay: s.dailyStreakDay,
        lastDailyClaimDate: s.lastDailyClaimDate,
        playtimeSeconds: s.playtimeSeconds,
        claimedPlaytimeMilestones: s.claimedPlaytimeMilestones,
        teamRole: s.teamRole,
        rpJob: s.rpJob,
        rpProfile: s.rpProfile,
        equippedTool: s.equippedTool,
        brookhavenHome: s.brookhavenHome,
        settings: s.settings,
        checkpoint: s.checkpoint,
        followingCatIds: s.followingCatIds,
      }),
    },
  ),
);
