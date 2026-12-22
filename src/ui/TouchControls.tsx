import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Car,
  Flame,
  Gauge,
  Hand,
  Square,
  Wind,
  Zap,
} from 'lucide-react';
import type { GameEngine } from '../engine/GameEngine';
import { telemetry } from '../store/telemetry';
import { useGameStore } from '../store/useGameStore';

interface Props {
  engineRef: React.RefObject<GameEngine | null>;
}

type TouchControlMode = 'onfoot' | 'driving' | 'plane' | 'helicopter' | 'parachute';
type TouchSetting = 'auto' | 'on' | 'off';

export function isTouchDeviceDetected(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

export function isTouchControlsEnabled(setting: TouchSetting): boolean {
  return setting === 'on' || (setting === 'auto' && isTouchDeviceDetected());
}

function detectControlMode(engine: GameEngine | null): TouchControlMode {
  if (engine?.parachute.visible) return 'parachute';
  const fieldActive = engine?.map.airfield.active;
  if (fieldActive) {
    return fieldActive.rotorcraft ? 'helicopter' : 'plane';
  }
  if (telemetry.isInVehicle) {
    const kind = engine?.activeVehicleEntity?.spec.modelKind;
    if (kind === 'proc_helicopter') return 'helicopter';
    if (kind === 'proc_airplane' || kind === 'proc_jet') return 'plane';
    return 'driving';
  }
  return 'onfoot';
}

interface HoldButtonProps {
  testId?: string;
  active: boolean;
  onActiveChange: (active: boolean) => void;
  onPressStart?: () => void;
  baseClass: string;
  activeClass: string;
  idleClass: string;
  children: React.ReactNode;
}

const HoldButton: React.FC<HoldButtonProps> = ({
  testId,
  active,
  onActiveChange,
  onPressStart,
  baseClass,
  activeClass,
  idleClass,
  children,
}) => (
  <button
    data-testid={testId}
    onPointerDown={(e) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      onPressStart?.();
      onActiveChange(true);
    }}
    onPointerUp={() => onActiveChange(false)}
    onPointerCancel={() => onActiveChange(false)}
    onLostPointerCapture={() => onActiveChange(false)}
    className={`${baseClass} touch-none transition ${active ? activeClass : idleClass}`}
  >
    {children}
  </button>
);

interface SteeringPadsProps {
  steerLeft: boolean;
  steerRight: boolean;
  setSteerLeft: (v: boolean) => void;
  setSteerRight: (v: boolean) => void;
}

const SteeringPads: React.FC<SteeringPadsProps> = ({
  steerLeft,
  steerRight,
  setSteerLeft,
  setSteerRight,
}) => (
  <div className="ride-steering">
    <HoldButton
      testId="touch-steer-left"
      active={steerLeft}
      onActiveChange={setSteerLeft}
      baseClass="w-24 h-24 rounded-3xl border-2 flex items-center justify-center"
      activeClass="bg-cyan-500/45 border-cyan-300 scale-95 shadow-[0_0_24px_rgba(0,210,255,0.5)]"
      idleClass="de-glass border-white/20 text-white"
    >
      <ArrowLeft className="w-10 h-10" />
    </HoldButton>

    <HoldButton
      testId="touch-steer-right"
      active={steerRight}
      onActiveChange={setSteerRight}
      baseClass="w-24 h-24 rounded-3xl border-2 flex items-center justify-center"
      activeClass="bg-cyan-500/45 border-cyan-300 scale-95 shadow-[0_0_24px_rgba(0,210,255,0.5)]"
      idleClass="de-glass border-white/20 text-white"
    >
      <ArrowRight className="w-10 h-10" />
    </HoldButton>
  </div>
);

interface VirtualStickProps {
  testId: string;
  borderClass: string;
  onVectorChange: (nx: number, ny: number) => void;
}

