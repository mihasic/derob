import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Car,
  Flame,
  Hand,
  Lightbulb,
  Volume2,
  Zap,
} from 'lucide-react';
import type { GameEngine } from '../engine/GameEngine';
import { telemetry } from '../store/telemetry';
import { useGameStore } from '../store/useGameStore';

interface Props {
  engineRef: React.RefObject<GameEngine | null>;
}

export function isTouchDeviceDetected(): boolean {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

/**
 * Multi-touch Tablet / Mobile Control Overlay:
 * - Driving Mode: Left/Right ergonomic steering pads + Horn/Lights on left;
 *   Gas, Brake/Rev, Nitro Boost & Handbrake Drift pedals on right (all simultaneous multi-touch!).
 * - On-Foot Mode: Smooth 360° virtual thumbstick on left + Jump, Sprint & Drive/Interact on right.
 */
export const TouchControls: React.FC<Props> = ({ engineRef }) => {
  const touchSetting = useGameStore((s) => s.settings.touchControls);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const raceResult = useGameStore((s) => s.raceResult);

  const [inVehicle, setInVehicle] = useState(telemetry.isInVehicle);
  const [steerLeft, setSteerLeft] = useState(false);
  const [steerRight, setSteerRight] = useState(false);
  const [gasActive, setGasActive] = useState(false);
  const [brakeActive, setBrakeActive] = useState(false);
  const [nitroActive, setNitroActive] = useState(false);
  const [driftActive, setDriftActive] = useState(false);
  const [sprintActive, setSprintActive] = useState(false);
  const [stickKnob, setStickKnob] = useState({ x: 0, y: 0 });
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);

  const enabled =
    touchSetting === 'on' || (touchSetting === 'auto' && isTouchDeviceDetected());

  useEffect(() => {
    const id = setInterval(() => {
      if (telemetry.isInVehicle !== inVehicle) {
        setInVehicle(telemetry.isInVehicle);
      }
    }, 100);
    return () => clearInterval(id);
  }, [inVehicle]);

  // Keep InputManager synced with touch button states
  useEffect(() => {
    const inp = engineRef.current?.input.state;
    if (!inp) return;
    inp.touchSteer = (steerRight ? 1 : 0) - (steerLeft ? 1 : 0);
    inp.touchThrottle = gasActive ? 1 : 0;
    inp.touchBrake = brakeActive ? 1 : 0;
    inp.touchBoost = nitroActive;
    inp.touchHandbrake = driftActive;
    inp.touchSprint = sprintActive;
  }, [engineRef, steerLeft, steerRight, gasActive, brakeActive, nitroActive, driftActive, sprintActive]);

  // Reset touch inputs when disabled or modal opens
  useEffect(() => {
    if (!enabled || activeModal !== 'none' || raceResult !== null) {
      setSteerLeft(false);
      setSteerRight(false);
      setGasActive(false);
      setBrakeActive(false);
      setNitroActive(false);
      setDriftActive(false);
      setStickKnob({ x: 0, y: 0 });
      const inp = engineRef.current?.input.state;
      if (inp) {
        inp.touchSteer = 0;
        inp.touchThrottle = 0;
        inp.touchBrake = 0;
        inp.touchBoost = false;
        inp.touchHandbrake = false;
        inp.touchMoveX = 0;
        inp.touchMoveY = 0;
        inp.touchJump = false;
      }
    }
  }, [enabled, activeModal, raceResult, engineRef]);

  if (!enabled || activeModal !== 'none' || raceResult !== null) return null;

  const updateStickFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setStickKnob({ x: dx, y: dy });
    const inp = engineRef.current?.input.state;
    if (inp) {
      inp.touchMoveX = dx / maxR;
      inp.touchMoveY = -(dy / maxR);
    }
  };

  const resetStick = () => {
    stickPointerId.current = null;
    setStickKnob({ x: 0, y: 0 });
    const inp = engineRef.current?.input.state;
    if (inp) {
      inp.touchMoveX = 0;
      inp.touchMoveY = 0;
    }
  };

  if (inVehicle) {
    return (
      <div className="fixed inset-0 pointer-events-none z-25 select-none touch-none" data-testid="touch-driving-controls">
        {/* BOTTOM-LEFT: Ergonomic Tablet Steering Pads + Horn & Lights */}
        <div className="fixed bottom-5 left-5 pointer-events-auto flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                if (engineRef.current) engineRef.current.input.state.horn = true;
              }}
              onPointerUp={() => {
                if (engineRef.current) engineRef.current.input.state.horn = false;
              }}
              onPointerCancel={() => {
                if (engineRef.current) engineRef.current.input.state.horn = false;
              }}
              className="de-glass rounded-xl px-3.5 py-2 text-xs font-bold text-slate-200 active:bg-cyan-500/35 flex items-center gap-1.5 touch-none"
            >
              <Volume2 className="w-4 h-4 text-cyan-400" /> Сигнал
            </button>
            <button
              onClick={() => engineRef.current?.input.emit('toggleHeadlights')}
              className="de-glass rounded-xl px-3.5 py-2 text-xs font-bold text-slate-200 active:bg-sky-500/35 flex items-center gap-1.5 touch-none"
            >
              <Lightbulb className="w-4 h-4 text-amber-300" /> Фары
            </button>
            <button
              onClick={() => engineRef.current?.recoverOrCheckpointReset()}
              data-testid="touch-flip-btn"
              className="de-glass rounded-xl px-3.5 py-2 text-xs font-bold text-amber-300 active:bg-amber-500/35 flex items-center gap-1.5 touch-none"
            >
              🔄 На колёса
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              data-testid="touch-steer-left"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setSteerLeft(true);
              }}
              onPointerUp={() => setSteerLeft(false)}
              onPointerCancel={() => setSteerLeft(false)}
              className={`w-24 h-24 rounded-3xl border-2 flex items-center justify-center transition touch-none ${
                steerLeft
                  ? 'bg-cyan-500/45 border-cyan-300 scale-95 shadow-[0_0_24px_rgba(0,210,255,0.5)]'
                  : 'de-glass border-white/20 text-white'
              }`}
            >
              <ArrowLeft className="w-10 h-10" />
            </button>

            <button
              data-testid="touch-steer-right"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setSteerRight(true);
              }}
              onPointerUp={() => setSteerRight(false)}
              onPointerCancel={() => setSteerRight(false)}
              className={`w-24 h-24 rounded-3xl border-2 flex items-center justify-center transition touch-none ${
                steerRight
                  ? 'bg-cyan-500/45 border-cyan-300 scale-95 shadow-[0_0_24px_rgba(0,210,255,0.5)]'
                  : 'de-glass border-white/20 text-white'
              }`}
            >
              <ArrowRight className="w-10 h-10" />
            </button>
          </div>
        </div>

        {/* BOTTOM-RIGHT (Left of Speedometer): Multi-touch Gas, Brake/Rev, Nitro & Drift Pedals */}
        <div className="fixed bottom-5 right-[272px] pointer-events-auto flex items-end gap-3">
          {/* Drift + Nitro Column */}
          <div className="flex flex-col gap-2.5">
            <button
              data-testid="touch-nitro"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setNitroActive(true);
              }}
              onPointerUp={() => setNitroActive(false)}
              onPointerCancel={() => setNitroActive(false)}
              className={`w-20 h-20 rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 font-racing font-bold text-xs touch-none transition ${
                nitroActive
                  ? 'bg-orange-500/60 border-amber-300 scale-95 shadow-[0_0_24px_rgba(249,115,22,0.75)] text-white'
                  : 'de-glass border-orange-400/45 text-orange-300'
              }`}
            >
              <Flame className="w-6 h-6" />
              НИТРО
            </button>

            <button
              data-testid="touch-drift"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setDriftActive(true);
              }}
              onPointerUp={() => setDriftActive(false)}
              onPointerCancel={() => setDriftActive(false)}
              className={`w-20 h-16 rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 font-racing font-bold text-[11px] touch-none transition ${
                driftActive
                  ? 'bg-amber-500/55 border-amber-300 scale-95 text-white'
                  : 'de-glass border-amber-400/35 text-amber-200'
              }`}
            >
              <Hand className="w-5 h-5" />
              ДРИФТ
            </button>
          </div>

          {/* Brake / Reverse Pedal */}
          <button
            data-testid="touch-brake"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setBrakeActive(true);
            }}
            onPointerUp={() => setBrakeActive(false)}
            onPointerCancel={() => setBrakeActive(false)}
            className={`w-20 h-24 rounded-3xl border-2 flex flex-col items-center justify-center gap-1 font-racing font-bold text-xs touch-none transition ${
              brakeActive
                ? 'bg-rose-500/55 border-rose-300 scale-95 text-white'
                : 'de-glass border-rose-400/40 text-rose-300'
            }`}
          >
            <ArrowDown className="w-7 h-7" />
            ТОРМОЗ
          </button>

          {/* Gas / Accelerate Pedal */}
          <button
            data-testid="touch-gas"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setGasActive(true);
            }}
            onPointerUp={() => setGasActive(false)}
            onPointerCancel={() => setGasActive(false)}
            className={`w-24 h-32 rounded-3xl border-2 flex flex-col items-center justify-center gap-1 font-racing font-bold text-sm touch-none transition ${
              gasActive
                ? 'bg-emerald-500/60 border-emerald-300 scale-95 shadow-[0_0_28px_rgba(34,197,94,0.6)] text-white'
                : 'de-glass border-emerald-400/50 text-emerald-300'
            }`}
          >
            <ArrowUp className="w-8 h-8" />
            ГАЗ
          </button>
        </div>
      </div>
    );
  }

  // ON-FOOT TABLET MODE: Virtual 360° Thumbstick + Jump / Sprint / Drive Buttons
  return (
    <div className="fixed inset-0 pointer-events-none z-25 select-none touch-none" data-testid="touch-onfoot-controls">
      {/* BOTTOM-LEFT: Virtual 360° Analog Thumbstick */}
      <div
        ref={stickRef}
        data-testid="touch-joystick"
        onPointerDown={(e) => {
          e.preventDefault();
          stickPointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStickFromEvent(e);
        }}
        onPointerMove={(e) => {
          if (stickPointerId.current === e.pointerId) updateStickFromEvent(e);
        }}
        onPointerUp={(e) => {
          if (stickPointerId.current === e.pointerId) resetStick();
        }}
        onPointerCancel={resetStick}
        className="fixed bottom-16 left-6 pointer-events-auto w-36 h-36 rounded-full de-glass border-2 border-white/20 flex items-center justify-center touch-none"
      >
        <div
          className="w-14 h-14 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 border-2 border-white/70 shadow-lg pointer-events-none"
          style={{ transform: `translate(${stickKnob.x}px, ${stickKnob.y}px)` }}
        />
      </div>

      {/* BOTTOM-RIGHT: Jump, Sprint & Drive Action Buttons */}
      <div className="fixed bottom-6 right-6 pointer-events-auto flex items-end gap-3">
        <button
          onClick={() => setSprintActive((s) => !s)}
          className={`w-18 h-18 rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 font-racing font-bold text-[11px] touch-none ${
            sprintActive ? 'bg-amber-400 text-slate-950 border-white' : 'de-glass border-white/20 text-amber-300'
          }`}
        >
          <Zap className="w-5 h-5" />
          БЕГ
        </button>

        <button
          onPointerDown={(e) => {
            e.preventDefault();
            if (engineRef.current) engineRef.current.input.state.touchJump = true;
          }}
          onPointerUp={() => {
            if (engineRef.current) engineRef.current.input.state.touchJump = false;
          }}
          onPointerCancel={() => {
            if (engineRef.current) engineRef.current.input.state.touchJump = false;
          }}
          className="w-20 h-20 rounded-3xl de-glass border-2 border-cyan-400/50 active:bg-cyan-500/40 text-cyan-200 flex flex-col items-center justify-center gap-0.5 font-racing font-bold text-xs touch-none"
        >
          <ArrowUp className="w-6 h-6" />
          ПРЫЖОК
        </button>

        <button
          onClick={() => {
            if (telemetry.hasActiveVehicle) {
              engineRef.current?.enterActiveVehicle();
            } else {
              setActiveModal('garage');
            }
          }}
          className="w-24 h-24 rounded-3xl bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 border-2 border-white/50 shadow-xl flex flex-col items-center justify-center gap-1 font-racing font-bold text-xs touch-none active:scale-95 transition"
        >
          <Car className="w-7 h-7" />
          {telemetry.hasActiveVehicle ? 'ЗА РУЛЬ' : 'ГАРАЖ'}
        </button>
      </div>
    </div>
  );
};
