import React, { useEffect, useState } from 'react';
import { Award, Flag, Play, RotateCcw, Timer, Trophy, X } from 'lucide-react';
import { RACE_CATALOG } from '../data/races';
import type { GameEngine } from '../engine/GameEngine';
import { telemetry } from '../store/telemetry';
import { useGameStore } from '../store/useGameStore';

interface Props {
  engineRef: React.RefObject<GameEngine | null>;
}

function formatTime(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((totalSec % 1) * 100);
  return `${mins}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export const RacesModal: React.FC<Props> = ({ engineRef }) => {
  const bestTimes = useGameStore((s) => s.raceBestTimes);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
      data-testid="races-modal"
    >
      <div className="de-glass rounded-3xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center">
              <Flag className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h2 className="font-racing text-xl font-bold text-white">ГОНКИ</h2>
              <p className="text-xs text-slate-400">6 гоночных трасс — мгновенный телепорт на старт</p>
            </div>
          </div>
          <button
            onClick={() => setActiveModal('none')}
            className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/30 text-slate-200"
            data-testid="close-modal-btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5 overflow-y-auto">
          {RACE_CATALOG.map((race) => {
            const pb = bestTimes[race.id];
            return (
              <div
                key={race.id}
                className="rounded-2xl bg-slate-900/80 border border-white/10 hover:border-amber-400/50 p-4 flex flex-col justify-between gap-3 transition"
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
                      {race.laps > 1 ? `${race.laps} круга` : 'Спринт'}
                    </span>
                    <span className="text-xs font-bold text-emerald-400">До €{race.maxPayout.toLocaleString()}</span>
                  </div>
                  <h3 className="font-racing text-lg font-bold text-white">{race.name}</h3>
                  <p className="text-xs text-slate-400 mt-1">{race.description}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <div className="text-xs text-slate-400 flex items-center gap-3">
                    <span>Соперников: {race.aiCount}</span>
                    <span className="flex items-center gap-1 text-cyan-300 font-mono">
                      <Timer className="w-3.5 h-3.5" /> {pb ? formatTime(pb) : 'Нет рекорда'}
                    </span>
                  </div>
                  <button
                    onClick={() => engineRef.current?.startRaceById(race.id)}
                    data-testid={`start-race-${race.id}`}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition shadow"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Старт
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const LiveRaceHUD: React.FC<Props> = ({ engineRef }) => {
  const raceResult = useGameStore((s) => s.raceResult);
  const setRaceResult = useGameStore((s) => s.setRaceResult);
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60);
    return () => clearInterval(id);
  }, []);

  return (
    <>
      {/* Active Race Top Telemetry Banner */}
      {telemetry.raceActive && (
        <div
          className="fixed top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex flex-col items-center gap-2"
          data-testid="live-race-hud"
        >
          <div className="de-glass rounded-2xl px-5 py-2.5 flex items-center gap-5 border-amber-400/40">
            <div className="text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">МЕСТО</div>
              <div className="font-racing text-2xl font-bold text-amber-400">
                {telemetry.racePosition}
                <span className="text-sm text-slate-400">/{telemetry.raceTotalRacers}</span>
              </div>
            </div>
            <div className="h-8 w-px bg-white/10" />
            <div className="text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">КРУГ</div>
              <div className="font-racing text-xl font-bold text-white">
                {telemetry.raceLap}/{telemetry.raceTotalLaps}
              </div>
            </div>
            <div className="h-8 w-px bg-white/10" />
            <div className="text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">ТОЧКА</div>
              <div className="font-racing text-xl font-bold text-cyan-300">
                {telemetry.raceCheckpoint}/{telemetry.raceTotalCheckpoints}
              </div>
            </div>
            <div className="h-8 w-px bg-white/10" />
            <div className="hidden min-[561px]:block text-center min-w-[82px]">
              <div className="text-[10px] font-bold uppercase text-slate-400">ВРЕМЯ</div>
              <div className="font-racing text-xl font-bold text-white font-mono">
                {formatTime(telemetry.raceElapsedMs)}
              </div>
            </div>
            <div className="flex items-center gap-1.5 ml-2">
              <button
                onClick={() => engineRef.current?.recoverOrCheckpointReset()}
                title="Вернуться к контрольной точке (R)"
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={() => engineRef.current?.raceManager.abortRace()}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-xs font-bold"
              >
                Выйти
              </button>
            </div>
          </div>

          {telemetry.raceMissedWarning && (
            <div className="px-4 py-1.5 rounded-xl bg-rose-600/90 text-white text-xs font-bold animate-pulse">
              Съехали с трассы! Нажмите [R] для возврата к контрольной точке
            </div>
          )}
        </div>
      )}

      {/* 3 - 2 - 1 - GO Countdown Overlay */}
      {telemetry.raceActive && telemetry.raceCountdown >= 0 && (
        <div className="fixed inset-0 z-30 pointer-events-none flex items-center justify-center">
          <div className="font-racing text-9xl font-bold text-amber-400 drop-shadow-[0_0_40px_rgba(250,204,21,0.85)] animate-pulse">
            {telemetry.raceCountdown === 0 ? 'СТАРТ!' : telemetry.raceCountdown}
          </div>
        </div>
      )}

      {/* Post-Race Podium & Rewards Modal */}
      {raceResult && (
        <div className="fixed inset-0 z-50 pointer-events-auto bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="de-glass rounded-3xl w-full max-w-lg p-6 space-y-4 border-amber-400/40">
            <div className="text-center">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 flex items-center justify-center shadow-lg mb-2">
                <Trophy className="w-8 h-8 text-slate-950" />
              </div>
              <div className="text-xs font-bold uppercase tracking-widest text-amber-400">{raceResult.raceName}</div>
              <h2 className="font-racing text-4xl font-bold text-white mt-1">
                {raceResult.placement === 1
                  ? '1-Е МЕСТО — ПОБЕДА!'
                  : `${raceResult.placement}-Е МЕСТО`}
              </h2>
              {raceResult.isPersonalBest && (
                <span className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-xs font-bold text-cyan-300">
                  <Award className="w-3.5 h-3.5" /> НОВЫЙ ЛИЧНЫЙ РЕКОРД
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl bg-slate-900/80 p-3 border border-white/10">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Время</div>
                <div className="font-racing text-lg font-bold text-white">{formatTime(raceResult.elapsedMs)}</div>
              </div>
              <div className="rounded-xl bg-slate-900/80 p-3 border border-white/10">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Макс. скорость</div>
                <div className="font-racing text-lg font-bold text-sky-300">{Math.round(raceResult.topSpeedMph * 1.60934)} КМ/Ч</div>
              </div>
              <div className="rounded-xl bg-emerald-500/15 p-3 border border-emerald-400/35">
                <div className="text-[10px] text-emerald-300 uppercase font-bold">Награда</div>
                <div className="font-racing text-lg font-bold text-emerald-400">
                  +€{raceResult.cashEarned.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-slate-900/70 border border-white/10 divide-y divide-white/5 max-h-44 overflow-y-auto">
              {raceResult.standings.map((st, idx) => (
                <div
                  key={`${st.name}-${idx}`}
                  className={`px-3 py-2 flex items-center justify-between text-xs ${
                    st.isPlayer ? 'bg-cyan-500/15 text-white font-bold' : 'text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 font-racing text-amber-400">#{idx + 1}</span>
                    <span>{st.name}</span>
                    <span className="text-slate-500">({st.carName})</span>
                  </div>
                  <span className="font-mono">{formatTime(st.timeMs)}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => {
                  const id = raceResult.raceId;
                  setRaceResult(null);
                  engineRef.current?.startRaceById(id);
                }}
                className="py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition"
              >
                Повторить
              </button>
              <button
                onClick={() => setRaceResult(null)}
                className="py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm transition"
              >
                Свободная езда
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
