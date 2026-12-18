import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Gauge,
  Play,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import type { VehicleCategory } from '../data/types';
import { VEHICLE_CATALOG } from '../data/vehicles';
import type { GameEngine } from '../engine/GameEngine';
import { useGameStore } from '../store/useGameStore';

interface Props {
  engineRef: React.RefObject<GameEngine | null>;
}

const CATEGORY_LABELS: Record<'All' | VehicleCategory, string> = {
  All: 'Все',
  Starter: 'Стартовые',
  Sedan: 'Седаны',
  Muscle: 'Маслкары',
  JDM: 'JDM',
  SUV: 'Внедорожники',
  Sports: 'Спорткары',
  Supercar: 'Суперкары',
  Hypercar: 'Гиперкары',
  Police: 'Спецслужбы',
  Motorcycle: 'Мотоциклы',
  Bicycle: 'Велосипеды',
  Boat: 'Катера',
  Aircraft: 'Авиация',
};

const CATEGORIES: ('All' | VehicleCategory)[] = [
  'All',
  'Starter',
  'Sedan',
  'Muscle',
  'JDM',
  'SUV',
  'Sports',
  'Supercar',
  'Hypercar',
  'Police',
  'Motorcycle',
  'Bicycle',
  'Boat',
  'Aircraft',
];

