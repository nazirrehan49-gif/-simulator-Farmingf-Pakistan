import { useEffect, useRef, useState } from 'react';
import { Hud } from './components/Hud';
import { PauseModal, SettingsModal, TitleOverlay, VictoryModal } from './components/Overlays';
import { ShopModal } from './components/ShopModal';
import { STARTING_CASH_PKR } from './game/catalog';
import { FarmingGameEngine } from './game/engine';
import type { HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  speedKmh: 0,
  rpm: 700,
  gear: 2,
  fieldId: 'field-lower',
  fieldName: 'Lower Terrace · Wheat Plot',
  fieldProgress: 0,
  totalProgress: 0,
  acresTilled: 0,
  earnedPkr: 0,
  cashPkr: STARTING_CASH_PKR,
  fuel: 96,
  seedLevel: 100,
  cruiseControl: false,
  canRefuel: false,
  implementAttached: true,
  implementLowered: false,
  tillingActive: false,
  headlightsOn: true,
  cameraMode: 'chase',
  muted: false,
  slopeDeg: 0,
  canAttach: true,
  elapsedSec: 0,
  bestTimeSec: null,
  tractorX: -2.5,
  tractorZ: 12.2,
  tractorHeading: Math.PI * 0.96,
  drillX: -2.5,
  drillZ: 14.9,
  activeVehicleId: 'nh-850',
  activeVehicleName: 'NH 850 Special',
  activeVehicleCategory: 'tractors',
  activeTrailerId: 'alqasim-drill',
  activeTrailerName: '11-Blade Seed Drill',
  ownedVehicleIds: ['nh-850'],
  ownedTrailerIds: ['alqasim-drill'],
  ownedAnimalIds: [],
  settings: {
    graphics: 'ultra',
    timeOfDay: 'golden',
    volume: 0.85,
    steerSensitivity: 1.0,
    showMinimap: true,
    controlStyle: 'wheel',
  },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FarmingGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new FarmingGameEngine(
      container,
      (snapshot) => {
        setHud(snapshot);
      },
      autostart,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#2b2119]">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={mountRef}
        data-testid="game-canvas-container"
        className="fixed inset-0 w-full h-full"
        style={{ zIndex: 1 }}
      />

      {hud.phase === 'title' && (
        <TitleOverlay
          onStart={() => engineRef.current?.startGame()}
          onOpenShop={() => setShopOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {hud.phase === 'playing' && (
        <Hud
          hud={hud}
          onTouchSteer={(v) => engineRef.current?.setTouchSteer(v)}
          onTouchThrottle={(v) => engineRef.current?.setTouchThrottle(v)}
          onTouchBrake={(v) => engineRef.current?.setTouchBrake(v)}
          onToggleLower={() => engineRef.current?.toggleImplementLower()}
          onToggleHitch={() => engineRef.current?.toggleImplementHitch()}
          onToggleCruise={() => engineRef.current?.toggleCruiseControl()}
          onRefuel={() => engineRef.current?.refuelAndRefill()}
          onShiftGear={(d) => engineRef.current?.shiftGearBy(d)}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onToggleLights={() => engineRef.current?.toggleHeadlights()}
          onHorn={() => engineRef.current?.honkHorn()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onOpenShop={() => setShopOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onPause={() => engineRef.current?.setPhase('paused')}
        />
      )}

      {hud.phase === 'paused' && !settingsOpen && !shopOpen && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.setPhase('playing')}
          onRestart={() => engineRef.current?.restartGame()}
          onTitle={() => engineRef.current?.setPhase('title')}
        />
      )}

      {hud.phase === 'victory' && (
        <VictoryModal
          hud={hud}
          onRestart={() => engineRef.current?.restartGame()}
          onContinue={() => engineRef.current?.setPhase('playing')}
        />
      )}

      {shopOpen && (
        <ShopModal
          hud={hud}
          onBuyOrSelectVehicle={(id) => engineRef.current?.buyOrSelectVehicle(id)}
          onBuyOrSelectTrailer={(id) => engineRef.current?.buyOrSelectTrailer(id)}
          onBuyAnimalPack={(id) => engineRef.current?.buyAnimalPack(id)}
          onClose={() => setShopOpen(false)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          hud={hud}
          onUpdateSettings={(patch) => engineRef.current?.updateSettings(patch)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleLights={() => engineRef.current?.toggleHeadlights()}
          onRefuel={() => engineRef.current?.refuelAndRefill()}
          onResetTractor={() => {
            engineRef.current?.resetTractorPosition();
            setSettingsOpen(false);
          }}
          onRestart={() => {
            engineRef.current?.restartGame();
            setSettingsOpen(false);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
