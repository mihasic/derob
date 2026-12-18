import React, { useState } from 'react';
import {
  Car,
  Flame,
  Gauge,
  Home,
  Lock,
  Paintbrush,
  ParkingSquareOff,
  Sliders,
  Sparkles,
  Star,
  Trash2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { getVehicleSpec } from '../data/vehicles';
import {
  ASPIRATION_OPTIONS,
  computeEffectiveStats,
  EXHAUST_FLAME_OPTIONS,
  getUpgradeCost,
  HORN_OPTIONS,
  PAINT_FINISHES,
  PAINT_PRESETS,
  PERFORMANCE_TRACKS,
  RIM_OPTIONS,
  SPOILER_OPTIONS,
  WRAP_OPTIONS,
} from '../data/upgrades';
import type { GameEngine } from '../engine/GameEngine';
import { telemetry } from '../store/telemetry';
import { useGameStore } from '../store/useGameStore';

interface Props {
  engineRef: React.RefObject<GameEngine | null>;
  initialMode: 'garage' | 'customize';
}

type CustomizeTab = 'performance' | 'paint' | 'wheels' | 'aero' | 'stance' | 'extras';

export const GarageModal: React.FC<Props> = ({ engineRef, initialMode }) => {
  const cash = useGameStore((s) => s.cash);
  const tuningKits = useGameStore((s) => s.tuningKits);
  const ownedVehicles = useGameStore((s) => s.ownedVehicles);
  const activeVehicleId = useGameStore((s) => s.activeVehicleId);
  const mobileUnlocked = useGameStore((s) => s.mobileCustomizationUnlocked);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const setActiveVehicle = useGameStore((s) => s.setActiveVehicle);
  const toggleFavorite = useGameStore((s) => s.toggleFavoriteVehicle);
  const sellVehicle = useGameStore((s) => s.sellVehicle);
  const applyCustomization = useGameStore((s) => s.applyVehicleCustomization);
  const applyUpgrade = useGameStore((s) => s.applyVehicleUpgrade);
  const unlockMobile = useGameStore((s) => s.unlockMobileCustomization);

  const [tab, setTab] = useState<CustomizeTab>('performance');
  const activeOwned = ownedVehicles.find((v) => v.id === activeVehicleId) ?? ownedVehicles[0];
  const activeSpec = getVehicleSpec(activeOwned.specId);
  const effectiveStats = computeEffectiveStats(activeSpec, activeOwned.upgrades);

  const canCustomizeHere = mobileUnlocked || telemetry.inGarageBay || initialMode === 'customize';

  // --- VEHICLE SPAWNER VIEW ---
  if (initialMode === 'garage') {
    const sorted = [...ownedVehicles].sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite));
    return (
      <div
        className="fixed inset-0 z-40 pointer-events-auto bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
        data-testid="garage-modal"
      >
        <div className="de-glass rounded-3xl w-full max-w-4xl max-h-[84vh] flex flex-col overflow-hidden">
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 flex items-center justify-center">
                <Car className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="font-racing text-xl font-bold text-white">МОЙ ГАРАЖ ({ownedVehicles.length})</h2>
                <p className="text-xs text-slate-400">Выберите автомобиль, посмотрите пробег или откройте тюнинг</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {telemetry.hasActiveVehicle && (
                <button
                  onClick={() => {
                    engineRef.current?.despawnActiveVehicle();
                    setActiveModal('none');
                  }}
                  data-testid="garage-despawn-btn"
                  className="px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/45 hover:bg-rose-500/35 text-rose-200 text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <ParkingSquareOff className="w-3.5 h-3.5" /> Убрать машину
                </button>
              )}
              {!mobileUnlocked && (
                <button
                  onClick={() => unlockMobile()}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30 text-amber-200 text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <Lock className="w-3.5 h-3.5" /> Мобильный тюнинг (€25 000)
                </button>
              )}
              <button
                onClick={() => setActiveModal('none')}
                className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/30 text-slate-200"
                data-testid="close-modal-btn"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 overflow-y-auto">
            {sorted.map((ov) => {
              const spec = getVehicleSpec(ov.specId);
              const stats = computeEffectiveStats(spec, ov.upgrades);
              const isSelected = ov.id === activeVehicleId;
              const isSpawnedNow = telemetry.hasActiveVehicle && telemetry.activeOwnedVehicleId === ov.id;
              return (
                <div
                  key={ov.id}
                  className={`rounded-2xl p-4 border transition flex flex-col justify-between gap-3 ${
                    isSpawnedNow
                      ? 'bg-emerald-500/15 border-emerald-400/75'
                      : isSelected
                        ? 'bg-cyan-500/15 border-cyan-400/70'
                        : 'bg-slate-900/75 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-4 h-4 rounded-full border border-white/40"
                          style={{ background: ov.customization.primaryColor }}
                        />
                        <span className="text-[11px] font-bold uppercase text-cyan-300">{spec.category}</span>
                        {isSpawnedNow && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-300 text-[10px] font-bold">
                            На улице
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => toggleFavorite(ov.id)}
                        className={`p-1 rounded-lg ${ov.isFavorite ? 'text-amber-400' : 'text-slate-600 hover:text-slate-300'}`}
                      >
                        <Star className="w-4 h-4 fill-current" />
                      </button>
                    </div>
                    <h3 className="font-racing text-lg font-bold text-white leading-tight">{spec.name}</h3>
                    <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                      <span className="flex items-center gap-1">
                        <Gauge className="w-3.5 h-3.5 text-sky-400" /> {Math.round(stats.topSpeedMph * 1.60934)} КМ/Ч
                      </span>
                      <span>{(ov.milesDriven * 1.60934).toFixed(1)} км</span>
                      {ov.serialNumber && <span className="text-amber-300 font-mono">#{ov.serialNumber}</span>}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        setActiveVehicle(ov.id);
                        engineRef.current?.spawnOwnedVehicle(ov, undefined, undefined, true);
                        setActiveModal('none');
                      }}
                      data-testid={`spawn-vehicle-${spec.id}`}
                      className="py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition"
                    >
                      Сесть и ехать
                    </button>
                    <button
                      onClick={() => {
                        setActiveVehicle(ov.id);
                        engineRef.current?.parkOwnedVehicleAtHome(ov);
                        setActiveModal('none');
                      }}
                      data-testid={`park-home-${spec.id}`}
                      className="py-2 rounded-xl bg-purple-500/25 border border-purple-400/45 hover:bg-purple-500/40 text-purple-100 font-bold text-xs flex items-center justify-center gap-1 transition"
                    >
                      <Home className="w-3.5 h-3.5" /> У дома
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      setActiveVehicle(ov.id);
                      engineRef.current?.spawnOwnedVehicle(ov, undefined, undefined, false);
                      setActiveModal('customize');
                    }}
                    data-testid={`customize-vehicle-${spec.id}`}
                    className="w-full py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center justify-center gap-1 transition"
                  >
                    <Wrench className="w-3.5 h-3.5" /> Тюнинг
                  </button>

                  {ownedVehicles.length > 1 && spec.price > 0 && (
                    <button
                      onClick={() => sellVehicle(ov.id)}
                      className="w-full py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition"
                    >
                      <Trash2 className="w-3 h-3" /> Продать (€{Math.round(spec.price * 0.7).toLocaleString()})
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // --- LIVE 3D CUSTOMIZATION & PERFORMANCE TUNING STUDIO ---
  const c = activeOwned.customization;
  const u = activeOwned.upgrades;

  const commitCust = (patch: Partial<typeof c>, cost: number) => {
    const ok = applyCustomization(activeOwned.id, patch, cost);
    if (ok) {
      setTimeout(() => engineRef.current?.syncActiveVehicleFromStore(), 0);
    }
  };

  const commitUpgrade = (patch: Partial<typeof u>, cost: number, useKit = false) => {
    const ok = applyUpgrade(activeOwned.id, patch, cost, useKit);
    if (ok) {
      setTimeout(() => engineRef.current?.syncActiveVehicleFromStore(), 0);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between p-4"
      data-testid="customize-modal"
    >
      {/* Top Studio Header */}
      <div className="pointer-events-auto de-glass rounded-2xl px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center">
            <Wrench className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="font-racing text-xl font-bold text-white">
              ТЮНИНГ-АТЕЛЬЕ — {activeSpec.name}
            </h2>
            <p className="text-xs text-slate-400">
              Вращайте машину для осмотра улучшений · {canCustomizeHere ? 'Гараж активен' : 'Предпросмотр'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="px-3 py-1.5 rounded-xl bg-purple-500/20 border border-purple-400/35 text-xs font-bold text-purple-200 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" /> Наборы: {tuningKits}
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 font-racing font-bold text-emerald-300 text-sm">
            €{cash.toLocaleString()}
          </div>
          <button
            onClick={() => setActiveModal('none')}
            className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition"
            data-testid="close-modal-btn"
          >
            Готово
          </button>
        </div>
      </div>

      {/* Middle Studio Layout: Left Editing Panel + Open 3D Center + Right Live Stat Telemetry */}
      <div className="flex items-stretch justify-between gap-4 my-3 flex-1 min-h-0">
        {/* Left Customization Controls */}
        <div className="pointer-events-auto de-glass rounded-2xl w-[390px] flex flex-col overflow-hidden">
          <div className="grid grid-cols-3 gap-1 p-2 border-b border-white/10 text-[11px] font-bold">
            {(
              [
                ['performance', 'Мощность', Wrench],
                ['paint', 'Покраска', Paintbrush],
                ['wheels', 'Диски', Sparkles],
                ['aero', 'Спойлеры', Flame],
                ['stance', 'Подвеска', Sliders],
                ['extras', 'Свет и номер', Zap],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                data-testid={`custom-tab-${id}`}
                className={`py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 transition ${
                  tab === id
                    ? 'bg-cyan-500 text-slate-950 shadow'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>

          <div className="p-4 overflow-y-auto space-y-3.5 flex-1">
            {tab === 'performance' && (
              <>
                {/* Forced Induction Selector */}
                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
                  <div className="text-xs font-bold text-cyan-300 uppercase tracking-wider mb-2">
                    Наддув двигателя
                  </div>
                  <div className="space-y-1.5">
                    {ASPIRATION_OPTIONS.map((opt) => {
                      const active = u.aspiration === opt.id;
                      return (
                        <button
                          key={opt.id}
                          onClick={() => !active && commitUpgrade({ aspiration: opt.id, aspirationLevel: opt.id === 'na' ? 0 : 1 }, opt.cost)}
                          className={`w-full text-left p-2 rounded-lg border text-xs transition ${
                            active
                              ? 'bg-cyan-500/20 border-cyan-400 text-white'
                              : 'bg-slate-950/60 border-white/10 hover:border-white/30 text-slate-300'
                          }`}
                        >
                          <div className="flex justify-between font-bold">
                            <span>{opt.label}</span>
                            <span className="text-emerald-400">{active ? 'Установлено' : opt.cost === 0 ? 'Бесплатно' : `€${opt.cost.toLocaleString()}`}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* All 7 Progressive Upgrade Tracks */}
                {PERFORMANCE_TRACKS.map((track) => {
                  const lvl = u[track.key];
                  const isMax = lvl >= track.maxLevel;
                  const nextCost = getUpgradeCost(track.baseCost, lvl, activeSpec.price);
                  return (
                    <div key={track.key} className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold text-white">{track.label}</div>
                          <div className="text-[11px] text-cyan-300">
                            {track.tierNames[lvl]} ({lvl}/{track.maxLevel})
                          </div>
                        </div>
                        {!isMax ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => commitUpgrade({ [track.key]: lvl + 1 }, nextCost, false)}
                              disabled={cash < nextCost}
                              data-testid={`upgrade-${track.key}-btn`}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                                cash >= nextCost
                                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              €{nextCost.toLocaleString()}
                            </button>
                            {tuningKits > 0 && (
                              <button
                                onClick={() => commitUpgrade({ [track.key]: lvl + 1 }, 0, true)}
                                title="Использовать 1 набор тюнинга"
                                className="px-2 py-1.5 rounded-lg bg-purple-500/30 border border-purple-400/50 hover:bg-purple-500/45 text-purple-200 text-xs font-bold"
                              >
                                Набор
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-bold">МАКС</span>
                        )}
                      </div>
                      <div className="flex gap-1 mt-2">
                        {Array.from({ length: track.maxLevel }).map((_, i) => (
                          <div
                            key={i}
                            className={`h-1.5 flex-1 rounded-full ${i < lvl ? 'bg-cyan-400' : 'bg-slate-800'}`}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </>
            )}

            {tab === 'paint' && (
              <>
                <div>
                  <div className="text-xs font-bold text-slate-300 mb-2">Основной цвет кузова</div>
                  <div className="grid grid-cols-7 gap-2 mb-2.5">
                    {PAINT_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        onClick={() => commitCust({ primaryColor: hex }, 0)}
                        data-testid={`paint-color-${hex}`}
                        className={`h-8 rounded-lg border-2 transition ${
                          c.primaryColor.toLowerCase() === hex.toLowerCase() ? 'border-white scale-110' : 'border-white/20'
                        }`}
                        style={{ background: hex }}
                      />
                    ))}
                  </div>
                  <input
                    type="color"
                    value={c.primaryColor}
                    onChange={(e) => commitCust({ primaryColor: e.target.value }, 0)}
                    className="w-full h-9 rounded-lg cursor-pointer bg-transparent"
                  />
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-300 mb-2">Тип покрытия</div>
                  <div className="grid grid-cols-2 gap-2">
                    {PAINT_FINISHES.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => commitCust({ finish: f.id }, c.finish === f.id ? 0 : f.cost)}
                        className={`p-2 rounded-xl border text-xs font-bold text-left ${
                          c.finish === f.id
                            ? 'bg-cyan-500/20 border-cyan-400 text-white'
                            : 'bg-slate-900/70 border-white/10 text-slate-300'
                        }`}
                      >
                        <div>{f.label}</div>
                        <div className="text-[10px] text-emerald-400">{f.cost === 0 ? 'Включено' : `€${f.cost.toLocaleString()}`}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-300 mb-2">Винил и окраска</div>
                  <div className="grid grid-cols-2 gap-2">
                    {WRAP_OPTIONS.map((w) => (
                      <button
                        key={w.id}
                        onClick={() => commitCust({ wrap: w.id }, c.wrap === w.id ? 0 : w.cost)}
                        className={`p-2 rounded-xl border text-xs font-bold text-left ${
                          c.wrap === w.id
                            ? 'bg-cyan-500/20 border-cyan-400 text-white'
                            : 'bg-slate-900/70 border-white/10 text-slate-300'
                        }`}
                      >
                        <div>{w.label}</div>
                        <div className="text-[10px] text-emerald-400">{w.cost === 0 ? 'Без винила' : `€${w.cost.toLocaleString()}`}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'wheels' && (
              <>
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-300">Дизайн дисков</div>
                  {RIM_OPTIONS.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => commitCust({ rimStyle: r.id }, c.rimStyle === r.id ? 0 : r.cost)}
                      className={`w-full p-2.5 rounded-xl border text-xs font-bold flex justify-between ${
                        c.rimStyle === r.id
                          ? 'bg-cyan-500/20 border-cyan-400 text-white'
                          : 'bg-slate-900/70 border-white/10 text-slate-300'
                      }`}
                    >
                      <span>{r.label}</span>
                      <span className="text-emerald-400">{r.cost === 0 ? 'Сток' : `€${r.cost.toLocaleString()}`}</span>
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div>
                    <div className="text-xs font-bold text-slate-300 mb-1">Цвет дисков</div>
                    <input
                      type="color"
                      value={c.rimColor}
                      onChange={(e) => commitCust({ rimColor: e.target.value }, 0)}
                      className="w-full h-9 rounded-lg cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-300 mb-1">Суппорты</div>
                    <input
                      type="color"
                      value={c.caliperColor}
                      onChange={(e) => commitCust({ caliperColor: e.target.value }, 0)}
                      className="w-full h-9 rounded-lg cursor-pointer"
                    />
                  </div>
                </div>
              </>
            )}

            {tab === 'aero' && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300">Антикрылья и спойлеры</div>
                {!activeSpec.bodykitSupported && (
                  <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/30 text-xs text-amber-200">
                    Для этого класса транспорта спойлеры недоступны.
                  </div>
                )}
                {SPOILER_OPTIONS.map((sp) => (
                  <button
                    key={sp.id}
                    disabled={!activeSpec.bodykitSupported}
                    onClick={() => commitCust({ spoiler: sp.id }, c.spoiler === sp.id ? 0 : sp.cost)}
                    className={`w-full p-2.5 rounded-xl border text-xs font-bold flex justify-between ${
                      c.spoiler === sp.id
                        ? 'bg-cyan-500/20 border-cyan-400 text-white'
                        : 'bg-slate-900/70 border-white/10 text-slate-300 disabled:opacity-40'
                    }`}
                  >
                    <span>{sp.label}</span>
                    <span className="text-emerald-400">{sp.cost === 0 ? 'Сток' : `€${sp.cost.toLocaleString()}`}</span>
                  </button>
                ))}
              </div>
            )}

            {tab === 'stance' && (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300 font-bold">Клиренс</span>
                    <span className="font-mono text-cyan-300">{(c.rideHeight * 100).toFixed(0)} см</span>
                  </div>
                  <input
                    type="range"
                    min={-0.16}
                    max={0.22}
                    step={0.01}
                    value={c.rideHeight}
                    onChange={(e) => commitCust({ rideHeight: Number(e.target.value) }, 0)}
                    className="w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300 font-bold">Развал колёс</span>
                    <span className="font-mono text-cyan-300">{c.camberDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min={-14}
                    max={0}
                    step={1}
                    value={c.camberDeg}
                    onChange={(e) => commitCust({ camberDeg: Number(e.target.value) }, 0)}
                    className="w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300 font-bold">Вылет колёс</span>
                    <span className="font-mono text-cyan-300">{(c.wheelOffset * 100).toFixed(0)} мм</span>
                  </div>
                  <input
                    type="range"
                    min={-0.05}
                    max={0.14}
                    step={0.01}
                    value={c.wheelOffset}
                    onChange={(e) => commitCust({ wheelOffset: Number(e.target.value) }, 0)}
                    className="w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300 font-bold">Тонировка стёкол</span>
                    <span className="font-mono text-cyan-300">{Math.round(c.windowTint * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.95}
                    step={0.05}
                    value={c.windowTint}
                    onChange={(e) => commitCust({ windowTint: Number(e.target.value) }, 0)}
                    className="w-full accent-cyan-400"
                  />
                </div>
              </div>
            )}

            {tab === 'extras' && (
              <div className="space-y-4">
                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Неоновая подсветка днища</span>
                    <button
                      onClick={() => commitCust({ underglowEnabled: !c.underglowEnabled }, c.underglowEnabled ? 0 : 3000)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold ${
                        c.underglowEnabled ? 'bg-cyan-500 text-slate-950' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {c.underglowEnabled ? 'ВКЛ' : 'Включить (€3 000)'}
                    </button>
                  </div>
                  <input
                    type="color"
                    value={c.underglowColor}
                    onChange={(e) => commitCust({ underglowColor: e.target.value }, 0)}
                    className="w-full h-8 rounded-lg cursor-pointer"
                  />
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-300 mb-1.5">Номерной знак</div>
                  <input
                    value={c.licensePlate}
                    maxLength={8}
                    onChange={(e) => commitCust({ licensePlate: e.target.value.toUpperCase() }, 0)}
                    placeholder="HD-458-K"
                    className="w-full bg-slate-900/90 border border-white/15 rounded-xl px-3 py-2 font-racing text-sm uppercase tracking-widest text-white"
                  />
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-300 mb-1.5">Цвет пламени нитро</div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {EXHAUST_FLAME_OPTIONS.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => commitCust({ exhaustFlame: f.id }, c.exhaustFlame === f.id ? 0 : f.cost)}
                        className={`py-2 rounded-lg border text-[10px] font-bold flex flex-col items-center gap-1 ${
                          c.exhaustFlame === f.id ? 'border-white bg-white/15' : 'border-white/10 bg-slate-900/70'
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full" style={{ background: f.hex }} />
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-300 mb-1.5">Звуковой сигнал</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {HORN_OPTIONS.map((h) => (
                      <button
                        key={h.id}
                        onClick={() => commitCust({ horn: h.id }, c.horn === h.id ? 0 : h.cost)}
                        className={`p-2 rounded-lg border text-xs font-bold ${
                          c.horn === h.id ? 'border-cyan-400 bg-cyan-500/20 text-white' : 'border-white/10 bg-slate-900/70 text-slate-300'
                        }`}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Live Upgraded Stats Card */}
        <div className="pointer-events-auto de-glass rounded-2xl p-4 w-[280px] self-start space-y-3">
          <div className="text-xs font-bold uppercase tracking-widest text-cyan-400">Характеристики</div>
          {[
            {
              label: 'Макс. скорость',
              val: `${Math.round(effectiveStats.topSpeedMph * 1.60934)} КМ/Ч`,
              delta: Math.round((effectiveStats.topSpeedMph - activeSpec.stats.topSpeedMph) * 1.60934),
              unit: 'КМ/Ч',
              pct: (effectiveStats.topSpeedMph / 350) * 100,
            },
            {
              label: '0–100 км/ч',
              val: `${effectiveStats.zeroToSixty} с`,
              delta: Number((activeSpec.stats.zeroToSixty - effectiveStats.zeroToSixty).toFixed(2)),
              unit: 'с быстрее',
              pct: Math.max(15, (1 - (effectiveStats.zeroToSixty - 1.2) / 6.5) * 100),
            },
            {
              label: 'Управляемость',
              val: `${effectiveStats.handling}/100`,
              delta: effectiveStats.handling - activeSpec.stats.handling,
              unit: '',
              pct: effectiveStats.handling,
            },
            {
              label: 'Тормоза',
              val: `${effectiveStats.braking}/100`,
              delta: effectiveStats.braking - activeSpec.stats.braking,
              unit: '',
              pct: effectiveStats.braking,
            },
            {
              label: 'Нитро',
              val: `${effectiveStats.boost}/100`,
              delta: effectiveStats.boost - activeSpec.stats.boost,
              unit: '',
              pct: effectiveStats.boost,
            },
          ].map((s) => (
            <div key={s.label}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-400">{s.label}</span>
                <span className="font-racing font-bold text-white">
                  {s.val}{' '}
                  {s.delta > 0 && <span className="text-emerald-400 text-[11px]">(+{s.delta}{s.unit ? ` ${s.unit}` : ''})</span>}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all"
                  style={{ width: `${Math.min(100, Math.max(8, s.pct))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
