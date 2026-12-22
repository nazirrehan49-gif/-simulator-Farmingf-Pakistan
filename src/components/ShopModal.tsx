import React, { useState } from 'react';
import { Check, ShoppingBag, X } from 'lucide-react';
import {
  ANIMAL_CATALOG,
  SHOP_CATEGORIES,
  TRAILER_CATALOG,
  VEHICLE_CATALOG,
} from '../game/catalog';
import type { HudSnapshot, ShopCategory } from '../game/types';

interface ShopModalProps {
  hud: HudSnapshot;
  onBuyOrSelectVehicle: (id: string) => void;
  onBuyOrSelectTrailer: (id: string) => void;
  onBuyAnimalPack: (id: string) => void;
  onClose: () => void;
}

function formatPkr(amount: number): string {
  if (amount <= 0) return 'FREE';
  return `Rs ${amount.toLocaleString('en-PK')}`;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  hud,
  onBuyOrSelectVehicle,
  onBuyOrSelectTrailer,
  onBuyAnimalPack,
  onClose,
}) => {
  const [tab, setTab] = useState<ShopCategory>('tractors');

  const ownedVehicles = new Set(hud.ownedVehicleIds);
  const ownedTrailers = new Set(hud.ownedTrailerIds);
  const ownedAnimals = new Set(hud.ownedAnimalIds);

  const vehiclesInTab = VEHICLE_CATALOG.filter((v) => v.category === tab);

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-2.5 sm:p-5 overflow-hidden"
      style={{ zIndex: 45, backgroundColor: 'rgba(14, 9, 6, 0.84)' }}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] rounded-xl border-2 border-amber-300/55 shadow-2xl text-amber-50 flex flex-col overflow-hidden"
        style={{ backgroundColor: '#24170f' }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 px-4 py-3 border-b border-amber-200/20 shrink-0"
          style={{ backgroundColor: '#1b110b' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center border border-amber-300/50"
              style={{ backgroundColor: '#c84216' }}
            >
              <ShoppingBag className="w-5 h-5 text-amber-50" />
            </div>
            <div>
              <h2 className="text-base sm:text-xl font-black uppercase tracking-wider text-orange-400 leading-none">
                Vehicles & Farm Shop
              </h2>
              <div className="text-[10px] sm:text-xs font-bold text-amber-200/75 mt-0.5">
                All Companies · Tractors · Cars · Harvesters · Trucks · Trailers · Animals
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-md border border-emerald-400/50 text-right"
              style={{ backgroundColor: '#13261a' }}
            >
              <div className="text-[8px] font-bold uppercase tracking-wider text-emerald-300/80 leading-none">
                Balance
              </div>
              <div className="hud-num text-xs sm:text-base font-black text-emerald-400 leading-tight">
                {formatPkr(hud.cashPkr)}
              </div>
            </div>
            <button
              type="button"
              aria-label="Close shop"
              onClick={onClose}
              className="touch-btn w-9 h-9 rounded-lg border border-amber-200/35 flex items-center justify-center text-amber-100 hover:border-orange-400 cursor-pointer"
              style={{ backgroundColor: '#2d1c12' }}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 px-3 py-2 border-b border-amber-200/15 overflow-x-auto shrink-0">
          {SHOP_CATEGORIES.map((c) => {
            const active = tab === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setTab(c.id)}
                className={`touch-btn px-3 py-1.5 rounded-md font-bold text-xs uppercase tracking-wider whitespace-nowrap border cursor-pointer ${
                  active
                    ? 'border-amber-300 text-amber-50'
                    : 'border-amber-200/20 text-amber-200/70 hover:border-amber-300/40'
                }`}
                style={{
                  backgroundColor: active ? '#c84216' : '#1b110b',
                }}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        {/* Catalog Grid */}
        <div className="p-3 sm:p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {tab !== 'trailers' &&
            tab !== 'animals' &&
            vehiclesInTab.map((item) => {
              const owned = ownedVehicles.has(item.id);
              const active = hud.activeVehicleId === item.id;
              const affordable = hud.cashPkr >= item.pricePkr;

              return (
                <div
                  key={item.id}
                  className={`rounded-lg p-3 border flex flex-col justify-between gap-2.5 ${
                    active ? 'border-emerald-400' : 'border-amber-200/20'
                  }`}
                  style={{ backgroundColor: '#1b110b' }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                        {item.brand}
                      </span>
                      <div className="flex items-center gap-1">
                        <span
                          className="w-4 h-4 rounded-sm border border-white/40 inline-block"
                          style={{ backgroundColor: `#${item.primaryHex.toString(16).padStart(6, '0')}` }}
                          title="Body paint"
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/40 inline-block"
                          style={{ backgroundColor: `#${item.rimHex.toString(16).padStart(6, '0')}` }}
                          title="Alloy rim"
                        />
                      </div>
                    </div>
                    <h3 className="text-base font-black text-amber-50 leading-tight">
                      {item.name}
                    </h3>
                    <p className="text-[11px] text-amber-200/70 mt-1 leading-snug">
                      {item.tagline}
                    </p>
                    <div className="flex items-center gap-3 mt-2 text-[10px] font-bold text-amber-100/80">
                      <span>{item.hp} HP</span>
                      <span>•</span>
                      <span>{item.topSpeedKmh} KM/H</span>
                      {item.canHarvest && (
                        <>
                          <span>•</span>
                          <span className="text-emerald-400">{item.workWidth}m Reel</span>
                        </>
                      )}
                      {item.canPullTrailer && (
                        <>
                          <span>•</span>
                          <span className="text-orange-300">Hitch</span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!owned && !affordable}
                    onClick={() => {
                      onBuyOrSelectVehicle(item.id);
                      onClose();
                    }}
                    className={`touch-btn w-full py-2 rounded font-black text-xs uppercase tracking-wider border flex items-center justify-center gap-1.5 cursor-pointer ${
                      active
                        ? 'border-emerald-400 text-emerald-50'
                        : owned
                          ? 'border-sky-400/70 text-sky-100'
                          : affordable
                            ? 'border-amber-300 text-amber-50'
                            : 'border-stone-700 text-stone-500 opacity-60'
                    }`}
                    style={{
                      backgroundColor: active
                        ? '#166534'
                        : owned
                          ? '#0369a1'
                          : '#b45309',
                    }}
                  >
                    {active ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Driving Now</span>
                      </>
                    ) : owned ? (
                      <span>Drive</span>
                    ) : (
                      <span>Buy · {formatPkr(item.pricePkr)}</span>
                    )}
                  </button>
                </div>
              );
            })}

          {tab === 'trailers' &&
            TRAILER_CATALOG.map((item) => {
              const owned = ownedTrailers.has(item.id);
              const active = hud.activeTrailerId === item.id;
              const affordable = hud.cashPkr >= item.pricePkr;

              return (
                <div
                  key={item.id}
                  className={`rounded-lg p-3 border flex flex-col justify-between gap-2.5 ${
                    active ? 'border-emerald-400' : 'border-amber-200/20'
                  }`}
                  style={{ backgroundColor: '#1b110b' }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                        {item.brand}
                      </span>
                      <span
                        className="w-4 h-4 rounded-sm border border-white/40 inline-block"
                        style={{ backgroundColor: `#${item.primaryHex.toString(16).padStart(6, '0')}` }}
                      />
                    </div>
                    <h3 className="text-base font-black text-amber-50 leading-tight">
                      {item.name}
                    </h3>
                    <p className="text-[11px] text-amber-200/70 mt-1 leading-snug">
                      {item.tagline}
                    </p>
                    <div className="text-[10px] font-bold text-emerald-400 mt-2">
                      {item.capacityLabel}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!owned && !affordable}
                    onClick={() => {
                      onBuyOrSelectTrailer(item.id);
                      onClose();
                    }}
                    className={`touch-btn w-full py-2 rounded font-black text-xs uppercase tracking-wider border flex items-center justify-center gap-1.5 cursor-pointer ${
                      active
                        ? 'border-emerald-400 text-emerald-50'
                        : owned
                          ? 'border-sky-400/70 text-sky-100'
                          : affordable
                            ? 'border-amber-300 text-amber-50'
                            : 'border-stone-700 text-stone-500 opacity-60'
                    }`}
                    style={{
                      backgroundColor: active
                        ? '#166534'
                        : owned
                          ? '#0369a1'
                          : '#b45309',
                    }}
                  >
                    {active ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Equipped</span>
                      </>
                    ) : owned ? (
                      <span>Attach Trailer</span>
                    ) : (
                      <span>Buy · {formatPkr(item.pricePkr)}</span>
                    )}
                  </button>
                </div>
              );
            })}

          {tab === 'animals' &&
            ANIMAL_CATALOG.map((pack) => {
              const owned = ownedAnimals.has(pack.id);
              const affordable = hud.cashPkr >= pack.pricePkr;

              return (
                <div
                  key={pack.id}
                  className={`rounded-lg p-3 border flex flex-col justify-between gap-2.5 ${
                    owned ? 'border-emerald-400' : 'border-amber-200/20'
                  }`}
                  style={{ backgroundColor: '#1b110b' }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                        {pack.brand}
                      </span>
                      <span
                        className="w-4 h-4 rounded-full border border-white/40 inline-block"
                        style={{ backgroundColor: `#${pack.coatHex.toString(16).padStart(6, '0')}` }}
                      />
                    </div>
                    <h3 className="text-base font-black text-amber-50 leading-tight">
                      {pack.name}
                    </h3>
                    <p className="text-[11px] text-amber-200/70 mt-1 leading-snug">
                      {pack.tagline}
                    </p>
                    <div className="text-[10px] font-bold text-amber-300 mt-2">
                      {pack.count} Live Animated Animals
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={owned || !affordable}
                    onClick={() => onBuyAnimalPack(pack.id)}
                    className={`touch-btn w-full py-2 rounded font-black text-xs uppercase tracking-wider border flex items-center justify-center gap-1.5 cursor-pointer ${
                      owned
                        ? 'border-emerald-400 text-emerald-50'
                        : affordable
                          ? 'border-amber-300 text-amber-50'
                          : 'border-stone-700 text-stone-500 opacity-60'
                    }`}
                    style={{
                      backgroundColor: owned ? '#166534' : '#b45309',
                    }}
                  >
                    {owned ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>On Your Farm</span>
                      </>
                    ) : (
                      <span>Buy Herd · {formatPkr(pack.pricePkr)}</span>
                    )}
                  </button>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};