const VirtualStick: React.FC<VirtualStickProps> = ({ testId, borderClass, onVectorChange }) => {
  const knobRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const boundsRef = useRef<{ cx: number; cy: number; maxR: number } | null>(null);

  const setKnobOffset = (x: number, y: number) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate(${x}px, ${y}px)`;
    }
  };

  const updateFromPointer = (clientX: number, clientY: number) => {
    const b = boundsRef.current;
    if (!b) return;
    let dx = clientX - b.cx;
    let dy = clientY - b.cy;
    const dist = Math.hypot(dx, dy);
    if (dist > b.maxR) {
      dx = (dx / dist) * b.maxR;
      dy = (dy / dist) * b.maxR;
    }
    setKnobOffset(dx, dy);
    onVectorChange(dx / b.maxR, -(dy / b.maxR));
  };

  const reset = () => {
    if (pointerIdRef.current === null) return;
    pointerIdRef.current = null;
    boundsRef.current = null;
    setKnobOffset(0, 0);
    onVectorChange(0, 0);
  };

  return (
    <div
      data-testid={testId}
      onPointerDown={(e) => {
        e.preventDefault();
        const rect = e.currentTarget.getBoundingClientRect();
        boundsRef.current = {
          cx: rect.left + rect.width / 2,
          cy: rect.top + rect.height / 2,
          maxR: rect.width * 0.38,
        };
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current === e.pointerId) updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current === e.pointerId) reset();
      }}
      onPointerCancel={reset}
      onLostPointerCapture={reset}
      className={`ride-stick fixed pointer-events-auto w-36 h-36 rounded-full de-glass border-2 ${borderClass} flex items-center justify-center touch-none`}
    >
      <div
        ref={knobRef}
        className="w-14 h-14 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 border-2 border-white/70 shadow-lg pointer-events-none"
      />
    </div>
  );
};

/**
 * Multi-touch Tablet / Mobile Control Overlay:
 * - Driving Mode: Left/Right ergonomic steering pads; Gas, Brake/Rev, Nitro Boost & Handbrake Drift pedals.
 * - Plane Mode: Left/Right banking pads; Toggleable Throttle (auto-hold), Climb/Descend, Afterburner/Cut.
 * - Helicopter Mode: Left 360° flight stick (forward + yaw, release to hover); Right Climb/Descend pads.
 * - Parachute Mode: Left/Right steering pads; Right Fast Descent & Forward Glide pads.
 * - On-Foot Mode: Smooth 360° virtual thumbstick on left + Jump, Sprint & Drive/Interact on right.
 */
export const TouchControls: React.FC<Props> = ({ engineRef }) => {
  const touchSetting = useGameStore((s) => s.settings.touchControls);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const raceResult = useGameStore((s) => s.raceResult);

  const enabled = isTouchControlsEnabled(touchSetting);

  const [mode, setMode] = useState<TouchControlMode>(() => detectControlMode(engineRef.current));
  const [steerLeft, setSteerLeft] = useState(false);
  const [steerRight, setSteerRight] = useState(false);
  const [gasActive, setGasActive] = useState(false);
  const [throttleLocked, setThrottleLocked] = useState(false);
  const [brakeActive, setBrakeActive] = useState(false);
  const [nitroActive, setNitroActive] = useState(false);
  const [driftActive, setDriftActive] = useState(false);
  const [sprintActive, setSprintActive] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    setMode(detectControlMode(engineRef.current));
    const id = setInterval(() => {
      const next = detectControlMode(engineRef.current);
      setMode((prev) => (prev === next ? prev : next));
    }, 100);
    return () => clearInterval(id);
  }, [enabled, engineRef]);

  // Keep InputManager synced with touch button states
  useEffect(() => {
    const inp = engineRef.current?.input.state;
    if (!inp) return;
    if (mode !== 'helicopter') {
      inp.touchSteer = (steerRight ? 1 : 0) - (steerLeft ? 1 : 0);
      inp.touchThrottle = mode === 'plane' ? (throttleLocked ? 1 : 0) : gasActive ? 1 : 0;
    }
    inp.touchBrake = brakeActive ? 1 : 0;
    inp.touchBoost = nitroActive;
    inp.touchHandbrake = driftActive;
    inp.touchSprint = sprintActive;
  }, [
    engineRef,
    mode,
    steerLeft,
    steerRight,
    gasActive,
    throttleLocked,
    brakeActive,
    nitroActive,
    driftActive,
    sprintActive,
  ]);

  // Reset touch inputs when disabled, modal opens, control mode changes, or unmounted
  useEffect(() => {
    const clearEngineInputs = () => {
      const inp = engineRef.current?.input.state;
      if (!inp) return;
      inp.touchSteer = 0;
      inp.touchThrottle = 0;
      inp.touchBrake = 0;
      inp.touchBoost = false;
      inp.touchHandbrake = false;
      inp.touchSprint = false;
      inp.touchMoveX = 0;
      inp.touchMoveY = 0;
      inp.touchJump = false;
    };

    setSprintActive(false);
    setSteerLeft(false);
    setSteerRight(false);
    setGasActive(false);
    setThrottleLocked(false);
    setBrakeActive(false);
    setNitroActive(false);
    setDriftActive(false);
    clearEngineInputs();

    return clearEngineInputs;
  }, [enabled, activeModal, raceResult, engineRef, mode]);

  if (!enabled || activeModal !== 'none' || raceResult !== null) return null;

  const handleStickVector = (nx: number, ny: number) => {
    const inp = engineRef.current?.input.state;
    if (!inp) return;
    if (mode === 'helicopter') {
      inp.touchSteer = nx;
      inp.touchThrottle = Math.max(0, ny);
    } else {
      inp.touchMoveX = nx;
      inp.touchMoveY = ny;
    }
  };

  if (mode === 'plane') {
    const hasAfterburner = telemetry.isInVehicle;
    return (
      <div className="fixed inset-0 pointer-events-none z-25 select-none touch-none" data-testid="touch-plane-controls">
        <SteeringPads
          steerLeft={steerLeft}
          steerRight={steerRight}
          setSteerLeft={setSteerLeft}
          setSteerRight={setSteerRight}
        />

        <div className="ride-pedals">
          <div className="flex flex-col gap-2.5">
            <button
              data-testid="touch-throttle-toggle"
              onPointerDown={(e) => {
                e.preventDefault();
                setThrottleLocked((prev) => !prev);
              }}
              className={`w-20 h-20 rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 font-racing font-bold text-xs touch-none transition ${
                throttleLocked
                  ? 'bg-emerald-500/65 border-emerald-300 scale-95 shadow-[0_0_24px_rgba(34,197,94,0.7)] text-white'
                  : 'de-glass border-emerald-400/45 text-emerald-300'
              }`}
            >
              <Gauge className="w-5 h-5" />
              {throttleLocked ? 'ГАЗ ВКЛ' : 'ГАЗ'}
            </button>

            {hasAfterburner ? (
              <HoldButton
                testId="touch-nitro"
                active={nitroActive}
                onActiveChange={setNitroActive}
                baseClass="w-20 h-16 rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 font-racing font-bold text-[11px]"
                activeClass="bg-orange-500/60 border-amber-300 scale-95 shadow-[0_0_24px_rgba(249,115,22,0.75)] text-white"
                idleClass="de-glass border-orange-400/45 text-orange-300"
              >
                <Flame className="w-5 h-5" />
                ФОРСАЖ
              </HoldButton>
            ) : (
              <HoldButton
                testId="touch-throttle-cut"
                active={brakeActive && !throttleLocked}
                onActiveChange={setBrakeActive}
                onPressStart={() => setThrottleLocked(false)}
                baseClass="w-20 h-16 rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 font-racing font-bold text-[11px]"
                activeClass="bg-rose-500/60 border-rose-300 scale-95 text-white"
                idleClass="de-glass border-rose-400/35 text-rose-200"
              >
                <Square className="w-4 h-4" />
                СТОП
              </HoldButton>
            )}
          </div>

          <HoldButton
            testId="touch-descend"
            active={brakeActive}
            onActiveChange={setBrakeActive}
            baseClass="w-20 h-24 rounded-3xl border-2 flex flex-col items-center justify-center gap-1 font-racing font-bold text-xs"
            activeClass="bg-rose-500/55 border-rose-300 scale-95 text-white"
            idleClass="de-glass border-rose-400/40 text-rose-300"
          >
            <ArrowDown className="w-7 h-7" />
            ВНИЗ
          </HoldButton>

          <HoldButton
            testId="touch-climb"
            active={driftActive}
            onActiveChange={setDriftActive}
            baseClass="w-24 h-32 rounded-3xl border-2 flex flex-col items-center justify-center gap-1 font-racing font-bold text-sm"
            activeClass="bg-sky-500/60 border-sky-300 scale-95 shadow-[0_0_28px_rgba(56,189,248,0.6)] text-white"
            idleClass="de-glass border-sky-400/50 text-sky-300"
          >
            <ArrowUp className="w-8 h-8" />
            ВВЕРХ
          </HoldButton>
        </div>
      </div>
    );
  }

  if (mode === 'helicopter') {
    return (
      <div
        className="fixed inset-0 pointer-events-none z-25 select-none touch-none"
        data-testid="touch-helicopter-controls"
      >
        <VirtualStick
          testId="touch-flight-stick"
          borderClass="border-cyan-400/35"
          onVectorChange={handleStickVector}
        />

        <div className="ride-actions">
          <HoldButton
            testId="touch-descend"
            active={brakeActive}
            onActiveChange={setBrakeActive}
            baseClass="w-20 h-24 rounded-3xl border-2 flex flex-col items-center justify-center gap-1 font-racing font-bold text-xs"
            activeClass="bg-rose-500/55 border-rose-300 scale-95 text-white"
            idleClass="de-glass border-rose-400/40 text-rose-300"
          >
            <ArrowDown className="w-7 h-7" />
            ВНИЗ
          </HoldButton>

          <HoldButton
            testId="touch-climb"
            active={driftActive}
            onActiveChange={setDriftActive}
            baseClass="w-24 h-28 rounded-3xl border-2 flex flex-col items-center justify-center gap-1 font-racing font-bold text-xs"
            activeClass="bg-emerald-500/60 border-emerald-300 scale-95 shadow-[0_0_24px_rgba(34,197,94,0.6)] text-white"
            idleClass="de-glass border-emerald-400/50 text-emerald-300"
          >
            <ArrowUp className="w-8 h-8" />
            ВВЕРХ
          </HoldButton>
        </div>
      </div>
    );
  }

  if (mode === 'parachute') {
    return (
      <div
        className="fixed inset-0 pointer-events-none z-25 select-none touch-none"
        data-testid="touch-parachute-controls"
      >
        <SteeringPads
          steerLeft={steerLeft}
          steerRight={steerRight}
          setSteerLeft={setSteerLeft}
          setSteerRight={setSteerRight}
        />

        <div className="ride-actions">
          <HoldButton
            testId="touch-descend"
            active={brakeActive}
            onActiveChange={setBrakeActive}
            baseClass="w-20 h-24 rounded-3xl border-2 flex flex-col items-center justify-center gap-1 font-racing font-bold text-xs"
            activeClass="bg-rose-500/55 border-rose-300 scale-95 text-white"
            idleClass="de-glass border-rose-400/40 text-rose-300"
          >
            <ArrowDown className="w-7 h-7" />
            СПУСК
          </HoldButton>

          <HoldButton
            testId="touch-glide"
            active={gasActive}
            onActiveChange={setGasActive}
            baseClass="w-24 h-28 rounded-3xl border-2 flex flex-col items-center justify-center gap-1 font-racing font-bold text-xs"
            activeClass="bg-sky-500/60 border-sky-300 scale-95 shadow-[0_0_24px_rgba(56,189,248,0.6)] text-white"
            idleClass="de-glass border-sky-400/50 text-sky-300"
          >
            <Wind className="w-7 h-7" />
            ВПЕРЁД
          </HoldButton>
        </div>
      </div>
    );
  }

  if (mode === 'driving') {
    return (
      <div className="fixed inset-0 pointer-events-none z-25 select-none touch-none" data-testid="touch-driving-controls">
        <SteeringPads
          steerLeft={steerLeft}
          steerRight={steerRight}
          setSteerLeft={setSteerLeft}
          setSteerRight={setSteerRight}
        />

        <div className="ride-pedals">
          {/* Drift + Nitro Column */}
          <div className="flex flex-col gap-2.5">
            <HoldButton
              testId="touch-nitro"
              active={nitroActive}
              onActiveChange={setNitroActive}
              baseClass="w-20 h-20 rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 font-racing font-bold text-xs"
              activeClass="bg-orange-500/60 border-amber-300 scale-95 shadow-[0_0_24px_rgba(249,115,22,0.75)] text-white"
              idleClass="de-glass border-orange-400/45 text-orange-300"
            >
              <Flame className="w-6 h-6" />
              НИТРО
            </HoldButton>

            <HoldButton
              testId="touch-drift"
              active={driftActive}
              onActiveChange={setDriftActive}
              baseClass="w-20 h-16 rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 font-racing font-bold text-[11px]"
              activeClass="bg-amber-500/55 border-amber-300 scale-95 text-white"
              idleClass="de-glass border-amber-400/35 text-amber-200"
            >
              <Hand className="w-5 h-5" />
              ДРИФТ
            </HoldButton>
          </div>

          {/* Brake / Reverse Pedal */}
          <HoldButton
            testId="touch-brake"
            active={brakeActive}
            onActiveChange={setBrakeActive}
            baseClass="w-20 h-24 rounded-3xl border-2 flex flex-col items-center justify-center gap-1 font-racing font-bold text-xs"
            activeClass="bg-rose-500/55 border-rose-300 scale-95 text-white"
            idleClass="de-glass border-rose-400/40 text-rose-300"
          >
            <ArrowDown className="w-7 h-7" />
            ТОРМОЗ
          </HoldButton>

          {/* Gas / Accelerate Pedal */}
          <HoldButton
            testId="touch-gas"
            active={gasActive}
            onActiveChange={setGasActive}
            baseClass="w-24 h-32 rounded-3xl border-2 flex flex-col items-center justify-center gap-1 font-racing font-bold text-sm"
            activeClass="bg-emerald-500/60 border-emerald-300 scale-95 shadow-[0_0_28px_rgba(34,197,94,0.6)] text-white"
            idleClass="de-glass border-emerald-400/50 text-emerald-300"
          >
            <ArrowUp className="w-8 h-8" />
            ГАЗ
          </HoldButton>
        </div>
      </div>
    );
  }

  // ON-FOOT TABLET MODE: Virtual 360° Thumbstick + Jump / Sprint / Drive Buttons
  return (
    <div className="fixed inset-0 pointer-events-none z-25 select-none touch-none" data-testid="touch-onfoot-controls">
      {/* BOTTOM-LEFT: Virtual 360° Analog Thumbstick */}
      <VirtualStick
        testId="touch-joystick"
        borderClass="border-white/20"
        onVectorChange={handleStickVector}
      />

      {/* BOTTOM-RIGHT: Jump, Sprint & Drive Action Buttons */}
      <div className="ride-actions">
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
            e.currentTarget.setPointerCapture(e.pointerId);
            if (engineRef.current) engineRef.current.input.state.touchJump = true;
          }}
          onPointerUp={() => {
            if (engineRef.current) engineRef.current.input.state.touchJump = false;
          }}
          onPointerCancel={() => {
            if (engineRef.current) engineRef.current.input.state.touchJump = false;
          }}
          onLostPointerCapture={() => {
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
