import React from 'react';
import {
  Fuel,
  Lightbulb,
  Map as MapIcon,
  RotateCcw,
  Settings,
  ShoppingBag,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ControlStyle,
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  TimeOfDay,
} from '../game/types';

interface TitleOverlayProps {
  onStart: () => void;
  onOpenShop?: () => void;
  onOpenSettings?: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  onStart,
  onOpenShop,
  onOpenSettings,
}) => {
  return (
    <div
      className="fixed inset-0 pointer-events-none flex flex-col justify-between p-5 sm:p-10"
      style={{ zIndex: 20 }}
    >
      {/* Top Row: SVG Title Lockup + Settings Gear Button */}
      <div className="flex items-start justify-between gap-4 w-full">
        <div className="flex flex-col items-start max-w-xl">
          <svg
            viewBox="0 0 460 118"
            className="w-[260px] sm:w-[410px] h-auto drop-shadow-[0_4px_10px_rgba(25,12,5,0.65)]"
            aria-label="Pakistan Tractor Simulator 3D"
          >
            {/* Decorative brass/terracotta Al-Ghazi emblem crest */}
            <rect x="2" y="14" width="6" height="86" rx="2" fill="#e05626" />
            <polygon points="18,16 32,8 46,16 46,32 32,40 18,32" fill="#176938" stroke="#f0c24b" strokeWidth="2.5" />
            <text
              x="32"
              y="29"
              textAnchor="middle"
              fill="#f7e39c"
              fontSize="14"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              NH
            </text>

            <text
              x="58"
              y="38"
              fill="#fff3dc"
              stroke="#2a1509"
              strokeWidth="5"
              paintOrder="stroke fill"
              fontSize="24"
              fontWeight="900"
              letterSpacing="3"
              fontFamily="sans-serif"
            >
              PAKISTAN
            </text>

            <text
              x="18"
              y="84"
              fill="#e65c29"
              stroke="#1e0d04"
              strokeWidth="7"
              paintOrder="stroke fill"
              fontSize="50"
              fontWeight="900"
              letterSpacing="1.5"
              fontFamily="sans-serif"
            >
              TRACTOR SIM
            </text>

            <rect x="18" y="96" width="218" height="4" fill="#f0c24b" />
            <text
              x="248"
              y="102"
              fill="#f8ecd4"
              stroke="#1e0d04"
              strokeWidth="3.5"
              paintOrder="stroke fill"
              fontSize="13"
              fontWeight="800"
              letterSpacing="2.5"
              fontFamily="sans-serif"
            >
              NH 850 • 85HP 3D
            </text>
          </svg>

          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="pointer-events-auto touch-btn mt-5 px-8 py-3.5 rounded-md font-black text-lg tracking-wider uppercase text-amber-50 border-2 border-amber-300 shadow-[0_6px_0_rgba(45,16,4,0.9)] cursor-pointer transition-transform hover:scale-[1.03]"
            style={{ backgroundColor: '#c84216' }}
          >
            Start Farming
          </button>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {onOpenShop && (
            <button
              type="button"
              aria-label="Open vehicles shop"
              onClick={onOpenShop}
              className="touch-btn h-11 px-4 rounded-lg border-2 border-amber-300/80 flex items-center gap-2 text-amber-50 font-black text-sm uppercase tracking-wider shadow-lg cursor-pointer"
              style={{ backgroundColor: '#c84216' }}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Shop</span>
            </button>
          )}
          {onOpenSettings && (
            <button
              type="button"
              aria-label="Open settings"
              title="Settings"
              onClick={onOpenSettings}
              className="touch-btn w-11 h-11 rounded-lg border-2 border-amber-300/60 flex items-center justify-center text-amber-100 shadow-lg cursor-pointer hover:border-orange-400 shrink-0"
              style={{ backgroundColor: 'rgba(34, 22, 14, 0.86)' }}
            >
              <Settings className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Single Flat Borderless Control Hint Line */}
      <div className="w-full text-center text-[11px] sm:text-xs font-bold tracking-wider uppercase text-amber-50/95 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
        WASD / Touch Drive · E Lower Drill · K Cruise · Q Hitch · C Camera · L Lights · B Horn · Esc Pause
      </div>
    </div>
  );
};

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRestart,
  onTitle,
}) => {
  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4"
      style={{ zIndex: 30, backgroundColor: 'rgba(18, 12, 8, 0.72)' }}
    >
      <div
        className="w-full max-w-sm rounded-lg p-6 border-2 border-amber-300/45 shadow-2xl text-amber-50"
        style={{ backgroundColor: '#271a11' }}
      >
        <h2 className="text-2xl font-black tracking-wide uppercase text-orange-400 text-center">
          Paused
        </h2>

        <div className="grid grid-cols-2 gap-3 my-5">
          <div
            className="rounded p-3 text-center border border-amber-200/20"
            style={{ backgroundColor: '#1b110b' }}
          >
            <div className="text-[10px] font-bold uppercase text-amber-200/70">
              Total Tilled
            </div>
            <div className="hud-num text-2xl font-black text-emerald-400">
              {hud.totalProgress}%
            </div>
          </div>
          <div
            className="rounded p-3 text-center border border-amber-200/20"
            style={{ backgroundColor: '#1b110b' }}
          >
            <div className="text-[10px] font-bold uppercase text-amber-200/70">
              Earned
            </div>
            <div className="hud-num text-2xl font-black text-amber-300">
              Rs {hud.earnedPkr}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="touch-btn w-full py-3 rounded font-black uppercase tracking-wider text-amber-50 border border-amber-300/60 cursor-pointer"
            style={{ backgroundColor: '#1c7c42' }}
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="touch-btn w-full py-2.5 rounded font-bold uppercase tracking-wider text-amber-100 border border-amber-200/30 cursor-pointer"
            style={{ backgroundColor: '#6b361a' }}
          >
            Restart Field
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="touch-btn w-full py-2.5 rounded font-bold uppercase tracking-wider text-amber-200/85 border border-amber-200/20 cursor-pointer"
            style={{ backgroundColor: '#1e140e' }}
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};

