import React, { useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Fuel,
  Gauge,
  Lightbulb,
  Link2,
  Pause,
  Settings,
  ShoppingBag,
  Volume2,
  VolumeX,
  ArrowLeft,
  ArrowRight,
  Megaphone,
} from 'lucide-react';
import { FIELD_ZONES } from '../game/terrain';
import type { HudSnapshot } from '../game/types';

interface HudProps {
  hud: HudSnapshot;
  onTouchSteer: (val: number) => void;
  onTouchThrottle: (val: number) => void;
  onTouchBrake: (val: number) => void;
  onToggleLower: () => void;
  onToggleHitch: () => void;
  onToggleCruise: () => void;
  onRefuel: () => void;
  onShiftGear: (delta: 1 | -1) => void;
  onCycleCamera: () => void;
  onToggleLights: () => void;
  onHorn: () => void;
  onToggleMute: () => void;
  onOpenShop: () => void;
  onOpenSettings: () => void;
  onPause: () => void;
}

const GEAR_LABEL: Record<number, string> = {
  [-1]: 'R',
  0: 'N',
  1: '1',
  2: '2',
  3: '3',
  4: '4',
};

function mapWorldToRadar(wx: number, wz: number): { x: number; y: number } {
  const x = ((wx + 36) / 78) * 88 + 6;
  const y = ((wz + 42) / 76) * 88 + 6;
  return {
    x: Math.max(4, Math.min(96, x)),
    y: Math.max(4, Math.min(96, y)),
  };
}

