import React from 'react';
import { BookOpen, HeartPulse, Pause, Volume2, VolumeX } from 'lucide-react';
import { WORLD_STAGE_LABELS } from '../game/data';
import {
  getItemCount,
  getPerimeterRadiation,
  getPlayerCombatStats,
  type NearbyInteractable,
} from '../game/simulation';
import type { WorldState } from '../game/types';

interface GameHUDProps {
  world: WorldState;
  zoneName: string;
  zoneInfection: number;
  zoneRadiation: number;
  nearest: NearbyInteractable | null;
  muted: boolean;
  statusBanner: string | null;
  onToggleNotebook: () => void;
  onToggleHealth: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onInteract: () => void;
  onRepairVehicle: (vehicleId: string) => void;
  onOpenTrunk: (vehicleId: string) => void;
  onUseItem: (itemId: string) => void;
  onToggleWeapon: () => void;
}

const WEATHER_LABELS: Record<WorldState['weather'], string> = {
  despejado: 'Despejado',
  lluvia: 'Lluvia',
  niebla_toxica: 'Niebla tóxica',
  tormenta: 'Tormenta',
};

const GameHUDImpl: React.FC<GameHUDProps> = ({
  world,
  zoneName,
  zoneInfection,
  zoneRadiation,
  nearest,
  muted,
  statusBanner,
  onToggleNotebook,
  onToggleHealth,
  onToggleMute,
  onTogglePause,
  onInteract,
  onRepairVehicle,
  onOpenTrunk,
  onUseItem,
  onToggleWeapon,
}) => {
  const p = world.player;
  const ammoCount = getItemCount(p.inventory, 'municion');
  const stats = getPlayerCombatStats(p);
  const latestChronicle = world.chronicle[0]?.text ?? '';

  const activeInterior = p.currentInteriorId
    ? world.interiors[p.currentInteriorId]
    : null;
  const activeVehicle = p.activeVehicleId
    ? world.vehicles.find((v) => v.id === p.activeVehicleId) ?? null
    : null;

  const hourStr = `${String(Math.floor(world.hour)).padStart(2, '0')}:00`;
  const satiety = Math.round(100 - p.hunger);
  const hydration = Math.round(100 - p.thirst);

  const meleeLabel = p.equipment.melee?.name ?? 'Puños / Cuerpo a cuerpo';
  const rangedLabel = p.equipment.ranged?.name ?? 'Sin arma de fuego';

  const perimeterRad = !activeInterior ? getPerimeterRadiation(p.x, p.y) : 0;
  const effectiveRad = Math.max(zoneRadiation, perimeterRad);

  const injuredLimbCount = p.limbs
    ? Object.values(p.limbs).filter(
        (l) => l.bleeding || l.fractured || l.infected || l.hp < 65
      ).length
    : 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-5">
      {/* Top Row: Location/World Stage (Left) + Utility Controls (Right) */}
      <div className="flex items-start justify-between gap-4">
        <div
          className="pointer-events-auto max-w-md px-3.5 py-2.5 border border-[#323630]"
          style={{ backgroundColor: 'rgba(15, 17, 16, 0.88)' }}
        >
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <span className="font-display text-lg tracking-wide text-[#ede8dd]">
              {activeInterior ? `Interior · ${activeInterior.name}` : zoneName}
            </span>
            <span className="font-mono-tabular text-xs text-[#d4a34a]">
              Día {world.day} · {hourStr}
            </span>
            {!activeInterior && (
              <span className="font-mono-tabular text-[11px] text-[#8f887a]">
                ({Math.floor(p.x)}, {Math.floor(p.y)})
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#a7a092] font-mono-tabular">
            <span>{WORLD_STAGE_LABELS[world.stage].title}</span>
            <span aria-hidden="true">·</span>
            <span>{WEATHER_LABELS[world.weather]}</span>
            <span aria-hidden="true">·</span>
            <span>Inf: {Math.round(zoneInfection)}%</span>
            {effectiveRad > 10 && (
              <>
                <span aria-hidden="true">·</span>
                <span className={perimeterRad >= 28 ? 'text-[#f87171] font-semibold' : 'text-[#a3e635]'}>
                  {perimeterRad >= 28
                    ? `Páramo letal · Rad ${Math.round(effectiveRad)}%`
                    : `Rad: ${Math.round(effectiveRad)}%`}
                </span>
              </>
            )}
          </div>
          {latestChronicle && (
            <p className="mt-1.5 text-xs text-[#c7c0b0] line-clamp-1">
              {latestChronicle}
            </p>
          )}
        </div>

        {/* Top-Right Compact Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleHealth();
            }}
            aria-label="Abrir Salud y Extremidades"
            className={`h-10 px-3 border text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              injuredLimbCount > 0 || p.bleeding
                ? 'border-[#c9624f] text-[#fecaca] hover:border-[#ef4444]'
                : 'border-[#3a3e37] text-[#ede8dd] hover:border-[#d4a34a]'
            }`}
            style={{ backgroundColor: 'rgba(15, 17, 16, 0.9)' }}
          >
            <HeartPulse className="w-4 h-4 text-[#c9624f]" />
            <span>
              Salud [H]{injuredLimbCount > 0 ? ` · ${injuredLimbCount}` : ''}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleNotebook();
            }}
            aria-label="Abrir Cuaderno de Campo"
            className="h-10 px-3 border border-[#3a3e37] text-xs font-semibold text-[#ede8dd] hover:border-[#d4a34a] transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'rgba(15, 17, 16, 0.9)' }}
          >
            <BookOpen className="w-4 h-4 text-[#d4a34a]" />
            <span>Cuaderno [J]</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="w-10 h-10 border border-[#3a3e37] text-[#ede8dd] hover:border-[#d4a34a] transition-colors flex items-center justify-center cursor-pointer shrink-0"
            style={{ backgroundColor: 'rgba(15, 17, 16, 0.9)' }}
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-[#9ca3af]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#d4a34a]" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            aria-label="Pausar juego"
            className="w-10 h-10 border border-[#3a3e37] text-[#ede8dd] hover:border-[#d4a34a] transition-colors flex items-center justify-center cursor-pointer shrink-0"
            style={{ backgroundColor: 'rgba(15, 17, 16, 0.9)' }}
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom-center contextual prompt / status toast */}
      <div className="mt-auto mb-3 flex flex-col items-center gap-2 pointer-events-none">
        {statusBanner && (
          <div
            className="px-3.5 py-1.5 border border-[#5c4a26] text-xs text-[#f3e8c8]"
            style={{ backgroundColor: 'rgba(18, 20, 18, 0.92)' }}
          >
            {statusBanner}
          </div>
        )}
        {nearest && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onInteract}
              className="px-4 py-2 border border-[#d4a34a] text-xs font-semibold text-[#fdfaf5] hover:bg-[#2a261b] transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(18, 20, 18, 0.94)' }}
            >
              [E] {nearest.label}
            </button>
            {nearest.kind === 'vehicle' && !activeVehicle && (
              <>
                {(() => {
                  const veh = world.vehicles.find((vh) => vh.id === nearest.id);
                  if (!veh || veh.kind === 'bicicleta') return null;
                  return (
                    <button
                      type="button"
                      onClick={() => onOpenTrunk(nearest.id)}
                      className="px-3 py-2 border border-[#464a42] text-xs text-[#d6d0c2] hover:border-[#d4a34a] cursor-pointer"
                      style={{ backgroundColor: 'rgba(18, 20, 18, 0.94)' }}
                    >
                      Maletero ({veh.trunkItems.length})
                    </button>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => onRepairVehicle(nearest.id)}
                  className="px-3 py-2 border border-[#464a42] text-xs text-[#d6d0c2] hover:border-[#d4a34a] cursor-pointer"
                  style={{ backgroundColor: 'rgba(18, 20, 18, 0.94)' }}
                >
                  Reparar / Repostar
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Bottom Row: Survivor Vitals (Left) + Equipment & Quick Supplies (Right) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-3">
        <div
          className="pointer-events-auto w-full sm:w-80 p-3 border border-[#323630] flex flex-col gap-2"
          style={{ backgroundColor: 'rgba(15, 17, 16, 0.9)' }}
        >
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold text-[#ede8dd] truncate">
              {p.name}
            </span>
            <span className="font-mono-tabular text-xs text-[#a7a092]">
              {p.bleeding ? (
                <span className="text-[#ef4444] font-semibold">HEMORRAGIA</span>
              ) : activeVehicle ? (
                <span className="text-[#d4a34a]">
                  {activeVehicle.name} ·{' '}
                  {activeVehicle.kind === 'bicicleta'
                    ? `Estado ${Math.round(activeVehicle.condition)}%`
                    : `${Math.round(activeVehicle.fuel)}% comb.`}
                </span>
              ) : p.crouching ? (
                'Sigilo activo'
              ) : (
                `Ruido ${Math.round(p.noiseLevel)}`
              )}
            </span>
          </div>

          <div>
            <div className="flex justify-between text-xs font-mono-tabular mb-0.5">
              <span className="text-[#b5ae9e]">
                Salud{' '}
                {stats.armorReduction > 0
                  ? `· Blindaje ${Math.round(stats.armorReduction * 100)}%`
                  : ''}
              </span>
              <span className="text-[#ede8dd]">
                {Math.round(p.hp)}/{p.maxHp}
              </span>
            </div>
            <div className="h-2 bg-[#232624] overflow-hidden">
              <div
                className="h-full w-full bg-[#c94a38] origin-left transition-transform duration-150"
                style={{
                  transform: `scaleX(${Math.max(0, Math.min(1, p.hp / p.maxHp))})`,
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-0.5 text-[11px] font-mono-tabular">
            <div>
              <div className="text-[#8f887a]">Saciedad</div>
              <div className={satiety < 25 ? 'text-[#f87171]' : 'text-[#ded8ca]'}>
                {satiety}%
              </div>
            </div>
            <div>
              <div className="text-[#8f887a]">Agua</div>
              <div className={hydration < 25 ? 'text-[#f87171]' : 'text-[#ded8ca]'}>
                {hydration}%
              </div>
            </div>
            <div>
              <div className="text-[#8f887a]">Energía</div>
              <div className="text-[#ded8ca]">{Math.round(p.stamina)}%</div>
            </div>
            <div>
              <div className="text-[#8f887a]">Infección</div>
              <div className={p.infection > 35 ? 'text-[#a3e635]' : 'text-[#ded8ca]'}>
                {p.immunityDiscovered ? 'Inmune' : `${Math.round(p.infection)}%`}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono-tabular border-t border-[#262925] pt-1.5 text-[#9b9486]">
            <span>
              Olor:{' '}
              <span className={(p.scentRadius ?? 0) >= 8 ? 'text-[#f87171] font-semibold' : 'text-[#ded8ca]'}>
                {(p.scentRadius ?? 2).toFixed(1)}m
              </span>
              {' · '}Sangre {Math.round(p.bloodiness ?? 0)}%
            </span>
            <span>Suciedad {Math.round(p.dirtiness ?? 0)}%</span>
          </div>
        </div>

        <div
          className="pointer-events-auto p-3 border border-[#323630] flex flex-col gap-2"
          style={{ backgroundColor: 'rgba(15, 17, 16, 0.9)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleWeapon();
              }}
              className="px-2.5 py-1 border border-[#464a42] text-xs text-[#ede8dd] hover:border-[#d4a34a] transition-colors cursor-pointer whitespace-nowrap"
            >
              [Q] {p.weaponMode === 'ranged' ? rangedLabel : meleeLabel} ·{' '}
              <span className="font-mono-tabular text-[#d4a34a]">{ammoCount} balas</span>
            </button>
            <span className="text-[11px] font-mono-tabular text-[#a7a092]">
              Pistas: {p.knownClueIds.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {[
              { id: 'racion', label: 'Ración' },
              { id: 'agua', label: 'Agua' },
              { id: 'vendaje', label: 'Venda' },
              { id: 'antiviral', label: 'Suero' },
            ].map((slot) => {
              const qty = getItemCount(p.inventory, slot.id);
              return (
                <button
                  key={slot.id}
                  type="button"
                  tabIndex={-1}
                  disabled={qty <= 0}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onUseItem(slot.id);
                  }}
                  className={`px-2.5 py-1.5 border text-xs font-mono-tabular transition-colors whitespace-nowrap ${
                    qty > 0
                      ? 'border-[#3f443d] bg-[#1c201d] text-[#ede8dd] hover:border-[#d4a34a] cursor-pointer'
                      : 'border-[#262925] bg-[#141615] text-[#5e5a52] cursor-not-allowed'
                  }`}
                >
                  {slot.label} ({qty})
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const GameHUD = React.memo(GameHUDImpl);
