import type {
  AspirationType,
  ExhaustFlameColor,
  HornType,
  PaintFinish,
  PerformanceUpgrades,
  RimStyle,
  SpoilerStyle,
  VehicleSpec,
  VehicleStats,
  WrapStyle,
} from './types';

export interface UpgradeTrackInfo {
  key: keyof Pick<
    PerformanceUpgrades,
    'engine' | 'transmission' | 'brakes' | 'tires' | 'suspension' | 'nitrous' | 'weightReduction'
  >;
  label: string;
  description: string;
  maxLevel: number;
  tierNames: string[];
  baseCost: number;
}

export const PERFORMANCE_TRACKS: UpgradeTrackInfo[] = [
  {
    key: 'engine',
    label: 'Двигатель',
    description: 'Увеличивает мощность, крутящий момент и максимальную скорость.',
    maxLevel: 5,
    tierNames: ['Сток', 'Уличный ЭБУ', 'Спорт-впуск', 'Гоночный распредвал', 'Кованый Про', 'Максимум'],
    baseCost: 8500,
  },
  {
    key: 'transmission',
    label: 'Трансмиссия',
    description: 'Быстрые переключения и более высокая максимальная скорость.',
    maxLevel: 4,
    tierNames: ['Сток', 'Короткий ход', 'Спорт DCT', 'Секвентальная', 'Карбон Про'],
    baseCost: 6500,
  },
  {
    key: 'brakes',
    label: 'Тормоза',
    description: 'Короткий тормозной путь для резких городских поворотов.',
    maxLevel: 4,
    tierNames: ['Сток', 'Слотированная сталь', 'Brembo Спорт', 'Карбон-керамика', 'Карбон F1'],
    baseCost: 5000,
  },
  {
    key: 'tires',
    label: 'Шины и сцепление',
    description: 'Улучшает сцепление в поворотах и устойчивость на высокой скорости.',
    maxLevel: 4,
    tierNames: ['Всесезонные', 'Спорт Туринг', 'Полуслики', 'Трековые слики', 'Про-слики'],
    baseCost: 6000,
  },
  {
    key: 'suspension',
    label: 'Подвеска',
    description: 'Уменьшает крены кузова и улучшает прохождение неровностей.',
    maxLevel: 4,
    tierNames: ['Сток', 'Заниженные пружины', 'Спорт-койловеры', 'Трековые амортизаторы', 'Активная подвеска'],
    baseCost: 5500,
  },
  {
    key: 'nitrous',
    label: 'Нитро-ускорение',
    description: 'Мощнее рывок, больше запас и быстрее восстановление.',
    maxLevel: 4,
    tierNames: ['Сток', 'Баллон 50', 'Мокрый впрыск 100', 'Двойной баллон', 'Гипер-крио'],
    baseCost: 7000,
  },
  {
    key: 'weightReduction',
    label: 'Снижение веса',
    description: 'Облегчает кузов для быстрого разгона и резкой управляемости.',
    maxLevel: 3,
    tierNames: ['Сток', 'Карбоновый капот', 'Облегчённый салон', 'Карбоновый монокок'],
    baseCost: 9000,
  },
];

export const ASPIRATION_OPTIONS: { id: AspirationType; label: string; cost: number; desc: string }[] = [
  { id: 'na', label: 'Атмосферный', cost: 0, desc: 'Линейный отклик газа, заводской впуск.' },
  { id: 'turbo', label: 'Твин-турбо', cost: 14000, desc: '+Макс. скорость и тяга на высоких оборотах.' },
  { id: 'supercharger', label: 'Компрессор', cost: 14000, desc: '+Мгновенный рывок с места и свист нагнетателя.' },
];

export const PAINT_FINISHES: { id: PaintFinish; label: string; cost: number }[] = [
  { id: 'gloss', label: 'Глянец', cost: 0 },
  { id: 'metallic', label: 'Металлик', cost: 2500 },
  { id: 'matte', label: 'Матовый', cost: 3000 },
  { id: 'chrome', label: 'Зеркальный хром', cost: 8500 },
  { id: 'iridescent', label: 'Хамелеон', cost: 12000 },
];

export const WRAP_OPTIONS: { id: WrapStyle; label: string; cost: number }[] = [
  { id: 'none', label: 'Чистый цвет', cost: 0 },
  { id: 'stripes', label: 'Гоночные полосы', cost: 4000 },
  { id: 'carbon', label: 'Кованый карбон', cost: 7500 },
  { id: 'cyber', label: 'Неоновая сетка', cost: 9500 },
  { id: 'camo', label: 'Городской камуфляж', cost: 6000 },
  { id: 'sunset', label: 'Оранжевый закат', cost: 8000 },
];