interface VictoryModalProps {
  hud: HudSnapshot;
  onRestart: () => void;
  onContinue: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  hud,
  onRestart,
  onContinue,
}) => {
  const mins = Math.floor(hud.elapsedSec / 60);
  const secs = hud.elapsedSec % 60;
  const timeText = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4"
      style={{ zIndex: 30, backgroundColor: 'rgba(18, 12, 8, 0.78)' }}
    >
      <div
        className="w-full max-w-sm rounded-lg p-6 border-2 border-emerald-400/70 shadow-2xl text-amber-50"
        style={{ backgroundColor: '#241810' }}
      >
        <h2 className="text-2xl font-black tracking-wide uppercase text-emerald-400 text-center">
          Harvest Complete!
        </h2>

        <div className="grid grid-cols-3 gap-2 my-5">
          <div
            className="rounded p-2.5 text-center border border-amber-200/20"
            style={{ backgroundColor: '#1a110b' }}
          >
            <div className="text-[9px] font-bold uppercase text-amber-200/70">
              Time
            </div>
            <div className="hud-num text-xl font-black text-amber-50">
              {timeText}
            </div>
          </div>
          <div
            className="rounded p-2.5 text-center border border-amber-200/20"
            style={{ backgroundColor: '#1a110b' }}
          >
            <div className="text-[9px] font-bold uppercase text-amber-200/70">
              Earned
            </div>
            <div className="hud-num text-xl font-black text-amber-300">
              {hud.earnedPkr}
            </div>
          </div>
          <div
            className="rounded p-2.5 text-center border border-amber-200/20"
            style={{ backgroundColor: '#1a110b' }}
          >
            <div className="text-[9px] font-bold uppercase text-amber-200/70">
              Tilled
            </div>
            <div className="hud-num text-xl font-black text-emerald-400">
              {hud.totalProgress}%
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="touch-btn w-full py-3 rounded font-black uppercase tracking-wider text-amber-50 border border-amber-300/60 cursor-pointer"
            style={{ backgroundColor: '#c84216' }}
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onContinue}
            className="touch-btn w-full py-2.5 rounded font-bold uppercase tracking-wider text-amber-100 border border-amber-200/30 cursor-pointer"
            style={{ backgroundColor: '#1c6d3a' }}
          >
            Free Drive
          </button>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  hud: HudSnapshot;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onToggleMute: () => void;
  onToggleLights: () => void;
  onRefuel: () => void;
  onResetTractor: () => void;
  onRestart: () => void;
  onClose: () => void;
}

const QUALITY_OPTIONS: { id: GraphicsQuality; label: string }[] = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
  { id: 'ultra', label: 'Ultra' },
];

