import React, { useState } from 'react';
import {
  Award,
  Check,
  Gift,
  Home,
  MapPin,
  Navigation,
  Settings,
  Shield,
  Skull,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { HOUSE_CATALOG } from '../data/houses';
import { getVehicleSpec } from '../data/vehicles';
import { MAP_POIS } from '../world/WayfortMap';
import {
  BROOKHAVEN_HOUSE_CATALOG,
  type FurnitureId,
} from '../world/BrookhavenHouseManager';
import type { GameEngine } from '../engine/GameEngine';
import { getLicenseForXp, useGameStore } from '../store/useGameStore';
import type { TimeOfDayMode } from '../data/types';

interface Props {
  engineRef: React.RefObject<GameEngine | null>;
}

const POI_CATEGORY_RU: Record<string, string> = {
  dealership: 'Салон',
  garage: 'Гараж',
  house: 'Дом',
  landmark: 'Локация',
  job: 'Служба',
  race: 'Гонка',
};

export const MapModal: React.FC<Props> = ({ engineRef }) => {
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  return (
    <div className="fixed inset-0 z-40 pointer-events-auto bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4" data-testid="map-modal">
      <div className="de-glass rounded-3xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-teal-600 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-racing text-xl font-bold text-white">КАРТА И ТЕЛЕПОРТ</h2>
              <p className="text-xs text-slate-400">Мгновенный переход в любую точку города, к дому, в порт или аэропорт</p>
            </div>
          </div>
          <button onClick={() => setActiveModal('none')} className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/30" data-testid="close-modal-btn">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-y-auto">
          {MAP_POIS.map((poi) => (
            <div
              key={poi.id}
              className="rounded-2xl bg-slate-900/80 border border-white/10 p-3.5 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: poi.color }} />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{POI_CATEGORY_RU[poi.category] ?? poi.category}</span>
                </div>
                <div className="font-racing font-bold text-base text-white mt-0.5">{poi.name}</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    engineRef.current?.setGpsTarget(poi.name, poi.pos);
                    setActiveModal('none');
                  }}
                  className="py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-cyan-200 flex items-center justify-center gap-1"
                >
                  <Navigation className="w-3.5 h-3.5" /> Маршрут
                </button>
                <button
                  onClick={() => {
                    engineRef.current?.teleportTo(poi.pos, poi.heading ?? 0);
                    setActiveModal('none');
                  }}
                  data-testid={`teleport-${poi.id}`}
                  className="py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold"
                >
                  Телепорт
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const QuestsModal: React.FC = () => {
  const quests = useGameStore((s) => s.quests);
  const xp = useGameStore((s) => s.xp);
  const claimQuest = useGameStore((s) => s.claimQuest);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const { current: license, next: nextLicense } = getLicenseForXp(xp);

  return (
    <div className="fixed inset-0 z-40 pointer-events-auto bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4" data-testid="quests-modal">
      <div className="de-glass rounded-3xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center">
              <Gift className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h2 className="font-racing text-xl font-bold text-white">ЗАДАНИЯ И ПРАВА</h2>
              <p className="text-xs text-slate-400">Выполняйте задания, получайте наборы тюнинга и повышайте уровень прав</p>
            </div>
          </div>
          <button onClick={() => setActiveModal('none')} className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/30" data-testid="close-modal-btn">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* License Progression Card */}
          <div className="rounded-2xl bg-gradient-to-r from-indigo-950/90 to-slate-900/90 border border-indigo-400/30 p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Award className="w-9 h-9 text-amber-400" />
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">Уровень прав {license.tier}</div>
                <div className="font-racing text-xl font-bold text-white">{license.name}</div>
                <div className="text-xs text-emerald-400">Бонус за гонки: {license.payoutBonus.toFixed(2)}x</div>
              </div>
            </div>
            <div className="w-52">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-400">{xp.toLocaleString()} XP</span>
                <span className="text-indigo-300">{nextLicense ? `${nextLicense.minXp.toLocaleString()} XP` : 'МАКС.'}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-400 to-cyan-400"
                  style={{ width: `${nextLicense ? Math.min(100, (xp / nextLicense.minXp) * 100) : 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Active Quests */}
          <div className="space-y-2.5">
            <h3 className="font-racing text-sm font-bold uppercase tracking-wider text-cyan-300">Активные задания</h3>
            {quests.map((q) => {
              const ready = !q.claimed && q.progress >= q.target;
              const pct = Math.min(100, (q.progress / q.target) * 100);
              return (
                <div key={q.id} className="rounded-2xl bg-slate-900/80 border border-white/10 p-3.5 flex items-center justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white">{q.title}</span>
                      <span className="text-[11px] text-emerald-400 font-bold">+€{q.rewardCash.toLocaleString()}</span>
                      {q.rewardTuningKits > 0 && <span className="text-[11px] text-purple-300 font-bold">+{q.rewardTuningKits} набор</span>}
                    </div>
                    <p className="text-xs text-slate-400">{q.description}</p>
                    <div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-cyan-400" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <button
                    onClick={() => claimQuest(q.id)}
                    disabled={!ready}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 ${
                      q.claimed
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : ready
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {q.claimed ? 'Получено ✓' : ready ? 'Забрать' : `${q.progress.toFixed(1)}/${q.target}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const JobsModal: React.FC<Props> = ({ engineRef }) => {
  const teamRole = useGameStore((s) => s.teamRole);
  const setTeamRole = useGameStore((s) => s.setTeamRole);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const roles = [
    {
      id: 'citizen' as const,
      title: 'Житель',
      icon: Users,
      accent: 'from-cyan-400 to-blue-600',
      desc: 'Свободные поездки, встречи автолюбителей, автосалоны, дома и гонки.',
      actionLabel: 'Выбрать «Житель»',
    },
    {
      id: 'police' as const,
      title: 'Полиция',
      icon: Shield,
      accent: 'from-blue-500 to-indigo-700',
      desc: 'Включает радар скорости, сирену [U] и погони по шоссе (€18 500 за задержание!).',
      actionLabel: 'Вступить в полицию',
    },
    {
      id: 'outlaw' as const,
      title: 'Взломщик',
      icon: Skull,
      accent: 'from-rose-500 to-red-700',
      desc: 'Взламывайте банкоматы (€12 500) и хранилище банка (€35 000), затем скрывайтесь на складе в порту.',
      actionLabel: 'Стать взломщиком',
    },
  ];

  return (
    <div className="fixed inset-0 z-40 pointer-events-auto bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4" data-testid="jobs-modal">
      <div className="de-glass rounded-3xl w-full max-w-3xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-racing text-2xl font-bold text-white">РОЛИ И ПРОФЕССИИ</h2>
            <p className="text-xs text-slate-400">Выбирайте роль и зарабатывайте евро в городе</p>
          </div>
          <button onClick={() => setActiveModal('none')} className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/30" data-testid="close-modal-btn">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {roles.map((r) => {
            const Icon = r.icon;
            const active = teamRole === r.id;
            return (
              <div
                key={r.id}
                className={`rounded-2xl p-4 border flex flex-col justify-between gap-4 ${
                  active ? 'bg-white/10 border-cyan-400' : 'bg-slate-900/80 border-white/10'
                }`}
              >
                <div>
                  <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${r.accent} flex items-center justify-center mb-3`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="font-racing text-lg font-bold text-white">{r.title}</h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">{r.desc}</p>
                </div>
                <button
                  onClick={() => {
                    setTeamRole(r.id);
                    if (r.id === 'outlaw') {
                      engineRef.current?.setGpsTarget('Банкомат в центре', { x: -34, y: 0.5, z: 26 });
                    } else {
                      engineRef.current?.setGpsTarget(null);
                    }
                    setActiveModal('none');
                  }}
                  data-testid={`select-role-${r.id}`}
                  className={`w-full py-2 rounded-xl text-xs font-bold transition ${
                    active ? 'bg-emerald-500 text-slate-950' : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  {active ? 'Активная роль ✓' : r.actionLabel}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const HousesModal: React.FC<Props> = ({ engineRef }) => {
  const cash = useGameStore((s) => s.cash);
  const ownedHouses = useGameStore((s) => s.ownedHouses);
  const ownedVehicles = useGameStore((s) => s.ownedVehicles);
  const displaySlots = useGameStore((s) => s.houseDisplaySlots);
  const bhHome = useGameStore((s) => s.brookhavenHome);
  const updateBhHome = useGameStore((s) => s.updateBrookhavenHome);
  const toggleFurniture = useGameStore((s) => s.toggleHouseFurniture);
  const buyHouse = useGameStore((s) => s.buyHouse);
  const assignSlot = useGameStore((s) => s.assignHouseSlot);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const [tab, setTab] = useState<'brookhaven' | 'estates'>('brookhaven');

  const furnitureOptions: { id: FurnitureId; label: string }[] = [
    { id: 'sofa', label: '🛋️ Гостиная и диван' },
    { id: 'tv', label: '📺 Большой 4K ТВ' },
    { id: 'bed', label: '🛏️ Спальня и шкаф' },
    { id: 'gaming', label: '🖥️ Игровой ПК-стол' },
    { id: 'arcade', label: '🕹️ Аркадный автомат' },
    { id: 'dining', label: '🍽️ Кухня и столовая' },
  ];

  return (
    <div className="fixed inset-0 z-40 pointer-events-auto bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4" data-testid="houses-modal">
      <div className="de-glass rounded-3xl w-full max-w-4xl max-h-[86vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-400 to-fuchsia-600 flex items-center justify-center">
              <Home className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-racing text-xl font-bold text-white">МОЙ ДОМ И ОСОБНЯКИ</h2>
              <p className="text-xs text-slate-400">Обустраивайте свой дом с комнатами и открывающимися дверьми или покупайте виллы</p>
            </div>
          </div>
          <button onClick={() => setActiveModal('none')} className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/30" data-testid="close-modal-btn">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-3 flex gap-2 border-b border-white/10 pb-3">
          <button
            onClick={() => setTab('brookhaven')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              tab === 'brookhaven' ? 'bg-purple-500 text-white' : 'bg-white/10 text-slate-300'
            }`}
          >
            🏡 Мой дом у канала (Бесплатно)
          </button>
          <button
            onClick={() => setTab('estates')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              tab === 'estates' ? 'bg-cyan-500 text-slate-950' : 'bg-white/10 text-slate-300'
            }`}
          >
            🚗 Виллы и гаражи
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {tab === 'brookhaven' && (
            <div className="space-y-4">
              {/* House Style & Teleport */}
              <div className="rounded-2xl bg-slate-900/80 border border-purple-400/30 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold uppercase text-purple-300">Участок №1 · 2 этажа, 8 комнат, балкон, 7 дверей и сейф</div>
                    <div className="font-racing text-lg font-bold text-white">Личный дом на канале</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        updateBhHome({ spawned: true });
                        engineRef.current?.teleportToHome();
                        setActiveModal('none');
                      }}
                      data-testid="teleport-bh-home-btn"
                      className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs"
                    >
                      Телепорт к дому
                    </button>
                    <button
                      onClick={() => updateBhHome({ spawned: !bhHome.spawned })}
                      className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-slate-200"
                    >
                      {bhHome.spawned ? 'Убрать дом' : 'Построить дом'}
                    </button>
                  </div>
                </div>

                <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Выберите дом (6 бесплатных домов — меняется сразу!)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {BROOKHAVEN_HOUSE_CATALOG.map((preset) => {
                    const selected = bhHome.style === preset.id && bhHome.spawned;
                    return (
                      <button
                        key={preset.id}
                        onClick={() =>
                          updateBhHome({
                            style: preset.id,
                            wallColor: preset.wallColor,
                            accentColor: preset.accentColor,
                            spawned: true,
                          })
                        }
                        data-testid={`bh-house-style-${preset.id}`}
                        className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between gap-2 bg-gradient-to-br ${preset.previewBg} ${
                          selected
                            ? 'border-amber-300 ring-2 ring-amber-400/50 text-white shadow-lg'
                            : 'border-white/15 hover:border-white/40 text-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-2xl leading-none">{preset.emoji}</span>
                            <span className="font-racing font-bold text-sm leading-tight text-white">
                              {preset.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/50"
                              style={{ background: preset.wallColor }}
                            />
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/50"
                              style={{ background: preset.roofColor }}
                            />
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-snug">{preset.subtitle}</p>
                        <div
                          className={`text-[11px] font-bold uppercase tracking-wider ${
                            selected ? 'text-emerald-300' : 'text-cyan-300'
                          }`}
                        >
                          {selected ? '✓ Выбран сейчас' : 'Выбрать этот дом'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* House Controls (Lock, Lights, Paint, Fire Disaster!) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="rounded-2xl bg-slate-900/80 border border-white/10 p-4 space-y-3">
                  <div className="font-racing text-sm font-bold text-cyan-300 uppercase">Управление домом</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => updateBhHome({ doorLocked: !bhHome.doorLocked })}
                      data-testid="bh-toggle-lock-btn"
                      className={`py-2 rounded-xl text-xs font-bold border ${
                        bhHome.doorLocked ? 'bg-rose-500/30 border-rose-400 text-rose-200' : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      }`}
                    >
                      {bhHome.doorLocked ? '🔒 Вход ЗАПЕРТ' : '🔓 Вход ОТКРЫТ'}
                    </button>
                    <button
                      onClick={() => updateBhHome({ lightsOn: !bhHome.lightsOn })}
                      className={`py-2 rounded-xl text-xs font-bold border ${
                        bhHome.lightsOn ? 'bg-amber-400/25 border-amber-300 text-amber-200' : 'bg-slate-800 border-white/10 text-slate-400'
                      }`}
                    >
                      {bhHome.lightsOn ? '💡 Свет ВКЛ' : '🌑 Свет ВЫКЛ'}
                    </button>
                  </div>

                  <button
                    onClick={() => updateBhHome({ onFire: !bhHome.onFire, spawned: true })}
                    data-testid="bh-toggle-fire-btn"
                    className={`w-full py-2.5 rounded-xl text-xs font-bold border transition ${
                      bhHome.onFire
                        ? 'bg-orange-500/40 border-orange-400 text-white animate-pulse'
                        : 'bg-orange-500/15 hover:bg-orange-500/30 border-orange-400/40 text-orange-200'
                    }`}
                  >
                    {bhHome.onFire ? '🔥 ПОЖАР В ДОМЕ! (Потушите 🧯 за +€5k!)' : '🔥 Устроить пожар в доме'}
                  </button>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <div className="text-[11px] font-bold text-slate-400 mb-1">Цвет стен</div>
                      <input
                        type="color"
                        value={bhHome.wallColor}
                        onChange={(e) => updateBhHome({ wallColor: e.target.value })}
                        className="w-full h-8 rounded-lg cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-slate-400 mb-1">Крыша и неон</div>
                      <input
                        type="color"
                        value={bhHome.accentColor}
                        onChange={(e) => updateBhHome({ accentColor: e.target.value })}
                        className="w-full h-8 rounded-lg cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* Placeable Interior Furniture */}
                <div className="rounded-2xl bg-slate-900/80 border border-white/10 p-4 space-y-2.5">
                  <div className="font-racing text-sm font-bold text-pink-300 uppercase">Мебель в комнатах</div>
                  <div className="grid grid-cols-2 gap-2">
                    {furnitureOptions.map((item) => {
                      const placed = bhHome.furniture.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          onClick={() => toggleFurniture(item.id)}
                          className={`p-2.5 rounded-xl border text-xs font-bold text-left ${
                            placed ? 'bg-pink-500/25 border-pink-400 text-white' : 'bg-slate-950/60 border-white/10 text-slate-400'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'estates' && HOUSE_CATALOG.map((house) => {
            const owned = ownedHouses.includes(house.id);
            const slots = displaySlots[house.id] ?? Array(house.garageSlots).fill(null);
            return (
              <div key={house.id} className="rounded-2xl bg-slate-900/80 border border-white/10 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-purple-300">
                      {house.district} · Парковка на {house.garageSlots} авто
                    </span>
                    <h3 className="font-racing text-xl font-bold text-white">{house.name}</h3>
                    <p className="text-xs text-slate-400">{house.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {owned ? (
                      <button
                        onClick={() => {
                          engineRef.current?.teleportTo(house.spawnPos, house.spawnHeading);
                          setActiveModal('none');
                        }}
                        className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs"
                      >
                        Телепорт домой
                      </button>
                    ) : (
                      <button
                        onClick={() => buyHouse(house.id)}
                        disabled={cash < house.price}
                        className={`px-4 py-2 rounded-xl text-xs font-bold ${
                          cash >= house.price
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500'
                        }`}
                      >
                        Купить (€{house.price.toLocaleString()})
                      </button>
                    )}
                  </div>
                </div>

                {owned && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-white/10">
                    {slots.map((assignedId, idx) => (
                      <div key={idx} className="rounded-xl bg-slate-950/70 p-2 border border-white/10">
                        <div className="text-[10px] font-bold text-slate-400 mb-1">Место №{idx + 1}</div>
                        <select
                          value={assignedId ?? ''}
                          onChange={(e) => {
                            assignSlot(house.id, idx, e.target.value || null);
                            setTimeout(() => engineRef.current?.refreshHouseDisplays(), 0);
                          }}
                          className="w-full bg-slate-900 border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
                        >
                          <option value="">Пусто</option>
                          {ownedVehicles.map((ov) => (
                            <option key={ov.id} value={ov.id}>
                              {getVehicleSpec(ov.specId).name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const CafeModal: React.FC<Props> = ({ engineRef }) => {
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const menuItems: {
    id: 'coffee' | 'soda' | 'burger' | 'pizza' | 'donut' | 'icecream';
    emoji: string;
    name: string;
    kind: 'drink' | 'food';
    desc: string;
    accent: string;
  }[] = [
    {
      id: 'coffee',
      emoji: '☕',
      name: 'Ароматный кофе',
      kind: 'drink',
      desc: 'Тёплый эспрессо или капучино. Даёт ускорение бега!',
      accent: 'from-amber-600/30 to-emerald-700/30 border-emerald-400/35',
    },
    {
      id: 'soda',
      emoji: '🥤',
      name: 'Шипучая газировка',
      kind: 'drink',
      desc: 'Холодная кола / лимонад с трубочкой и пузырьками!',
      accent: 'from-rose-500/30 to-sky-500/30 border-sky-400/35',
    },
    {
      id: 'burger',
      emoji: '🍔',
      name: 'Сочный бургер',
      kind: 'food',
      desc: 'Свежая булочка, котлета, сыр и хрустящая зелень.',
      accent: 'from-amber-500/30 to-orange-600/30 border-amber-400/35',
    },
    {
      id: 'pizza',
      emoji: '🍕',
      name: 'Горячая пицца',
      kind: 'food',
      desc: 'Кусочек румяной пиццы с сыром и пепперони.',
      accent: 'from-yellow-500/30 to-red-500/30 border-yellow-400/35',
    },
    {
      id: 'donut',
      emoji: '🍩',
      name: 'Розовый пончик',
      kind: 'food',
      desc: 'Нежный пончик в глазури из городской пекарни.',
      accent: 'from-pink-500/30 to-fuchsia-500/30 border-pink-400/35',
    },
    {
      id: 'icecream',
      emoji: '🍦',
      name: 'Мороженое',
      kind: 'food',
      desc: 'Два шарика сливочного мороженого в хрустящем рожке.',
      accent: 'from-cyan-400/30 to-pink-400/30 border-cyan-400/35',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
      data-testid="cafe-modal"
    >
      <div className="de-glass rounded-3xl w-full max-w-3xl max-h-[86vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-amber-500 flex items-center justify-center text-xl">
              ☕
            </div>
            <div>
              <h2 className="font-racing text-xl font-bold text-white">КОФЕЙНЯ И ЕДА</h2>
              <p className="text-xs text-slate-400">
                Закажите кофе, газировку или вкусную еду — можно держать в руках и пить/есть!
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                engineRef.current?.teleportToCafe();
                setActiveModal('none');
              }}
              data-testid="teleport-cafe-btn"
              className="px-3.5 py-2 rounded-xl bg-emerald-500/25 border border-emerald-400/45 hover:bg-emerald-500/40 text-emerald-200 font-bold text-xs transition"
            >
              📍 Пойти в кафе
            </button>
            <button
              onClick={() => setActiveModal('none')}
              className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/30"
              data-testid="close-modal-btn"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 overflow-y-auto">
          {menuItems.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl p-4 border bg-gradient-to-br ${item.accent} flex flex-col justify-between gap-3`}
            >
              <div>
                <div className="text-3xl leading-none mb-2">{item.emoji}</div>
                <div className="font-racing font-bold text-base text-white">{item.name}</div>
                <p className="text-xs text-slate-300 mt-1 leading-snug">{item.desc}</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <button
                  onClick={() => {
                    engineRef.current?.orderCafeItem(item.id, true);
                    setActiveModal('none');
                  }}
                  data-testid={`cafe-consume-${item.id}`}
                  className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
                >
                  {item.kind === 'drink' ? 'Выпить сейчас' : 'Съесть сейчас'}
                </button>
                <button
                  onClick={() => {
                    engineRef.current?.orderCafeItem(item.id, false);
                    setActiveModal('none');
                  }}
                  data-testid={`cafe-hold-${item.id}`}
                  className="w-full py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs transition"
                >
                  Взять в руки
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const SettingsModal: React.FC = () => {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const redeemCode = useGameStore((s) => s.redeemCode);
  const resetSave = useGameStore((s) => s.resetSave);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const [codeInput, setCodeInput] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    const res = redeemCode(codeInput);
    setCodeFeedback({ ok: res.ok, msg: res.message });
    if (res.ok) setCodeInput('');
  };

  return (
    <div className="fixed inset-0 z-40 pointer-events-auto bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4" data-testid="settings-modal">
      <div className="de-glass rounded-3xl w-full max-w-3xl max-h-[86vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center">
              <Settings className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-racing text-xl font-bold text-white">НАСТРОЙКИ И ПРОМОКОДЫ</h2>
              <p className="text-xs text-slate-400">Графика, управление, промокоды, клавиши и авторы 3D-моделей</p>
            </div>
          </div>
          <button onClick={() => setActiveModal('none')} className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/30" data-testid="close-modal-btn">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto">
          {/* Promo Codes Box */}
          <div className="rounded-2xl bg-slate-900/80 border border-amber-400/30 p-4 space-y-2.5 md:col-span-2">
            <div className="flex items-center gap-2 text-amber-300 font-racing font-bold text-sm uppercase">
              <Ticket className="w-4 h-4" /> Активация промокодов
            </div>
            <form onSubmit={handleRedeem} className="flex gap-2">
              <input
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Попробуйте: START, CANAL, PORT, TURBO, BACONHAIR..."
                data-testid="promo-code-input"
                className="flex-1 bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
              />
              <button
                type="submit"
                data-testid="redeem-code-btn"
                className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center gap-1"
              >
                <Check className="w-4 h-4" /> Ввести
              </button>
            </form>
            {codeFeedback && (
              <div className={`text-xs font-semibold ${codeFeedback.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                {codeFeedback.msg}
              </div>
            )}
          </div>

          {/* Driving & HUD Preferences */}
          <div className="rounded-2xl bg-slate-900/80 border border-white/10 p-4 space-y-3">
            <h3 className="font-racing text-sm font-bold text-cyan-300 uppercase">Игра и интерфейс</h3>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Единицы скорости</span>
              <div className="flex gap-1">
                {(['kmh', 'mph'] as const).map((u) => (
                  <button
                    key={u}
                    onClick={() => updateSettings({ units: u })}
                    className={`px-3 py-1 rounded-lg font-bold uppercase ${
                      settings.units === u ? 'bg-cyan-500 text-slate-950' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {u === 'kmh' ? 'КМ/Ч' : 'МИЛЬ/Ч'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Время суток</span>
              <select
                value={settings.timeOfDay}
                onChange={(e) => updateSettings({ timeOfDay: e.target.value as TimeOfDayMode })}
                data-testid="time-of-day-select"
                className="bg-slate-950 border border-white/15 rounded-lg px-2 py-1 text-white"
              >
                <option value="noon">Солнечный день</option>
                <option value="morning">Утро</option>
                <option value="sunset">Закат</option>
                <option value="night">Ночь</option>
                <option value="auto">Динамический цикл</option>
              </select>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Графика / Тени</span>
              <select
                value={settings.graphicsQuality}
                onChange={(e) => updateSettings({ graphicsQuality: e.target.value as 'low' | 'medium' | 'high' })}
                className="bg-slate-950 border border-white/15 rounded-lg px-2 py-1 text-white"
              >
                <option value="high">Высокая (2K тени)</option>
                <option value="medium">Средняя</option>
                <option value="low">Низкая (быстрее)</option>
              </select>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Планшет / Сенсор</span>
              <select
                value={settings.touchControls}
                onChange={(e) => updateSettings({ touchControls: e.target.value as 'auto' | 'on' | 'off' })}
                className="bg-slate-950 border border-white/15 rounded-lg px-2 py-1 text-white"
              >
                <option value="auto">Автоопределение</option>
                <option value="on">Всегда вкл (Планшет)</option>
                <option value="off">Выкл (Клавиатура)</option>
              </select>
            </div>

            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-slate-300">Показать мини-карту</span>
              <input
                type="checkbox"
                checked={settings.showMinimap}
                onChange={(e) => updateSettings({ showMinimap: e.target.checked })}
                className="accent-cyan-400"
              />
            </label>

            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-slate-300">Городской трафик ИИ</span>
              <input
                type="checkbox"
                checked={settings.trafficEnabled}
                onChange={(e) => updateSettings({ trafficEnabled: e.target.checked })}
                className="accent-cyan-400"
              />
            </label>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Общая громкость</span>
                <span className="text-cyan-300">{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => updateSettings({ masterVolume: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </div>
          </div>

          {/* Controls Keybind Guide & Asset Licenses */}
          <div className="rounded-2xl bg-slate-900/80 border border-white/10 p-4 space-y-3">
            <h3 className="font-racing text-sm font-bold text-cyan-300 uppercase">Управление</h3>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-300">
              <span><b>WASD / Стрелки</b> Езда / Ходьба</span>
              <span><b>Shift / N</b> Нитро / Бег</span>
              <span><b>Пробел / B</b> Дрифт / Прыжок</span>
              <span><b>F / E</b> Машина / Двери / Взаим.</span>
              <span><b>L / J</b> Фары / Дальний свет</span>
              <span><b>Z / C / X</b> Поворотники / Авар.</span>
              <span><b>M / E / Q</b> Ручные передачи</span>
              <span><b>Y / H</b> Круиз / Сигнал</span>
              <span><b>V / Мышь</b> Камера / Обзор</span>
              <span><b>R / T / U</b> Переворот / Двери / Сирена</span>
            </div>

            <div className="pt-2 border-t border-white/10 space-y-1">
              <div className="text-[11px] font-bold text-slate-300">Свободные 3D-модели и лицензии</div>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                Ferrari 458 GLB от vicent091036 / Three.js (CC-BY 4.0) · Kenney Car, Racing & City Kits (CC0) ·
                Poimandres racing-game GLB (CC0) · Poly Haven HDRI и текстуры асфальта (CC0) · Lucide Icons (ISC).
              </p>
            </div>

            <button
              onClick={() => {
                resetSave();
                setActiveModal('none');
              }}
              className="w-full py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/35 text-rose-300 text-xs font-bold"
            >
              Сбросить сохранение
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