/** Realistic rotatable 4-spoke truck/tractor steering wheel matching reference photo */
const SteeringWheelControl: React.FC<{
  onSteer: (val: number) => void;
  onHorn: () => void;
}> = ({ onSteer, onHorn }) => {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const startAngleRef = useRef(0);
  const [angleDeg, setAngleDeg] = useState(0);

  const getPointerAngle = (clientX: number, clientY: number): number => {
    const el = wheelRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dist = Math.hypot(
      e.clientX - (rect.left + rect.width / 2),
      e.clientY - (rect.top + rect.height / 2),
    );
    // Center horn pad tap
    if (dist < rect.width * 0.2) {
      onHorn();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    startAngleRef.current = getPointerAngle(e.clientX, e.clientY) - angleDeg;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    let delta = getPointerAngle(e.clientX, e.clientY) - startAngleRef.current;
    while (delta > 180) delta -= 360;
    while (delta < -180) delta += 360;
    const clamped = Math.max(-110, Math.min(110, delta));
    setAngleDeg(clamped);
    onSteer(clamped / 110);
  };

  const handlePointerEnd = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setAngleDeg(0);
    onSteer(0);
  };

  return (
    <div
      ref={wheelRef}
      role="slider"
      aria-label="Steering wheel"
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={Math.round((angleDeg / 110) * 100)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      className="relative w-32 h-32 sm:w-40 sm:h-40 touch-none select-none cursor-grab active:cursor-grabbing"
    >
      <svg
        viewBox="0 0 180 180"
        className="w-full h-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
        style={{
          transform: `rotate(${angleDeg}deg)`,
          transition: draggingRef.current ? 'none' : 'transform 160ms ease-out',
        }}
      >
        {/* Outer translucent rubber grip rim */}
        <circle
          cx="90"
          cy="90"
          r="72"
          fill="none"
          stroke="rgba(34,36,40,0.72)"
          strokeWidth="19"
        />
        <circle
          cx="90"
          cy="90"
          r="72"
          fill="none"
          stroke="rgba(165,172,182,0.42)"
          strokeWidth="2.5"
        />
        <circle
          cx="90"
          cy="90"
          r="62"
          fill="none"
          stroke="rgba(15,16,18,0.65)"
          strokeWidth="2"
        />

        {/* 4 sculpted spokes matching reference wheel */}
        <path
          d="M24,78 L68,80 L68,100 L24,104 Z"
          fill="rgba(42,45,50,0.78)"
          stroke="rgba(180,185,192,0.3)"
          strokeWidth="1.5"
        />
        <path
          d="M156,78 L112,80 L112,100 L156,104 Z"
          fill="rgba(42,45,50,0.78)"
          stroke="rgba(180,185,192,0.3)"
          strokeWidth="1.5"
        />
        <path
          d="M52,148 L76,104 L88,110 L70,156 Z"
          fill="rgba(42,45,50,0.78)"
          stroke="rgba(180,185,192,0.3)"
          strokeWidth="1.5"
        />
        <path
          d="M128,148 L104,104 L92,110 L110,156 Z"
          fill="rgba(42,45,50,0.78)"
          stroke="rgba(180,185,192,0.3)"
          strokeWidth="1.5"
        />

        {/* Center horn pad with subtle trumpet icon */}
        <circle
          cx="90"
          cy="90"
          r="26"
          fill="rgba(38,40,45,0.82)"
          stroke="rgba(210,214,220,0.4)"
          strokeWidth="2"
        />
        <path
          d="M78,92 L88,88 L98,84 L98,96 L88,92 L78,92 Z M101,85 L104,85 M101,95 L104,95"
          fill="rgba(235,238,242,0.72)"
          stroke="rgba(235,238,242,0.75)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Subtle top-dead-center marker stripe */}
        <rect x="86.5" y="10" width="7" height="16" rx="2" fill="rgba(234,88,12,0.9)" />
      </svg>
    </div>
  );
};

export const Hud: React.FC<HudProps> = ({
  hud,
  onTouchSteer,
  onTouchThrottle,
  onTouchBrake,
  onToggleLower,
  onToggleHitch,
  onToggleCruise,
  onRefuel,
  onShiftGear,
  onCycleCamera,
  onToggleLights,
  onHorn,
  onToggleMute,
  onOpenShop,
  onOpenSettings,
  onPause,
}) => {
  const [brakeDown, setBrakeDown] = useState(false);
  const [gasDown, setGasDown] = useState(false);

  const fuelLow = hud.fuel < 20;
  const seedLow = hud.seedLevel < 20;
  const showRefuelCta = hud.canRefuel || hud.fuel < 35 || hud.seedLevel < 35;
  const trPos = mapWorldToRadar(hud.tractorX, hud.tractorZ);
  const drPos = mapWorldToRadar(hud.drillX, hud.drillZ);
  const fuelPos = mapWorldToRadar(30.5, 9.0);
  const headingDeg = (hud.tractorHeading * 180) / Math.PI;
  const useWheel = hud.settings.controlStyle !== 'buttons';

  return (
    <div
      className="fixed inset-0 pointer-events-none flex flex-col justify-between p-2 sm:p-3.5 select-none overflow-hidden"
      style={{ zIndex: 10 }}
    >
      {/* TOP BAR: Active Vehicle Badge / Progress + SHOP & Utility Toolbar */}
      <div className="flex items-start justify-between gap-1.5 w-full min-w-0">
        {/* Top-Left: Active Vehicle Name, Field Progress & Balance */}
        <div
          className="pointer-events-auto rounded-lg px-2 py-1.5 sm:px-3 sm:py-2 border border-amber-200/30 shadow-lg flex items-center gap-2 sm:gap-3 shrink-0"
          style={{ backgroundColor: 'rgba(28, 19, 13, 0.84)' }}
        >
          <div className="flex flex-col leading-tight min-w-0">
            <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-orange-400 truncate max-w-[115px] sm:max-w-[180px]">
              {hud.activeVehicleName}
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="hud-num text-[10px] sm:text-xs font-black text-emerald-400">
                {hud.fieldProgress}% Tilled
              </span>
              <span className="hidden sm:inline hud-num text-[10px] font-bold text-amber-300">
                Rs {hud.cashPkr.toLocaleString('en-PK')}
              </span>
            </div>
          </div>
        </div>

        {/* Top-Right: Bold SHOP Button + Utility Icons + Mini-Map */}
        <div className="flex flex-col items-end gap-2 shrink-0">
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Open vehicles shop"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenShop();
              }}
              className="touch-btn h-7 sm:h-10 px-2 sm:px-3.5 rounded-md sm:rounded-lg border-2 border-amber-300/85 flex items-center gap-1 text-amber-50 font-black text-[10px] sm:text-xs uppercase tracking-wider shadow-lg cursor-pointer"
              style={{ backgroundColor: '#c84216' }}
            >
              <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Shop</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Switch camera view"
              title="Camera [C]"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              className="touch-btn w-7 h-7 sm:w-10 sm:h-10 rounded-md sm:rounded-lg border border-amber-200/30 flex items-center justify-center text-amber-50 hover:border-orange-400"
              style={{ backgroundColor: 'rgba(28, 19, 13, 0.84)' }}
            >
              <Camera className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              title="Audio [M]"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="touch-btn w-7 h-7 sm:w-10 sm:h-10 rounded-md sm:rounded-lg border border-amber-200/30 flex items-center justify-center text-amber-100 hover:border-orange-400"
              style={{ backgroundColor: 'rgba(28, 19, 13, 0.84)' }}
            >
              {hud.muted ? (
                <VolumeX className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-red-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Open settings"
              title="Settings"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="touch-btn w-7 h-7 sm:w-10 sm:h-10 rounded-md sm:rounded-lg border border-amber-200/30 flex items-center justify-center text-amber-100 hover:border-orange-400"
              style={{ backgroundColor: 'rgba(28, 19, 13, 0.84)' }}
            >
              <Settings className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              title="Pause [Esc]"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="touch-btn w-7 h-7 sm:w-10 sm:h-10 rounded-md sm:rounded-lg border border-amber-200/30 flex items-center justify-center text-amber-50 hover:border-orange-400"
              style={{ backgroundColor: 'rgba(28, 19, 13, 0.84)' }}
            >
              <Pause className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </button>
          </div>

          {/* Field Mini-Map Radar (Desktop / Tablet, toggled in Settings) */}
          {hud.settings.showMinimap && (
            <div
              className="hidden sm:block pointer-events-none rounded-lg p-1.5 border border-amber-200/30 shadow-lg"
              style={{ backgroundColor: 'rgba(28, 19, 13, 0.82)' }}
            >
              <svg viewBox="0 0 100 100" className="w-26 h-22 block">
                <rect x="0" y="0" width="100" height="100" rx="4" fill="#3a2c1f" />
                {FIELD_ZONES.map((z) => {
                  const p1 = mapWorldToRadar(z.minX, z.minZ);
                  const p2 = mapWorldToRadar(z.maxX, z.maxZ);
                  const active = hud.fieldId === z.id;
                  return (
                    <rect
                      key={z.id}
                      x={p1.x}
                      y={p1.y}
                      width={Math.max(4, p2.x - p1.x)}
                      height={Math.max(4, p2.y - p1.y)}
                      rx="2"
                      fill={active ? '#6d4b2d' : '#573c25'}
                      stroke={active ? '#f59e0b' : '#9c7853'}
                      strokeWidth={active ? '1.6' : '1'}
                    />
                  );
                })}
                <circle cx={fuelPos.x} cy={fuelPos.y} r="3.4" fill="#f59e0b" stroke="#1e130c" strokeWidth="1" />
                <text x={fuelPos.x} y={fuelPos.y - 5} textAnchor="middle" fill="#fde68a" fontSize="7" fontWeight="800">
                  FUEL
                </text>
                <circle cx={drPos.x} cy={drPos.y} r="2.2" fill="#ef4444" stroke="#ffffff" strokeWidth="0.6" />
                <g transform={`translate(${trPos.x}, ${trPos.y}) rotate(${180 - headingDeg})`}>
                  <polygon points="0,-5 3.6,3.8 0,1.6 -3.6,3.8" fill="#fb923c" stroke="#1e0d04" strokeWidth="0.9" />
                </g>
              </svg>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM CONTROLS — Realistic Steering Wheel + Low Dome Gauges + Perforated Metal Pedals */}
      <div className="flex flex-col gap-1.5 w-full">
        {showRefuelCta && (
          <div className="flex items-center justify-center">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Refuel and refill seeds"
              onClick={(e) => {
                e.currentTarget.blur();
                onRefuel();
              }}
              className="pointer-events-auto touch-btn px-3.5 py-1.5 rounded-md border-2 border-amber-300 text-amber-50 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg cursor-pointer"
              style={{ backgroundColor: 'rgba(180, 83, 9, 0.94)' }}
            >
              <Fuel className="w-3.5 h-3.5" />
              <span>{hud.canRefuel ? 'Refuel & Refill Seeds' : 'Low Supply · Refill'}</span>
            </button>
          </div>
        )}

        <div className="flex items-end justify-between gap-2 w-full">
          {/* BOTTOM-LEFT: Rotatable Steering Wheel + Radial Quick Buttons (or Arrow Buttons) */}
          <div className="pointer-events-auto relative flex items-end shrink-0">
            {useWheel ? (
              <div className="relative flex items-center">
                <SteeringWheelControl onSteer={onTouchSteer} onHorn={onHorn} />

                {/* Headlights radial button (lower-left matching reference photo!) */}
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Toggle tractor headlights"
                  title="Lights [L]"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleLights();
                  }}
                  className={`absolute bottom-0 left-0 touch-btn w-8 h-8 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center shadow-md ${
                    hud.headlightsOn
                      ? 'border-amber-300 text-amber-200'
                      : 'border-white/35 text-stone-300'
                  }`}
                  style={{ backgroundColor: 'rgba(30, 32, 36, 0.72)' }}
                >
                  <Lightbulb className="w-4 h-4" />
                </button>

                {/* Cruise Control radial button (upper-left) */}
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={hud.cruiseControl ? 'Disable cruise control' : 'Enable cruise control'}
                  title="Cruise [K]"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleCruise();
                  }}
                  className={`absolute top-0 left-0 touch-btn w-8 h-8 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center shadow-md ${
                    hud.cruiseControl
                      ? 'border-sky-400 text-sky-200'
                      : 'border-white/35 text-stone-300'
                  }`}
                  style={{
                    backgroundColor: hud.cruiseControl
                      ? 'rgba(3, 105, 161, 0.85)'
                      : 'rgba(30, 32, 36, 0.72)',
                  }}
                >
                  <Gauge className="w-4 h-4" />
                </button>

                {/* Lower / Raise Drill or Harvester Reel button (upper-right) */}
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={hud.implementLowered ? 'Raise seed drill' : 'Lower seed drill'}
                  title="Lower / Raise [E]"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleLower();
                  }}
                  className={`absolute top-0 right-0 touch-btn w-8 h-8 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center shadow-md ${
                    hud.implementLowered
                      ? 'border-emerald-400 text-emerald-100'
                      : 'border-orange-300/70 text-amber-100'
                  }`}
                  style={{
                    backgroundColor: hud.implementLowered
                      ? 'rgba(22, 101, 52, 0.9)'
                      : 'rgba(30, 32, 36, 0.72)',
                  }}
                >
                  {hud.implementLowered ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 pb-1">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Steer left"
                  onPointerDown={() => onTouchSteer(-1)}
                  onPointerUp={() => onTouchSteer(0)}
                  onPointerLeave={() => onTouchSteer(0)}
                  onPointerCancel={() => onTouchSteer(0)}
                  className="touch-btn w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-amber-200/40 flex items-center justify-center text-amber-50 shadow-lg"
                  style={{ backgroundColor: 'rgba(34, 22, 14, 0.8)' }}
                >
                  <ArrowLeft className="w-7 h-7" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Steer right"
                  onPointerDown={() => onTouchSteer(1)}
                  onPointerUp={() => onTouchSteer(0)}
                  onPointerLeave={() => onTouchSteer(0)}
                  onPointerCancel={() => onTouchSteer(0)}
                  className="touch-btn w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-amber-200/40 flex items-center justify-center text-amber-50 shadow-lg"
                  style={{ backgroundColor: 'rgba(34, 22, 14, 0.8)' }}
                >
                  <ArrowRight className="w-7 h-7" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Honk tractor horn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onHorn();
                  }}
                  className="touch-btn w-10 h-10 rounded-full border border-amber-200/35 flex items-center justify-center text-amber-100"
                  style={{ backgroundColor: 'rgba(34, 22, 14, 0.8)' }}
                >
                  <Megaphone className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* BOTTOM-CENTER: Sleek Low-Profile Dashboard Dome Pods (matching photo!) */}
          <div className="pointer-events-auto flex items-end gap-2 sm:gap-5 pb-0.5">
            {/* Fuel Micro Bar */}
            <div className="hidden md:flex items-center gap-1.5 mb-2">
              <span className={`text-[9px] font-black ${fuelLow ? 'text-red-400' : 'text-amber-300'}`}>F</span>
              <div className="w-16 h-1.5 rounded-sm bg-black/70 overflow-hidden border border-white/20">
                <div
                  className="h-full"
                  style={{
                    width: `${hud.fuel}%`,
                    backgroundColor: fuelLow ? '#ef4444' : '#f59e0b',
                  }}
                />
              </div>
            </div>

            {/* Gear Selector Dome */}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Shift gear"
              onClick={(e) => {
                e.currentTarget.blur();
                onShiftGear(hud.gear >= 4 ? -1 : 1);
              }}
              className="touch-btn px-3 sm:px-5 pt-2 pb-1 rounded-t-2xl border-t-2 border-x-2 border-amber-200/35 flex flex-col items-center leading-none shadow-lg cursor-pointer"
              style={{ backgroundColor: 'rgba(32, 24, 20, 0.9)' }}
            >
              <span className="hud-num text-base sm:text-xl font-black text-amber-50">
                {GEAR_LABEL[hud.gear] ?? hud.gear}
              </span>
              <span className="text-[7px] sm:text-[8px] font-bold uppercase tracking-widest text-amber-300/80 mt-0.5">
                GEAR
              </span>
            </button>

            {/* Speed Dome */}
            <div
              className="px-3 sm:px-5 pt-2 pb-1 rounded-t-2xl border-t-2 border-x-2 border-amber-200/35 flex flex-col items-center leading-none shadow-lg"
              style={{ backgroundColor: 'rgba(32, 24, 20, 0.9)' }}
            >
              <span className="hud-num text-base sm:text-xl font-black text-orange-400">
                {hud.speedKmh}
              </span>
              <span className="text-[7px] sm:text-[8px] font-bold uppercase tracking-widest text-amber-200/75 mt-0.5">
                KM/H
              </span>
            </div>

            {/* Seed Micro Bar */}
            <div className="hidden md:flex items-center gap-1.5 mb-2">
              <div className="w-16 h-1.5 rounded-sm bg-black/70 overflow-hidden border border-white/20">
                <div
                  className="h-full"
                  style={{
                    width: `${hud.seedLevel}%`,
                    backgroundColor: seedLow ? '#ef4444' : '#34d399',
                  }}
                />
              </div>
              <span className={`text-[9px] font-black ${seedLow ? 'text-red-400' : 'text-emerald-300'}`}>S</span>
            </div>
          </div>

          {/* BOTTOM-RIGHT: Authentic Perforated Metal Brake & Gas Pedals (matching photo!) */}
          <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0 pb-0.5">
            {/* Compact Hitch/Attach toggle tucked neatly above pedals */}
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.implementAttached ? 'Detach seed drill' : 'Attach seed drill'}
              title="Hitch [Q]"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleHitch();
              }}
              className={`touch-btn px-2 h-7 rounded-full border flex items-center gap-1 text-[9px] sm:text-[10px] font-black uppercase tracking-wider shadow-md ${
                hud.implementAttached
                  ? 'border-amber-200/45 text-amber-100'
                  : hud.canAttach
                    ? 'border-sky-400 text-sky-200'
                    : 'border-white/25 text-stone-300'
              }`}
              style={{ backgroundColor: 'rgba(30, 32, 36, 0.78)' }}
            >
              <Link2 className="w-3 h-3" />
              <span>{hud.implementAttached ? 'Hitch' : 'Attach'}</span>
            </button>

            <div className="flex items-end gap-2 sm:gap-2.5">
              {/* Wide Grid-Treaded Brake / Reverse Metal Pedal */}
              <button
                type="button"
                tabIndex={-1}
                aria-label="Brake or reverse"
                onPointerDown={() => {
                  setBrakeDown(true);
                  onTouchBrake(1);
                }}
                onPointerUp={() => {
                  setBrakeDown(false);
                  onTouchBrake(0);
                }}
                onPointerLeave={() => {
                  setBrakeDown(false);
                  onTouchBrake(0);
                }}
                onPointerCancel={() => {
                  setBrakeDown(false);
                  onTouchBrake(0);
                }}
                className="touch-btn relative w-14 h-16 sm:w-18 sm:h-20 rounded-md border-2 border-stone-300/60 shadow-[0_5px_10px_rgba(0,0,0,0.5)] overflow-hidden transition-transform"
                style={{
                  transform: brakeDown ? 'scale(0.94) translateY(3px)' : 'perspective(180px) rotateX(14deg)',
                  backgroundColor: 'rgba(130, 128, 120, 0.68)',
                  backgroundImage:
                    'linear-gradient(rgba(30,30,30,0.45) 2px, transparent 2px), linear-gradient(90deg, rgba(30,30,30,0.45) 2px, transparent 2px)',
                  backgroundSize: '9px 9px',
                }}
              >
                <span className="absolute bottom-1 left-0 right-0 text-center text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  BRK/REV
                </span>
              </button>

              {/* Tall Perforated Angled Accelerator / Gas Metal Pedal */}
              <button
                type="button"
                tabIndex={-1}
                aria-label="Accelerator gas pedal"
                onPointerDown={() => {
                  setGasDown(true);
                  onTouchThrottle(1);
                }}
                onPointerUp={() => {
                  setGasDown(false);
                  onTouchThrottle(0);
                }}
                onPointerLeave={() => {
                  setGasDown(false);
                  onTouchThrottle(0);
                }}
                onPointerCancel={() => {
                  setGasDown(false);
                  onTouchThrottle(0);
                }}
                className="touch-btn relative w-12 h-24 sm:w-15 sm:h-30 rounded-md border-2 border-stone-200/70 shadow-[0_6px_12px_rgba(0,0,0,0.55)] overflow-hidden transition-transform"
                style={{
                  transform: gasDown ? 'scale(0.94) translateY(3px)' : 'perspective(180px) rotateX(14deg) rotateZ(-4deg)',
                  backgroundColor: 'rgba(155, 152, 140, 0.72)',
                  backgroundImage:
                    'radial-gradient(circle, rgba(28,28,28,0.68) 2.2px, transparent 2.5px)',
                  backgroundSize: '11px 13px',
                }}
              >
                <span className="absolute bottom-1.5 left-0 right-0 text-center text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  GAS
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
