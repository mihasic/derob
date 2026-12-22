import {wrapAxis, strips} from '../world/FlightRegion';
import React, { useEffect, useState } from 'react';
import {
  Award,
  Car,
  Coffee,
  Euro,
  Flag,
  Gift,
  Home,
  MapPin, Maximize2, Menu, Minimize2, X, RotateCcw,
  ParkingSquareOff,
  PlaneTakeoff,
  Radar,
  Settings,
  Shield,
  ShoppingBag,
  Skull,
  Sparkles,
  Star,
  Tablet,
  Wrench,
} from 'lucide-react';
import type { ActiveModal } from '../data/types';
import type { GameEngine } from '../engine/GameEngine';
import { telemetry } from '../store/telemetry';
import { getLicenseForXp, useGameStore } from '../store/useGameStore';
import { Speedometer } from './Speedometer';
import { Minimap } from './Minimap';
import { isTouchControlsEnabled } from './TouchControls';
import { DealershipModal } from './DealershipModal';
import { GarageModal } from './GarageModal';
import { LiveRaceHUD, RacesModal } from './RacesModal';
import { CafeModal, HousesModal, JobsModal, MapModal, QuestsModal, SettingsModal } from './HubModals';
import { BrookhavenModal } from './BrookhavenModal';
import { BACKPACK_TOOLS } from '../data/brookhaven';

interface Props {
  engineRef: React.RefObject<GameEngine | null>;
}