export const DealershipModal: React.FC<Props> = ({ engineRef }) => {
  const cash = useGameStore((s) => s.cash);
  const ownedVehicles = useGameStore((s) => s.ownedVehicles);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const setPreviewSpec = useGameStore((s) => s.setDealershipPreviewSpecId);
  const buyVehicle = useGameStore((s) => s.buyVehicle);

  const [category, setCategory] = useState<'All' | VehicleCategory>('All');
  const [sortBy, setSortBy] = useState<'price_asc' | 'price_desc' | 'speed' | 'handling'>('price_asc');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('scuderia-458-italia');

  const filtered = useMemo(() => {
    return VEHICLE_CATALOG.filter((v) => {
      if (category !== 'All' && v.category !== category) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return v.name.toLowerCase().includes(q) || v.brand.toLowerCase().includes(q) || v.category.toLowerCase().includes(q);
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'speed') return b.stats.topSpeedMph - a.stats.topSpeedMph;
      return b.stats.handling - a.stats.handling;
    });
  }, [category, sortBy, search]);

  const selected = useMemo(
    () => VEHICLE_CATALOG.find((v) => v.id === selectedId) ?? filtered[0] ?? VEHICLE_CATALOG[0],
    [selectedId, filtered],
  );

  // Drive the live 3D Showroom Turntable camera!
  useEffect(() => {
    setPreviewSpec(selected.id);
    return () => setPreviewSpec(null);
  }, [selected.id, setPreviewSpec]);

  const isOwned = ownedVehicles.some((ov) => ov.specId === selected.id);
  const canAfford = cash >= selected.price;

  const handleBuy = () => {
    const res = buyVehicle(selected.id);
    if (res.ok && res.vehicle) {
      engineRef.current?.spawnOwnedVehicle(res.vehicle, undefined, undefined, true);
      setActiveModal('none');
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between p-4"
      data-testid="dealership-modal"
    >
      {/* Top Bar: Title, Search, Sort & Close */}
      <div className="pointer-events-auto de-glass rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg">
            <ShoppingBag className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="font-racing text-xl font-bold tracking-wide text-white">АВТОСАЛОН</h2>
            <p className="text-xs text-slate-400">Вращайте 3D-подиум · Тест-драйв или покупка любого транспорта</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск транспорта..."
              className="bg-slate-900/80 border border-white/15 rounded-xl pl-9 pr-3 py-1.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 w-44"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="bg-slate-900/80 border border-white/15 rounded-xl px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-cyan-400"
          >
            <option value="price_asc">Цена: по возрастанию</option>
            <option value="price_desc">Цена: по убыванию</option>
            <option value="speed">Макс. скорость</option>
            <option value="handling">Управляемость</option>
          </select>

          <div className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 font-racing font-bold text-emerald-300 text-sm">
            €{cash.toLocaleString()}
          </div>

          <button
            onClick={() => setActiveModal('none')}
            className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/30 text-slate-200 transition"
            data-testid="close-modal-btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Middle Area: Left Category Pills + Center Clear 3D Turntable + Right Spec Sheet */}
      <div className="flex items-center justify-between gap-4 my-auto py-3">
        {/* Left Category Rail */}
        <div className="pointer-events-auto de-glass rounded-2xl p-2 flex flex-col gap-1 max-h-[370px] overflow-y-auto w-36">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`text-left px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                category === cat
                  ? 'bg-cyan-500 text-slate-950 font-bold shadow'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        {/* Right Vehicle Specs & Buy Card */}
        <div className="pointer-events-auto de-glass rounded-2xl p-4 w-[330px] flex flex-col gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-400">
                {selected.brand} · {selected.year}
              </span>
              {selected.isLimited && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-[10px] font-bold text-amber-300 flex items-center gap-1">
                  <Crown className="w-3 h-3" /> ЛИМИТ
                </span>
              )}
            </div>
            <h3 className="font-racing text-2xl font-bold text-white mt-0.5">{selected.name}</h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">{selected.description}</p>
          </div>

          {/* Badges */}
          <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
            <span className="px-2 py-0.5 rounded-md bg-white/10 text-slate-200">{CATEGORY_LABELS[selected.category]}</span>
            <span className="px-2 py-0.5 rounded-md bg-white/10 text-sky-300">{selected.drivetrain}</span>
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300">
              {selected.cashPerMileMultiplier.toFixed(1)}x €/км
            </span>
            {selected.bodykitSupported && (
              <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-300">Обвесы</span>
            )}
          </div>

          {/* Stat Bars */}
          <div className="space-y-2 pt-1">
            {[
              { label: 'Макс. скорость', val: `${Math.round(selected.stats.topSpeedMph * 1.60934)} КМ/Ч`, pct: (selected.stats.topSpeedMph / 330) * 100 },
              { label: '0–100 км/ч', val: `${selected.stats.zeroToSixty} с`, pct: Math.max(15, (1 - (selected.stats.zeroToSixty - 1.5) / 6.5) * 100) },
              { label: 'Управляемость', val: `${selected.stats.handling}/100`, pct: selected.stats.handling },
              { label: 'Тормоза', val: `${selected.stats.braking}/100`, pct: selected.stats.braking },
              { label: 'Нитро', val: `${selected.stats.boost}/100`, pct: selected.stats.boost },
            ].map((s) => (
              <div key={s.label}>
                <div className="flex justify-between text-xs mb-0.5">
                  <span className="text-slate-400">{s.label}</span>
                  <span className="font-racing font-bold text-white">{s.val}</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400"
                    style={{ width: `${Math.min(100, Math.max(8, s.pct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Цена</span>
              <span className="font-racing text-2xl font-bold text-emerald-400">
                {selected.price === 0 ? 'БЕСПЛАТНО' : `€${selected.price.toLocaleString()}`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => engineRef.current?.startTestDrive(selected.id)}
                className="py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
              >
                <Play className="w-3.5 h-3.5" /> Тест-драйв
              </button>
              <button
                onClick={handleBuy}
                disabled={!canAfford}
                data-testid="buy-vehicle-btn"
                className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  canAfford
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400 hover:brightness-110 text-slate-950 shadow-lg'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {isOwned ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5" /> Купить ещё
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" /> Купить
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Scrollable Vehicle Carousel */}
      <div className="pointer-events-auto de-glass rounded-2xl p-2.5 flex items-center gap-2.5 overflow-x-auto">
        {filtered.map((v) => {
          const owned = ownedVehicles.some((ov) => ov.specId === v.id);
          const active = selected.id === v.id;
          return (
            <button
              key={v.id}
              onClick={() => setSelectedId(v.id)}
              data-testid={`dealer-card-${v.id}`}
              className={`shrink-0 w-48 text-left p-2.5 rounded-xl border transition ${
                active
                  ? 'bg-cyan-500/20 border-cyan-400 shadow-[0_0_18px_rgba(0,210,255,0.25)]'
                  : 'bg-slate-900/70 border-white/10 hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="w-3.5 h-3.5 rounded-full border border-white/30" style={{ background: v.defaultColor }} />
                <span className="text-[10px] font-bold uppercase text-slate-400">{CATEGORY_LABELS[v.category]}</span>
              </div>
              <div className="font-racing font-bold text-sm text-white truncate">{v.name}</div>
              <div className="flex items-center justify-between mt-1.5">
                <span className="text-xs font-bold text-emerald-400">
                  {v.price === 0 ? 'Стартовый' : `€${v.price.toLocaleString()}`}
                </span>
                <span className="text-[10px] text-slate-400 flex items-center gap-0.5">
                  <Gauge className="w-3 h-3" /> {Math.round(v.stats.topSpeedMph * 1.60934)}
                </span>
              </div>
              {owned && (
                <div className="mt-1 text-[10px] font-bold text-cyan-300 uppercase tracking-wider">В гараже</div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
