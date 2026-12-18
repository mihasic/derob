export interface PromoCodeDef {
  code: string;
  rewardCash: number;
  rewardTuningKits?: number;
  label: string;
}

export const PROMO_CODES: PromoCodeDef[] = [
  { code: 'START', rewardCash: 50000, rewardTuningKits: 1, label: 'Стартовый бонус (€50 000 + 1 набор тюнинга)' },
  { code: 'CANAL', rewardCash: 75000, rewardTuningKits: 1, label: 'Городской бонус (€75 000 + 1 набор)' },
  { code: 'PORT', rewardCash: 75000, rewardTuningKits: 2, label: 'Портовый бонус (€75 000 + 2 набора)' },
  { code: 'TURBO', rewardCash: 100000, label: 'Грант на турбо-тюнинг (€100 000)' },
  { code: 'BACONHAIR', rewardCash: 250000, rewardTuningKits: 3, label: 'Классический бонус (€250 000 + 3 набора)' },
];
