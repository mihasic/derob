import React, { useEffect, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Flame,
  Gauge,
  Lightbulb,
  LogOut,
  ParkingSquareOff,
  RotateCcw,
  Siren,
} from 'lucide-react';
import type { GameEngine } from '../engine/GameEngine';
import { telemetry } from '../store/telemetry';
import { useGameStore } from '../store/useGameStore';

interface Props {
  engineRef: React.RefObject<GameEngine | null>;
}

export const Speedometer: React.FC<Props> = ({ engineRef }) => {
  const units = useGameStore((s) => s.settings.units);
  const teamRole = useGameStore((s) => s.teamRole);
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 50);
    return () => clearInterval(id);
  }, []);

  if (!telemetry.isInVehicle) return null;

  const speedVal = units === 'mph' ? telemetry.speedMph : telemetry.speedKmh;
  const unitLabel = units === 'mph' ? 'МИЛЬ/Ч' : 'КМ/Ч';
  const camLabels: Record<string, string> = {
    chase: 'Позади',
    far: 'Дальняя',
    hood: 'Капот',
    cockpit: 'Салон',
    cinematic: 'Кино',
  };
  const rpmPct = Math.max(0, Math.min(1, telemetry.rpm / telemetry.maxRpm));
  const gearLabel = telemetry.gear === -1 ? 'R' : telemetry.gear === 0 ? 'N' : String(telemetry.gear);

  // SVG Radial Arc parameters (230 degree sweep)
  const radius = 64;
  const circ = 2 * Math.PI * radius;
  const arcFraction = 230 / 360;
  const arcLen = circ * arcFraction;
  const dashOffset = arcLen * (1 - rpmPct);
  const isRedline = rpmPct > 0.84;

  const isPolice = teamRole === 'police' || telemetry.activeVehicleSpecId === 'wayfort-interceptor';

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-2 select-none" data-testid="speedometer-cluster">
      {/* Compact Vehicle Quick-Controls Bar */}
      <div className="de-glass rounded-xl px-2 py-1.5 flex items-center gap-1.5 text-xs">
        <button
          onClick={() => engineRef.current?.input.emit('toggleHeadlights')}
          title="Фары (L)"
          className={`p-1.5 rounded-lg transition ${
            telemetry.headlightsOn ? 'bg-sky-500/30 text-sky-300' : 'text-slate-400 hover:text-white hover:bg-white/10'
          }`}
        >
          <Lightbulb className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => engineRef.current?.input.emit('toggleDoors')}
          title="Открыть/закрыть двери (T)"
          className={`p-1.5 rounded-lg transition ${
            telemetry.doorsOpen ? 'bg-cyan-500/30 text-cyan-300' : 'text-slate-400 hover:text-white hover:bg-white/10'
          }`}
        >
          <DoorOpen className="w-3.5 h-3.5" />
        </button>
        {isPolice && (
          <button
            onClick={() => engineRef.current?.input.emit('toggleSiren')}
            title="Полицейская сирена (U)"
            className={`p-1.5 rounded-lg transition ${
              telemetry.sirenOn ? 'bg-red-500/40 text-red-300 animate-pulse' : 'text-slate-400 hover:text-white hover:bg-white/10'
            }`}
          >
            <Siren className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          onClick={() => engineRef.current?.input.emit('cycleCamera')}
          title="Сменить камеру (V)"
          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition flex items-center gap-1"
        >
          <Camera className="w-3.5 h-3.5" />
          <span className="text-[10px] font-semibold uppercase tracking-wide">{camLabels[telemetry.cameraMode] ?? telemetry.cameraMode}</span>
        </button>
        <button
          onClick={() => engineRef.current?.recoverOrCheckpointReset(false)}
          title="Поставить на колёса (R)"
          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => engineRef.current?.recoverOrCheckpointReset(true)}
          title="Развернуть на 180°"
          className="px-1.5 py-1 rounded-lg text-slate-300 hover:text-cyan-300 hover:bg-white/10 transition text-[10px] font-bold"
        >
          180°
        </button>
        <button
          onClick={() => engineRef.current?.toggleEnterExitVehicle()}
          title="Выйти из машины (F)"
          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-amber-500/30 text-slate-200 hover:text-amber-200 transition flex items-center gap-1 font-medium"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Выйти</span>
        </button>
        <button
          onClick={() => engineRef.current?.despawnActiveVehicle()}
          data-testid="speedo-despawn-btn"
          title="Убрать машину в гараж"
          className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/40 text-rose-200 hover:text-white transition flex items-center gap-1 font-medium"
        >
          <ParkingSquareOff className="w-3.5 h-3.5" />
          <span>Убрать</span>
        </button>
      </div>

      {/* Main Driving Empire Speedometer & Tachometer Pod */}
      <div className="de-glass rounded-2xl p-3.5 w-[248px] relative overflow-hidden">
        {/* Top indicator strip (Blinkers, Cruise, Drift, Transmission) */}
        <div className="flex items-center justify-between mb-1 px-1">
          <div className="flex items-center gap-1.5">
            <ChevronLeft
              className={`w-4 h-4 transition ${
                telemetry.leftBlinker || telemetry.hazardsOn ? 'text-amber-400 animate-pulse' : 'text-slate-700'
              }`}
            />
            <ChevronRight
              className={`w-4 h-4 transition ${
                telemetry.rightBlinker || telemetry.hazardsOn ? 'text-amber-400 animate-pulse' : 'text-slate-700'
              }`}
            />
          </div>

          <div className="flex items-center gap-1.5">
            {telemetry.isDrifting && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/50 text-[10px] font-bold text-amber-300 tracking-wider">
                ДРИФТ
              </span>
            )}
            {telemetry.cruiseControlMph !== null && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/50 text-[10px] font-bold text-emerald-300 flex items-center gap-0.5">
                <Gauge className="w-3 h-3" /> {Math.round(telemetry.cruiseControlMph * 1.60934)}
              </span>
            )}
            <button
              onClick={() => engineRef.current?.input.emit('toggleTransmission')}
              title="Авто / Механика (M)"
              className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold text-cyan-300 tracking-wider uppercase"
            >
              {telemetry.transmissionMode === 'auto' ? 'АВТО' : 'МЕХ'}
            </button>
          </div>
        </div>

        {/* SVG Radial Tachometer + Digital Speed */}
        <div className="relative flex items-center justify-center h-[132px]">
          <svg width="160" height="145" viewBox="0 0 160 145" className="-mt-2">
            <defs>
              <linearGradient id="rpmGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#00d2ff" />
                <stop offset="68%" stopColor="#38bdf8" />
                <stop offset="86%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#ef4444" />
              </linearGradient>
            </defs>
            {/* Background track arc */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="rgba(148,163,184,0.18)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={`${arcLen} ${circ}`}
              transform="rotate(155 80 80)"
            />
            {/* Active RPM arc */}
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={isRedline ? '#ef4444' : 'url(#rpmGrad)'}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={`${arcLen} ${circ}`}
              strokeDashoffset={dashOffset}
              transform="rotate(155 80 80)"
              style={{ transition: 'stroke-dashoffset 60ms linear' }}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center pt-2">
            <span
              className="font-racing text-5xl font-bold tracking-tight leading-none text-white drop-shadow"
              data-testid="speed-readout"
            >
              {speedVal}
            </span>
            <span className="text-[11px] font-bold tracking-[0.2em] text-slate-400 mt-0.5">{unitLabel}</span>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/40 font-racing text-xs font-bold text-cyan-200">
                ПЕРЕДАЧА {gearLabel}
              </span>
              <span className="text-[10px] font-mono text-slate-400">{(telemetry.rpm / 1000).toFixed(1)}k</span>
            </div>
          </div>
        </div>

        {/* Nitro Boost Gauge */}
        <div className="mt-1">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider mb-1">
            <span className={`flex items-center gap-1 ${telemetry.isBoosting ? 'text-orange-400' : 'text-sky-300'}`}>
              <Flame className="w-3 h-3" /> Нитро [Shift]
            </span>
            <span className="font-mono text-slate-300">{Math.round(telemetry.nitro)}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-900/90 border border-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-75 ${
                telemetry.isBoosting
                  ? 'bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-300 shadow-[0_0_12px_rgba(249,115,22,0.85)]'
                  : 'bg-gradient-to-r from-blue-600 via-cyan-400 to-sky-300'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, telemetry.nitro))}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