export const RIM_OPTIONS: { id: RimStyle; label: string; cost: number }[] = [
  { id: 'stock', label: 'Заводские', cost: 0 },
  { id: 'sport5', label: '5-спицевые GT', cost: 3500 },
  { id: 'mesh', label: 'Сетчатые Deep Dish', cost: 5000 },
  { id: 'turbofan', label: 'Аэро Турбофан', cost: 6500 },
  { id: 'forged', label: 'Кованые Split-Y', cost: 9000 },
];

export const SPOILER_OPTIONS: { id: SpoilerStyle; label: string; cost: number }[] = [
  { id: 'none', label: 'Без спойлера', cost: 0 },
  { id: 'lip', label: 'Карбоновая губа', cost: 3200 },
  { id: 'gt', label: 'Антикрыло GT', cost: 6800 },
  { id: 'swan', label: 'Трековый спойлер', cost: 11500 },
];

export const EXHAUST_FLAME_OPTIONS: { id: ExhaustFlameColor; label: string; hex: string; cost: number }[] = [
  { id: 'orange', label: 'Янтарь', hex: '#f97316', cost: 0 },
  { id: 'blue', label: 'Кобальт', hex: '#3b82f6', cost: 3500 },
  { id: 'cyan', label: 'Плазма', hex: '#06b6d4', cost: 4500 },
  { id: 'purple', label: 'Ультра', hex: '#a855f7', cost: 5500 },
  { id: 'green', label: 'Лайм', hex: '#22c55e', cost: 5500 },
];

export const HORN_OPTIONS: { id: HornType; label: string; cost: number }[] = [
  { id: 'standard', label: 'Стандартный', cost: 0 },
  { id: 'sport', label: 'Спортивный', cost: 1500 },
  { id: 'airhorn', label: 'Пневмогудок', cost: 2500 },
  { id: 'classic', label: 'Классический', cost: 3500 },
];

export function getUpgradeCost(baseCost: number, currentLevel: number, vehiclePrice: number): number {
  const tierScale = Math.max(0.75, Math.min(3.5, 0.75 + vehiclePrice / 450000));
  return Math.round(baseCost * Math.pow(1.65, currentLevel) * tierScale);
}

/**
 * Computes effective vehicle stats after all performance upgrades are applied.
 */
export function computeEffectiveStats(spec: VehicleSpec, u: PerformanceUpgrades): VehicleStats {
  const turboTopBonus = u.aspiration === 'turbo' ? 14 + u.aspirationLevel * 6 : 0;
  const superAccelBonus = u.aspiration === 'supercharger' ? 0.35 + u.aspirationLevel * 0.12 : 0;
  const turboAccelBonus = u.aspiration === 'turbo' ? 0.2 + u.aspirationLevel * 0.08 : 0;

  const topSpeedMph = Math.round(
    spec.stats.topSpeedMph +
      u.engine * 8.5 +
      u.transmission * 4 +
      turboTopBonus +
      (u.aspiration === 'supercharger' ? 7 + u.aspirationLevel * 3 : 0),
  );

  const zeroToSixty = Math.max(
    1.35,
    Number(
      (
        spec.stats.zeroToSixty -
        u.engine * 0.22 -
        u.transmission * 0.14 -
        u.weightReduction * 0.16 -
        u.tires * 0.08 -
        superAccelBonus -
        turboAccelBonus
      ).toFixed(2),
    ),
  );

  const handling = Math.min(100, Math.round(spec.stats.handling + u.tires * 4 + u.suspension * 3.5 + u.weightReduction * 2));
  const braking = Math.min(100, Math.round(spec.stats.braking + u.brakes * 5.5 + u.tires * 2 + u.weightReduction * 1.5));
  const boost = Math.min(100, Math.round(spec.stats.boost + u.nitrous * 6 + (u.aspiration !== 'na' ? 4 : 0)));

  return { topSpeedMph, zeroToSixty, handling, braking, boost };
}

export const PAINT_PRESETS = [
  '#dc2626',
  '#f97316',
  '#eab308',
  '#84cc16',
  '#10b981',
  '#06b6d4',
  '#2563eb',
  '#6366f1',
  '#a855f7',
  '#ec4899',
  '#f8fafc',
  '#94a3b8',
  '#334155',
  '#0f172a',
];