export const HUD: React.FC<Props> = ({ engineRef }) => {
  const cash = useGameStore((s) => s.cash);
  const xp = useGameStore((s) => s.xp);
  const quests = useGameStore((s) => s.quests);
  const teamRole = useGameStore((s) => s.teamRole);
  const equippedTool = useGameStore((s) => s.equippedTool);
  const touchControls = useGameStore((s) => s.settings.touchControls);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const toasts = useGameStore((s) => s.toasts);

  const [, setTick] = useState(0);
  const [cashPopup, setCashPopup] = useState<{ amount: number; id: number } | null>(null);
  const [actionBanner, setActionBanner] = useState<typeof telemetry.actionBanner>(null);

  useEffect(() => {
    let lastPopupId = 0;
    let lastBannerId = 0;
    let bannerTimeout: ReturnType<typeof setTimeout> | null = null;
    const id = setInterval(() => {
      setTick((t) => t + 1);
      if (telemetry.lastCashPopup && telemetry.lastCashPopup.id !== lastPopupId) {
        lastPopupId = telemetry.lastCashPopup.id;
        setCashPopup({ ...telemetry.lastCashPopup });
      }
      if (telemetry.actionBanner && telemetry.actionBanner.id !== lastBannerId) {
        lastBannerId = telemetry.actionBanner.id;
        setActionBanner({ ...telemetry.actionBanner });
        if (bannerTimeout) clearTimeout(bannerTimeout);
        bannerTimeout = setTimeout(() => setActionBanner(null), 2600);
      }
    }, 100);
    return () => {
      clearInterval(id);
      if (bannerTimeout) clearTimeout(bannerTimeout);
    };
  }, []);

  const touchActive = isTouchControlsEnabled(touchControls);

  const compact = touchActive || window.matchMedia('(max-width: 1100px), (max-height: 700px)').matches;
  const [menuOpen, setMenuOpen] = useState(false);
  const [isFs, setIsFs] = useState(false);
  const [fsTip, setFsTip] = useState(false);

  const isStandalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  const docEl = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
  const doc = document as Document & {
    webkitFullscreenElement?: Element;
    webkitExitFullscreen?: () => Promise<void>;
  };
  const fsSupported = Boolean(docEl.requestFullscreen || docEl.webkitRequestFullscreen);

  const enterFullscreen = async () => {
    try {
      if (docEl.requestFullscreen) await docEl.requestFullscreen();
      else if (docEl.webkitRequestFullscreen) await docEl.webkitRequestFullscreen();
    } catch {
      // Ignore browser gesture/fullscreen rejections.
    }
  };

  const toggleFullscreen = async () => {
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      try {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } catch {
        // Ignore exit errors.
      }
    } else if (fsSupported) {
      await enterFullscreen();
    } else {
      setFsTip(true);
      setTimeout(() => setFsTip(false), 4500);
    }
  };

  useEffect(() => {
    const sync = () => setIsFs(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    sync();
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  useEffect(() => {
    if (!touchActive || !fsSupported || isStandalone) return;
    const onFirstTap = () => {
      if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
        void enterFullscreen();
      }
    };
    window.addEventListener('pointerdown', onFirstTap, { once: true });
    return () => window.removeEventListener('pointerdown', onFirstTap);
  }, [touchActive, fsSupported, isStandalone]);
  const units = useGameStore(s => s.settings.units);
  const speed = units === 'mph' ? telemetry.speedMph : telemetry.speedKmh;
  const { current: license } = getLicenseForXp(xp);
  const hasClaimableRewards = quests.some((q) => !q.claimed && q.progress >= q.target);
  const activeQuest = quests.find((q) => !q.claimed);

  const dockItems: { id: ActiveModal; label: string; icon: React.ComponentType<{ className?: string }>; badge?: boolean; color: string }[] = [
    { id: 'brookhaven_rp', label: 'Персонаж', icon: Sparkles, color: 'text-pink-400' },
    { id: 'garage', label: 'Гараж', icon: Car, color: 'text-sky-400' },
    { id: 'dealership', label: 'Автосалон', icon: ShoppingBag, color: 'text-emerald-400' },
    { id: 'customize', label: 'Тюнинг', icon: Wrench, color: 'text-amber-400' },
    { id: 'races', label: 'Гонки', icon: Flag, color: 'text-yellow-400' },
    { id: 'map', label: 'Карта', icon: MapPin, color: 'text-cyan-400' },
    { id: 'houses', label: 'Дома', icon: Home, color: 'text-purple-400' },
    { id: 'cafe', label: 'Кафе', icon: Coffee, color: 'text-amber-300' },
    { id: 'quests', label: 'Задания', icon: Gift, badge: hasClaimableRewards, color: 'text-rose-400' },
    { id: 'jobs', label: 'Роли', icon: Shield, color: 'text-indigo-400' },
    { id: 'settings', label: 'Настройки', icon: Settings, color: 'text-slate-300' },
  ];

  const hideFreeRoamHud = activeModal === 'dealership' || activeModal === 'customize' || activeModal === 'brookhaven_rp';
  const equippedToolInfo = BACKPACK_TOOLS.find((t) => t.id === equippedTool);

  const engine = engineRef.current;
  const field = engine?.map.airfield;
  if (engine?.parachute.visible) {
    const chute = engine.parachute;
    return <div className="fixed inset-0 pointer-events-none z-20 text-white">
      <div className="absolute top-5 left-1/2 -translate-x-1/2 de-glass px-6 py-3 rounded-xl">
        Парашют · {Math.round(chute.position.y)} м
      </div>
      {!touchActive && (
        <div className="absolute bottom-5 w-full flex justify-center flex-wrap gap-2">
          {([['left','A ◀'],['right','D ▶'],['forward','W Вперёд'],['backward','S Быстрый спуск']] as const).map(([key,label])=>
            <button key={key} className="pointer-events-auto touch-none de-glass rounded-xl p-4"
              onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);chute.held.add(key)}}
              onLostPointerCapture={()=>chute.held.delete(key)}>{label}</button>)}
        </div>
      )}
    </div>;
  }
  if (engine && field?.active) {
    const plane = field.active;
    const pos = plane.group.position;
    const bearing = (angle: number) => ((Math.round(180 - (angle * 180) / Math.PI) % 360) + 360) % 360;
    const nearest = strips.map(strip=>{
      const dx=wrapAxis(strip.x-pos.x),dz=wrapAxis(strip.z-pos.z);
      return {label:strip.label,heading:bearing(Math.atan2(dx,dz)),distance:Math.round(Math.hypot(dx,dz))};
    }).sort((a,b)=>a.distance-b.distance)[0];
    return (
      <div className="fixed inset-0 pointer-events-none z-20 text-white">
        <div className="absolute top-5 left-1/2 -translate-x-1/2 de-glass px-6 py-3 rounded-xl text-center whitespace-nowrap">
          <div className="text-xs tracking-widest text-cyan-300">
            {plane.name} · {field.message}
          </div>
          <div className="font-mono text-lg">
            {Math.round(field.speed * 3.6)} км/ч　 {Math.round(pos.y)} м　 {Math.round(field.climb)} м/с
          </div>
          <div className="text-xs">
            {plane.rotorcraft?'Пробел ↑ · S ↓ · W вперёд': 'Взлёт от '+Math.ceil(plane.stall * 3.6)+' км/ч'} · Курс {bearing(field.heading)}° · ВПП {nearest.label} {nearest.heading}° /{' '}
            {nearest.distance} м
          </div>
        </div>
        <button
          className="absolute top-32 sm:top-5 right-4 pointer-events-auto de-glass rounded-xl p-3"
          onClick={() => engine.returnToHangar()}
        >
          R · На стоянку
        </button>
        <button className="absolute top-32 sm:top-5 left-4 pointer-events-auto de-glass rounded-xl p-3"
          onClick={()=>engine.toggleEnterExitVehicle()} disabled={pos.y<=.16 && field.speed>=2}>
          {pos.y>.16?'F · Прыжок с парашютом':field.speed>=2?'S · Остановитесь для выхода':'F · Выйти'}
        </button>
        {!touchActive && (
          <div className="absolute bottom-5 w-full flex flex-wrap justify-center gap-2">
            {(
              [
                ['left', 'A ◀'],
                ['right', 'D ▶'],
                ['forward', 'W Газ'],
                ['backward', 'S ↓ Тормоз'],
                ['handbrake', 'Space ↑'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                className="pointer-events-auto touch-none select-none de-glass rounded-xl px-4 py-4 active:bg-cyan-700"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  field.held.add(key);
                }}
                onLostPointerCapture={() => field.held.delete(key)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 pointer-events-none z-20">
      {/* Free-Roam HUD */}
      {compact && activeModal === 'none' && !telemetry.raceActive && (
        <div className="ride-bar fixed flex items-center gap-2 text-xs font-bold">
          <button aria-label="Меню" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X /> : <Menu />}
          </button>
          {telemetry.isInVehicle && <span className="de-glass rounded-xl px-3 py-2 tabular-nums">
            {Math.round(Math.abs(speed))} {units === 'mph' ? 'миль/ч' : 'км/ч'}
          </span>}
          <div className="flex-1" />
          {!isStandalone && (fsSupported || touchActive) && (
            <button
              aria-label={isFs ? 'Выйти из полного экрана' : 'Полный экран'}
              onClick={toggleFullscreen}
            >
              {isFs ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
          )}
          {fsTip && (
            <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 de-glass rounded-xl px-4 py-2 text-xs text-center text-cyan-100 max-w-[90vw] pointer-events-none">
              Поделиться → На экран «Домой»
            </div>
          )}
          {telemetry.testDriveRemainingSec > 0 &&
            <button onClick={() => engine?.endTestDrive(true)}>Стоп · {telemetry.testDriveRemainingSec} с</button>}
          {(telemetry.isInVehicle || telemetry.isUpsideDown) &&
            <button aria-label="На колёса" data-testid="touch-flip-btn" onClick={() => engine?.recoverOrCheckpointReset()}><RotateCcw size={20} /></button>}
          {telemetry.isInVehicle && <button onClick={() => engine?.toggleEnterExitVehicle()}>Выйти</button>}
          {menuOpen && <nav className="absolute top-full mt-2 left-0 de-glass rounded-xl grid grid-cols-2 p-2 overflow-y-auto pointer-events-auto"
            onClick={e => { if ((e.target as Element).closest('button')) setMenuOpen(false); }}>
            <span className="col-span-2 p-2 text-emerald-300">€{cash.toLocaleString()} · {license.name}</span>
            {dockItems.map(({id, icon: Icon, label, color}) =>
              <button key={id} onClick={() => setActiveModal(id)}><Icon className={`w-4 h-4 ${color}`} />{label}</button>)}
            <button onClick={() => engine?.teleportToHome()}>Домой</button>
            <button onClick={() => engine?.teleportToAirport()}>Аэропорт</button>
            <button onClick={() => engine?.input.emit('toggleHeadlights')}>Фары</button>
            {telemetry.isInVehicle && <button
              onPointerDown={e => {
                e.currentTarget.setPointerCapture(e.pointerId);
                if (engine) engine.input.state.horn = true;
              }}
              onLostPointerCapture={() => { if (engine) engine.input.state.horn = false; }}
            >Сигнал</button>}
            <button onClick={() => engine?.recoverOrCheckpointReset(true)}>Разворот</button>
            {equippedToolInfo && equippedTool !== 'none' && <button onClick={() => engine?.useEquippedTool()}>{equippedToolInfo.label}</button>}
            {telemetry.hasActiveVehicle && !telemetry.isInVehicle && <button onClick={() => engine?.despawnActiveVehicle()}>Убрать машину</button>}
          </nav>}
          {!menuOpen && telemetry.nearPrompt && Math.abs(speed) < 5 &&
            <button className="absolute top-full mt-2 right-0" onClick={() => engine?.input.emit('interactZone')}>{touchActive ? telemetry.touchPrompt : telemetry.nearPrompt}</button>}
        </div>
      )}
      {!compact && !hideFreeRoamHud && (
        <>
          {/* TOP-LEFT: Cash Counter, License, Active Quest & Job Status */}
          <div className="fixed top-4 left-4 flex flex-col gap-2 items-start">
            <div className="pointer-events-auto flex items-center gap-2">
              <div
                className="de-glass rounded-2xl px-4 py-2 flex items-center gap-2.5 border-emerald-400/35 relative"
                data-testid="cash-display"
              >
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                  <Euro className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none">Баланс</div>
                  <div className="font-racing text-xl font-bold text-emerald-400 leading-tight">
                    €{cash.toLocaleString()}
                  </div>
                </div>
                {cashPopup && (
                  <span
                    key={cashPopup.id}
                    className="animate-cash-pop absolute -right-2 -top-3 px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-racing text-xs font-bold shadow-lg"
                  >
                    +€{cashPopup.amount}
                  </span>
                )}
              </div>

              <div className="de-glass rounded-2xl px-3 py-2 flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400 leading-none">Права</div>
                  <div className="font-racing text-sm font-bold text-white leading-tight">{license.name}</div>
                </div>
              </div>

              <button
                onClick={() => engineRef.current?.teleportToHome()}
                data-testid="quick-home-btn"
                title="Быстрый телепорт к своему дому"
                className="de-glass rounded-2xl px-3 py-2 flex items-center gap-1.5 text-xs font-bold text-purple-200 hover:text-white border-purple-400/45 hover:bg-purple-500/25 transition"
              >
                <Home className="w-4 h-4 text-purple-400" />
                <span className="hidden sm:inline">Домой</span>
              </button>

              <button
                onClick={() => engineRef.current?.teleportToAirport()}
                data-testid="quick-airport-btn"
                title="К ангару аэропорта"
                aria-label="Аэропорт"
                className="de-glass rounded-2xl px-3 py-2 flex items-center gap-1.5 text-xs font-bold text-sky-200 hover:text-white border-sky-400/45 hover:bg-sky-500/25 transition"
              >
                <PlaneTakeoff className="w-4 h-4 text-sky-400" />
                <span className="hidden lg:inline">Аэропорт</span>
              </button>

              <button
                onClick={() => setActiveModal('houses')}
                data-testid="quick-choose-house-btn"
                title="Выбрать стиль дома и мебель"
                className="de-glass rounded-2xl px-3 py-2 flex items-center gap-1.5 text-xs font-bold text-amber-200 hover:text-white border-amber-400/45 hover:bg-amber-500/20 transition"
              >
                <span>🏡</span>
                <span className="hidden md:inline">Выбрать дом</span>
              </button>

              <button
                onClick={() => updateSettings({ touchControls: touchActive ? 'off' : 'on' })}
                data-testid="toggle-tablet-mode-btn"
                title="Режим планшета / сенсорное управление"
                className={`de-glass rounded-2xl px-3 py-2 flex items-center gap-1.5 text-xs font-bold transition ${
                  touchActive
                    ? 'border-cyan-400/70 text-cyan-300 bg-cyan-500/20'
                    : 'text-slate-300 hover:text-white hover:border-white/30'
                }`}
              >
                <Tablet className="w-4 h-4" />
                <span className="hidden sm:inline">{touchActive ? 'Планшет ВКЛ' : 'Планшет'}</span>
              </button>
            </div>

            {/* Clean Driving Streak + Active Quest Mini Pill */}
            <div className="flex items-center gap-2">
              {telemetry.isInVehicle && telemetry.cleanStreakMultiplier > 1.0 && (
                <div className="de-glass-light rounded-xl px-2.5 py-1 text-[11px] font-bold text-cyan-300 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Чистая езда {telemetry.cleanStreakMultiplier.toFixed(2)}x
                </div>
              )}
              {teamRole !== 'citizen' && (
                <div
                  className={`de-glass-light rounded-xl px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 ${
                    teamRole === 'police' ? 'text-blue-300 border-blue-400/40' : 'text-rose-300 border-rose-400/40'
                  }`}
                >
                  {teamRole === 'police' ? <Shield className="w-3 h-3" /> : <Skull className="w-3 h-3" />}
                  {teamRole === 'police' ? 'ПОЛИЦИЯ' : 'ВЗЛОМЩИК'}
                </div>
              )}
            </div>

            {/* Police Speed Radar / Pursuit Distance */}
            {teamRole === 'police' && telemetry.isInVehicle && (
              <div className="de-glass rounded-xl px-3 py-2 text-xs border-blue-400/40 space-y-0.5">
                <div className="flex items-center gap-1.5 text-blue-300 font-bold">
                  <Radar className="w-3.5 h-3.5" />
                  Радар скорости: {telemetry.policeRadarTargetMph !== null ? `${Math.round(telemetry.policeRadarTargetMph * 1.60934)} КМ/Ч` : 'Сканирование...'}
                </div>
                {telemetry.policePursuitDistance !== null && (
                  <div className="text-[11px] text-amber-300">
                    Нарушитель на трассе: {telemetry.policePursuitDistance} м (задержание: €18.5k!)
                  </div>
                )}
              </div>
            )}

            {/* Outlaw Wanted Stars & Stolen Cash Payload */}
            {telemetry.outlawPayloadCash > 0 && (
              <div className="de-glass rounded-xl px-3 py-2 text-xs border-rose-500/50 space-y-1">
                <div className="flex items-center gap-1 text-amber-400">
                  {Array.from({ length: telemetry.wantedStars }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-current" />
                  ))}
                  <span className="ml-1 font-bold text-rose-300">РОЗЫСК</span>
                </div>
                <div className="text-emerald-300 font-bold">
                  Добыча: €{telemetry.outlawPayloadCash.toLocaleString()} → Отвезите на склад в порту!
                </div>
              </div>
            )}

            {/* Companion Cats Pill Strip (tell any cat to stop following you!) */}
            {telemetry.followingCats.length > 0 && (
              <div
                className="pointer-events-auto flex flex-wrap items-center gap-1.5 max-w-[420px]"
                data-testid="following-cats-bar"
              >
                {telemetry.followingCats.map((cat) => (
                  <div
                    key={cat.id}
                    className="de-glass-light rounded-xl pl-2.5 pr-1.5 py-1 text-[11px] font-bold text-pink-200 border border-pink-400/40 flex items-center gap-1.5"
                  >
                    <span>🐱 {cat.name}</span>
                    <button
                      onClick={() => engineRef.current?.dismissCat(cat.id)}
                      data-testid={`unfollow-cat-${cat.id}`}
                      title={`Сказать котику «${cat.name}» не ходить за вами`}
                      className="px-1.5 py-0.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/45 text-rose-100 text-[10px] font-bold transition"
                    >
                      Не ходи ×
                    </button>
                  </div>
                ))}
                {telemetry.followingCats.length > 1 && (
                  <button
                    onClick={() => engineRef.current?.dismissAllCats()}
                    data-testid="unfollow-all-cats-btn"
                    className="de-glass-light rounded-xl px-2.5 py-1 text-[10px] font-bold text-slate-300 hover:text-white border border-white/15 hover:bg-rose-500/30 transition"
                  >
                    Отпустить всех
                  </button>
                )}
              </div>
            )}

            {/* Compact Active Quest Progress */}
            {activeQuest && (
              <button
                onClick={() => setActiveModal('quests')}
                className="pointer-events-auto de-glass-light rounded-xl px-3 py-1.5 text-left hover:border-cyan-400/50 transition max-w-[260px]"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-white truncate">{activeQuest.title}</span>
                  <span className="text-cyan-300 font-mono shrink-0">
                    {activeQuest.progress.toFixed(activeQuest.kind === 'miles' ? 1 : 0)}/{activeQuest.target}
                  </span>
                </div>
                <div className="mt-1 h-1 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                    style={{ width: `${Math.min(100, (activeQuest.progress / activeQuest.target) * 100)}%` }}
                  />
                </div>
              </button>
            )}
          </div>

          {/* LEFT NAVIGATION DOCK (Clean Roblox Driving Empire Sidebar) */}
          <div
            className="fixed left-4 top-1/2 -translate-y-1/2 pointer-events-auto de-glass rounded-2xl p-1.5 flex flex-col gap-1"
            data-testid="side-dock"
          >
            {dockItems.map((item) => {
              const Icon = item.icon;
              const isOpen = activeModal === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveModal(isOpen ? 'none' : item.id)}
                  data-testid={`dock-${item.id}`}
                  className={`relative group flex items-center gap-2 px-2.5 py-2 rounded-xl transition ${
                    isOpen ? 'bg-cyan-500/25 text-white' : 'hover:bg-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${item.color}`} />
                  <span className="text-xs font-semibold hidden md:inline">{item.label}</span>
                  {item.badge && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  )}
                </button>
              );
            })}
          </div>

          {/* TOP-RIGHT: Live Canvas Minimap */}
          <div className="fixed top-4 right-4 flex flex-col items-end gap-2">
            <Minimap />
            {telemetry.testDriveRemainingSec > 0 && (
              <div className="pointer-events-auto de-glass rounded-xl px-3 py-1.5 flex items-center gap-2 border-amber-400/50 text-xs">
                <span className="font-bold text-amber-300">Тест-драйв: {telemetry.testDriveRemainingSec} с</span>
                <button
                  onClick={() => engineRef.current?.endTestDrive(true)}
                  className="px-2 py-0.5 rounded bg-rose-500/30 text-rose-200 font-bold"
                >
                  Завершить
                </button>
              </div>
            )}
          </div>

          {/* BOTTOM-LEFT: Compact Controls Hint & Quick Enter Vehicle Button (hidden when Tablet Controls active) */}
          {!touchActive && (
            <div className="fixed bottom-4 left-4 pointer-events-auto flex flex-col gap-2 items-start">
              {!telemetry.isInVehicle && (
                <div className="flex items-center gap-2">
                  {telemetry.hasActiveVehicle ? (
                    <>
                      <button
                        onClick={() => engineRef.current?.enterActiveVehicle()}
                        data-testid="quick-drive-btn"
                        className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 font-racing font-bold text-sm shadow-lg flex items-center gap-2 transition"
                      >
                        <Car className="w-4 h-4" /> Сесть за руль [F]
                      </button>
                      <button
                        onClick={() => engineRef.current?.despawnActiveVehicle()}
                        data-testid="despawn-car-btn"
                        title="Убрать машину в гараж"
                        className="px-3.5 py-2.5 rounded-2xl de-glass border-rose-400/45 hover:bg-rose-500/25 text-rose-200 hover:text-white font-bold text-xs shadow-lg flex items-center gap-1.5 transition"
                      >
                        <ParkingSquareOff className="w-4 h-4" /> Убрать машину
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setActiveModal('garage')}
                      data-testid="open-garage-car-btn"
                      className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-sky-400 to-indigo-500 hover:brightness-110 text-slate-950 font-racing font-bold text-sm shadow-lg flex items-center gap-2 transition"
                    >
                      <Car className="w-4 h-4" /> Выбрать машину
                    </button>
                  )}
                </div>
              )}
              <div className="de-glass-light rounded-xl px-3 py-1.5 text-[11px] text-slate-300 hidden sm:flex items-center gap-2.5">
                <span><b>WASD</b> {telemetry.isInVehicle ? 'Езда' : 'Ходьба'}</span>
                <span>·</span>
                <span><b>Shift</b> {telemetry.isInVehicle ? 'Нитро' : 'Бег'}</span>
                <span>·</span>
                <span><b>Пробел</b> {telemetry.isInVehicle ? 'Дрифт' : 'Прыжок'}</span>
                <span>·</span>
                <span><b>F</b> {telemetry.isInVehicle ? 'Выйти' : 'Сесть'}</span>
                <span>·</span>
                <span><b>V</b> Камера</span>
              </div>
            </div>
          )}

          {/* Action Stunt / Speed Trap / Golden Cash Ring / Drift Combo Celebration Banner */}
          {actionBanner && (
            <div
              key={actionBanner.id}
              data-testid="action-banner"
              className="fixed top-28 left-1/2 -translate-x-1/2 z-40 pointer-events-none flex flex-col items-center"
            >
              <div
                className={`de-glass rounded-2xl px-6 py-2.5 border-2 text-center shadow-2xl ${
                  actionBanner.accent === 'ring'
                    ? 'border-amber-400 shadow-[0_0_28px_rgba(250,204,21,0.45)]'
                    : actionBanner.accent === 'speed'
                      ? 'border-cyan-400 shadow-[0_0_28px_rgba(0,210,255,0.45)]'
                      : actionBanner.accent === 'drift'
                        ? 'border-orange-400 shadow-[0_0_28px_rgba(249,115,22,0.45)]'
                        : 'border-emerald-400 shadow-[0_0_28px_rgba(34,197,94,0.45)]'
                }`}
              >
                <div className="font-racing text-2xl font-bold tracking-wide text-white">{actionBanner.title}</div>
                <div className="flex items-center justify-center gap-2.5 text-xs mt-0.5">
                  <span className="text-slate-300 font-semibold">{actionBanner.subtitle}</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-racing font-bold">
                    +€{actionBanner.cash.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          )}


          {/* Prominent Flip Car Upright & Turn Around Banner whenever vehicle is upside down (works inside OR standing next to car!) */}
          {telemetry.isUpsideDown && (
            <div className="fixed bottom-36 left-1/2 -translate-x-1/2 z-40 pointer-events-auto flex items-center gap-2.5">
              <button
                onClick={() => engineRef.current?.recoverOrCheckpointReset(false)}
                data-testid="flip-car-btn"
                className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950 font-racing font-bold text-base shadow-[0_0_32px_rgba(249,115,22,0.75)] border-2 border-white/70 animate-pulse flex items-center gap-2 transition"
              >
                🔄 На колёса [R]
              </button>
              <button
                onClick={() => engineRef.current?.recoverOrCheckpointReset(true)}
                data-testid="turn-around-btn"
                className="px-4 py-3.5 rounded-2xl de-glass border-cyan-400/60 hover:bg-cyan-500/30 text-white font-racing font-bold text-sm transition"
              >
                ↩ Разворот 180°
              </button>
            </div>
          )}

          {/* Quick Use Equipped Brookhaven Backpack Tool Button (works on both Desktop & Tablet!) */}
          {equippedTool !== 'none' && equippedToolInfo && (
            <div className="fixed bottom-24 left-1/2 -translate-x-1/2 pointer-events-auto">
              <button
                onClick={() => engineRef.current?.useEquippedTool()}
                data-testid="use-tool-btn"
                className="de-glass rounded-2xl px-5 py-2.5 border-pink-400/60 bg-pink-500/20 hover:bg-pink-500/35 text-sm font-bold text-white shadow-xl flex items-center gap-2 transition active:scale-95"
              >
                <span className="text-lg">{equippedToolInfo.emoji}</span>
                <span>{equippedToolInfo.actionHint || equippedToolInfo.label}</span>
              </button>
            </div>
          )}

          {/* BOTTOM-CENTER: Proximity Interactive Prompt (+ direct "Не ходи" button when standing by a following cat!) */}
          {(telemetry.nearPrompt || telemetry.nearFollowingCat) && (
            <div className="fixed bottom-8 left-1/2 -translate-x-1/2 pointer-events-auto flex items-center gap-2">
              {telemetry.nearPrompt && (
                <button
                  onClick={() => engineRef.current?.input.emit('interactZone')}
                  className="de-glass rounded-2xl px-5 py-2.5 border-cyan-400/60 text-sm font-bold text-white shadow-[0_0_24px_rgba(0,210,255,0.3)] hover:scale-105 transition"
                >
                  {telemetry.nearPrompt}
                </button>
              )}
              {telemetry.nearFollowingCat && (
                <button
                  onClick={() => engineRef.current?.dismissCat(telemetry.nearFollowingCat!.id)}
                  data-testid="dismiss-near-cat-btn"
                  className="de-glass rounded-2xl px-4 py-2.5 border-rose-400/60 bg-rose-500/20 hover:bg-rose-500/35 text-sm font-bold text-rose-100 shadow-lg transition"
                >
                  🐾 Отпустить · {telemetry.nearFollowingCat.name}
                </button>
              )}
            </div>
          )}

          {/* BOTTOM-RIGHT: Speedometer & Vehicle Quick Controls */}
          <div className="fixed bottom-4 right-4">
            <Speedometer engineRef={engineRef} />
          </div>
        </>
      )}

      {/* Live Race Telemetry, 3-2-1-GO & Post-Race Podium */}
      <LiveRaceHUD engineRef={engineRef} />

      {/* Toast Notifications */}
      <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-1.5 items-center pointer-events-none">
        {!compact && toasts.map((t) => (
          <div
            key={t.id}
            className={`de-glass rounded-xl px-4 py-2 text-xs font-bold shadow-xl border ${
              t.accent === 'cash'
                ? 'border-emerald-400/60 text-emerald-300'
                : t.accent === 'race'
                  ? 'border-amber-400/60 text-amber-300'
                  : t.accent === 'warn'
                    ? 'border-rose-400/60 text-rose-300'
                    : 'border-cyan-400/50 text-cyan-200'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>

      {/* Active Modals */}
      {activeModal === 'dealership' && <DealershipModal engineRef={engineRef} />}
      {activeModal === 'garage' && <GarageModal engineRef={engineRef} initialMode="garage" />}
      {activeModal === 'customize' && <GarageModal engineRef={engineRef} initialMode="customize" />}
      {activeModal === 'races' && <RacesModal engineRef={engineRef} />}
      {activeModal === 'map' && <MapModal engineRef={engineRef} />}
      {activeModal === 'quests' && <QuestsModal />}
      {activeModal === 'jobs' && <JobsModal engineRef={engineRef} />}
      {activeModal === 'houses' && <HousesModal engineRef={engineRef} />}
      {activeModal === 'cafe' && <CafeModal engineRef={engineRef} />}
      {activeModal === 'brookhaven_rp' && <BrookhavenModal engineRef={engineRef} />}
      {activeModal === 'settings' && <SettingsModal />}
    </div>
  );
};