const TIME_OPTIONS: { id: TimeOfDay; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'noon', label: 'Noon' },
  { id: 'golden', label: 'Golden' },
  { id: 'sunset', label: 'Sunset' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  hud,
  onUpdateSettings,
  onToggleMute,
  onToggleLights,
  onRefuel,
  onResetTractor,
  onRestart,
  onClose,
}) => {
  const { settings } = hud;

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      style={{ zIndex: 40, backgroundColor: 'rgba(18, 12, 8, 0.78)' }}
    >
      <div
        className="w-full max-w-md rounded-lg p-5 border-2 border-amber-300/50 shadow-2xl text-amber-50 my-auto"
        style={{ backgroundColor: '#271a11' }}
      >
        <div className="flex items-center justify-between pb-3 border-b border-amber-200/20">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-orange-400" />
            <h2 className="text-xl font-black tracking-wide uppercase text-orange-400">
              Settings
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="touch-btn w-8 h-8 rounded flex items-center justify-center border border-amber-200/30 text-amber-100 hover:border-orange-400 cursor-pointer"
            style={{ backgroundColor: '#1b110b' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-4 py-4">
          {/* Graphics Quality */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200/80 mb-1.5">
              Graphics Quality
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {QUALITY_OPTIONS.map((opt) => {
                const active = settings.graphics === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ graphics: opt.id })}
                    className={`touch-btn py-2 rounded font-bold text-xs uppercase tracking-wider border cursor-pointer ${
                      active
                        ? 'border-amber-300 text-amber-50'
                        : 'border-amber-200/20 text-amber-200/70 hover:border-amber-300/50'
                    }`}
                    style={{
                      backgroundColor: active ? '#c84216' : '#1b110b',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Time of Day */}
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-200/80 mb-1.5">
              <Sun className="w-3.5 h-3.5 text-amber-300" />
              <span>Time of Day</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {TIME_OPTIONS.map((opt) => {
                const active = settings.timeOfDay === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ timeOfDay: opt.id })}
                    className={`touch-btn py-2 rounded font-bold text-xs uppercase tracking-wider border cursor-pointer ${
                      active
                        ? 'border-emerald-400 text-emerald-50'
                        : 'border-amber-200/20 text-amber-200/70 hover:border-emerald-400/50'
                    }`}
                    style={{
                      backgroundColor: active ? '#1c6d3a' : '#1b110b',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Audio Volume & Mute */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-200/80 mb-1.5">
              <span>Master Audio</span>
              <span className="hud-num text-amber-300">
                {hud.muted ? 'MUTED' : `${Math.round(settings.volume * 100)}%`}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                onClick={onToggleMute}
                className="touch-btn w-9 h-9 rounded border border-amber-200/30 flex items-center justify-center cursor-pointer shrink-0"
                style={{ backgroundColor: '#1b110b' }}
              >
                {hud.muted ? (
                  <VolumeX className="w-4 h-4 text-red-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-amber-200" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.volume}
                onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
                className="w-full accent-orange-500 cursor-pointer"
                aria-label="Master volume"
              />
            </div>
          </div>

          {/* Steering Sensitivity */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-200/80 mb-1.5">
              <span>Steering Sensitivity</span>
              <span className="hud-num text-amber-300">
                {settings.steerSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.6}
              step={0.1}
              value={settings.steerSensitivity}
              onChange={(e) =>
                onUpdateSettings({ steerSensitivity: Number(e.target.value) })
              }
              className="w-full accent-orange-500 cursor-pointer"
              aria-label="Steering sensitivity"
            />
          </div>

          {/* Steering Style: Steering Wheel vs Buttons */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200/80 mb-1.5">
              Driving Controls
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'wheel', label: 'Steering Wheel' },
                  { id: 'buttons', label: 'Arrow Buttons' },
                ] as { id: ControlStyle; label: string }[]
              ).map((opt) => {
                const active = (settings.controlStyle ?? 'wheel') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ controlStyle: opt.id })}
                    className={`touch-btn py-2 rounded font-bold text-xs uppercase tracking-wider border cursor-pointer ${
                      active
                        ? 'border-sky-400 text-sky-50'
                        : 'border-amber-200/20 text-amber-200/70'
                    }`}
                    style={{
                      backgroundColor: active ? '#0369a1' : '#1b110b',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggles: Mini-Map & Headlights */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({ showMinimap: !settings.showMinimap })}
              className={`touch-btn py-2 px-3 rounded border font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer ${
                settings.showMinimap
                  ? 'border-emerald-400 text-emerald-100'
                  : 'border-amber-200/20 text-stone-400'
              }`}
              style={{
                backgroundColor: settings.showMinimap ? '#1c4d2e' : '#1b110b',
              }}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>Mini-Map {settings.showMinimap ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleLights}
              className={`touch-btn py-2 px-3 rounded border font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer ${
                hud.headlightsOn
                  ? 'border-amber-400 text-amber-100'
                  : 'border-amber-200/20 text-stone-400'
              }`}
              style={{
                backgroundColor: hud.headlightsOn ? '#5c3c12' : '#1b110b',
              }}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Lights {hud.headlightsOn ? 'On' : 'Off'}</span>
            </button>
          </div>

          {/* Farm Quick Actions */}
          <div className="pt-2 border-t border-amber-200/20 flex flex-col gap-2">
            <button
              type="button"
              onClick={onRefuel}
              className="touch-btn w-full py-2.5 rounded font-bold text-xs uppercase tracking-wider text-amber-50 border border-amber-300/60 flex items-center justify-center gap-2 cursor-pointer"
              style={{ backgroundColor: '#92400e' }}
            >
              <Fuel className="w-4 h-4" />
              <span>Refuel & Refill Seeds ({hud.fuel}% / {hud.seedLevel}%)</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onResetTractor}
                className="touch-btn py-2 rounded font-bold text-xs uppercase tracking-wider text-amber-100 border border-amber-200/30 flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: '#3b2416' }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Tractor</span>
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="touch-btn py-2 rounded font-bold text-xs uppercase tracking-wider text-red-100 border border-red-400/40 cursor-pointer"
                style={{ backgroundColor: '#5c1e16' }}
              >
                Restart Field
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="touch-btn w-full py-2.5 rounded font-black uppercase tracking-wider text-amber-50 border border-amber-300/60 cursor-pointer"
          style={{ backgroundColor: '#1c7c42' }}
        >
          Done
        </button>
      </div>
    </div>
  );
};
