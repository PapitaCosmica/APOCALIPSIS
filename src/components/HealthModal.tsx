import React, { useState } from 'react';
import { Droplets, HeartPulse, ShieldAlert, X } from 'lucide-react';
import {
  canWashNearWaterOrSink,
  computePlayerScentRadius,
  getItemCount,
  getPlayerLimbModifiers,
  treatPlayerLimb,
  washPlayer,
} from '../game/simulation';
import type { BodyLimbId, LimbState, WorldState } from '../game/types';

interface HealthModalProps {
  world: WorldState;
  onClose: () => void;
  onWorldMutated: (bannerMsg?: string) => void;
}

const LIMB_ORDER: BodyLimbId[] = [
  'head',
  'torso',
  'leftArm',
  'rightArm',
  'leftLeg',
  'rightLeg',
];

const LIMB_EFFECT_HINTS: Record<BodyLimbId, string> = {
  head: 'Afecta puntería y tolerancia al aturdimiento.',
  torso: 'Vitalidad central; las hemorragias aquí drenan salud rápido.',
  leftArm: 'Estabilidad al apuntar y recarga/cadencia.',
  rightArm: 'Fuerza en ataques cuerpo a cuerpo y precisión de disparo.',
  leftLeg: 'Velocidad de desplazamiento y resistencia al esprintar.',
  rightLeg: 'Agilidad para esquivar y velocidad de marcha.',
};

function getLimbFill(limb: LimbState): string {
  if (limb.bleeding || limb.hp <= 25) return '#b91c1c';
  if (limb.infected) return '#65a30d';
  if (limb.fractured) return '#d97706';
  if (limb.hp < limb.maxHp * 0.85) return '#ca8a04';
  return '#365344';
}

function getLimbStatusText(limb: LimbState): { text: string; tone: string } {
  if (limb.bleeding) return { text: 'Hemorragia activa', tone: '#f87171' };
  if (limb.infected) return { text: 'Herida infectada', tone: '#a3e635' };
  if (limb.fractured) return { text: 'Fracturada', tone: '#fbbf24' };
  if (limb.hp < limb.maxHp) return { text: limb.bandaged ? 'Vendada · Herida' : 'Contusión / Herida', tone: '#e2b45d' };
  return { text: limb.bandaged ? 'Vendada · Estable' : 'Sana', tone: '#6ee7b7' };
}

export const HealthModal: React.FC<HealthModalProps> = ({
  world,
  onClose,
  onWorldMutated,
}) => {
  const p = world.player;
  const [selectedLimb, setSelectedLimb] = useState<BodyLimbId>(() => {
    const firstHurt = LIMB_ORDER.find(
      (id) =>
        p.limbs[id].bleeding ||
        p.limbs[id].fractured ||
        p.limbs[id].infected ||
        p.limbs[id].hp < p.limbs[id].maxHp
    );
    return firstHurt ?? 'torso';
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  const limb = p.limbs[selectedLimb];
  const limbEffectHint = LIMB_EFFECT_HINTS[selectedLimb];
  const limbStatus = getLimbStatusText(limb);
  const modifiers = getPlayerLimbModifiers(p);
  const scentRadius = computePlayerScentRadius(world);
  const freeWash = canWashNearWaterOrSink(world);

  const bandageQty = getItemCount(p.inventory, 'vendaje');
  const antiviralQty = getItemCount(p.inventory, 'antiviral');
  const scrapQty = getItemCount(p.inventory, 'chatarra');
  const waterQty = getItemCount(p.inventory, 'agua');

  const handleTreat = (method: 'bandage' | 'disinfect' | 'splint') => {
    const res = treatPlayerLimb(world, selectedLimb, method);
    setFeedback(res.message);
    onWorldMutated(res.ok ? res.message : undefined);
  };

  const handleWash = () => {
    const res = washPlayer(world);
    setFeedback(res.message);
    onWorldMutated(res.ok ? res.message : undefined);
  };

  const svgParts: Array<{
    id: BodyLimbId;
    x: number;
    y: number;
    w: number;
    h: number;
    rx?: number;
  }> = [
    { id: 'head', x: 88, y: 16, w: 44, h: 44, rx: 14 },
    { id: 'torso', x: 74, y: 66, w: 72, h: 92, rx: 4 },
    { id: 'leftArm', x: 38, y: 68, w: 30, h: 88, rx: 4 },
    { id: 'rightArm', x: 152, y: 68, w: 30, h: 88, rx: 4 },
    { id: 'leftLeg', x: 74, y: 164, w: 32, h: 106, rx: 4 },
    { id: 'rightLeg', x: 114, y: 164, w: 32, h: 106, rx: 4 },
  ];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 overflow-y-auto"
      style={{ backgroundColor: 'rgba(8, 10, 9, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Salud anatómica e higiene"
    >
      <div className="w-full max-w-3xl border border-[#3c4039] bg-[#141715] text-[#e6e2d8] p-5 md:p-6 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4 border-b border-[#2a2d28] pb-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#d4a34a] font-semibold">
              <HeartPulse className="w-4 h-4" />
              <span>Diagnóstico Anatómico y Rastro</span>
            </div>
            <h2 className="font-display text-2xl tracking-wide text-[#f2ede2] mt-0.5">
              {p.name} · {Math.round(p.hp)}/{p.maxHp} HP
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú de salud"
            className="w-9 h-9 border border-[#3a3e37] flex items-center justify-center text-[#b5ae9e] hover:text-white hover:border-[#d4a34a] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left: Interactive Anatomical Body Diagram */}
          <div className="md:col-span-5 flex flex-col gap-3 border border-[#2c302b] bg-[#101311] p-4">
            <div className="text-xs text-[#a7a092] text-center">
              Selecciona una extremidad para inspeccionar
            </div>
            <svg
              viewBox="0 0 220 286"
              className="w-full max-w-[210px] mx-auto h-auto select-none"
              role="img"
              aria-label="Silueta anatómica del superviviente"
            >
              {svgParts.map((part) => {
                const st = p.limbs[part.id];
                const isSelected = selectedLimb === part.id;
                return (
                  <g
                    key={part.id}
                    onClick={() => setSelectedLimb(part.id)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={part.x}
                      y={part.y}
                      width={part.w}
                      height={part.h}
                      rx={part.rx ?? 3}
                      fill={getLimbFill(st)}
                      stroke={isSelected ? '#f3e8c8' : '#242926'}
                      strokeWidth={isSelected ? 2.5 : 1.2}
                    />
                    <text
                      x={part.x + part.w / 2}
                      y={part.y + part.h / 2 + 4}
                      textAnchor="middle"
                      fill="#f5f3ed"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="700"
                    >
                      {Math.round(st.hp)}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="grid grid-cols-2 gap-1.5">
              {LIMB_ORDER.map((id) => {
                const st = p.limbs[id];
                const active = selectedLimb === id;
                const hasIssue = st.bleeding || st.fractured || st.infected;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedLimb(id)}
                    className={`px-2 py-1.5 border text-left text-[11px] font-mono-tabular flex items-center justify-between cursor-pointer ${
                      active
                        ? 'border-[#d4a34a] bg-[#242119] text-[#fdfaf5]'
                        : 'border-[#2c302b] bg-[#181b19] text-[#b5ae9e] hover:border-[#4b5048]'
                    }`}
                  >
                    <span className="truncate">{st.label}</span>
                    <span className={hasIssue ? 'text-[#f87171] font-semibold' : ''}>
                      {Math.round(st.hp)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Limb Treatment, Modifiers & Hygiene/Scent */}
          <div className="md:col-span-7 flex flex-col gap-3.5">
            {/* Selected Limb Detail */}
            <div className="border border-[#2e332d] bg-[#1a1d1b] p-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg text-[#f2ede2]">{limb.label}</h3>
                <span
                  className="font-mono-tabular text-xs font-semibold"
                  style={{ color: limbStatus.tone }}
                >
                  {limbStatus.text} · {Math.round(limb.hp)}/{limb.maxHp}
                </span>
              </div>

              <div className="h-2 bg-[#252825] overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, (limb.hp / limb.maxHp) * 100))}%`,
                    backgroundColor: getLimbFill(limb),
                  }}
                />
              </div>

              <p className="text-xs text-[#a7a092]">
                Impacto funcional: <span className="text-[#ded8ca]">{limbEffectHint}</span>
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleTreat('bandage')}
                  className="px-3 py-1.5 border border-[#4a4f46] bg-[#141715] hover:border-[#d4a34a] text-xs font-semibold text-[#ede8dd] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Vendar ({bandageQty})
                </button>
                <button
                  type="button"
                  onClick={() => handleTreat('disinfect')}
                  className="px-3 py-1.5 border border-[#4a4f46] bg-[#141715] hover:border-[#a3e635] text-xs font-semibold text-[#ede8dd] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Desinfectar ({antiviralQty})
                </button>
                <button
                  type="button"
                  onClick={() => handleTreat('splint')}
                  className="px-3 py-1.5 border border-[#4a4f46] bg-[#141715] hover:border-[#fbbf24] text-xs font-semibold text-[#ede8dd] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Entablillar ({scrapQty} chatarra)
                </button>
              </div>
            </div>

            {/* Active Limb Penalties Summary */}
            <div className="border border-[#2e332d] bg-[#171a18] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono-tabular">
              <div>
                <div className="text-[#8f887a]">Velocidad</div>
                <div className={modifiers.moveMult < 0.95 ? 'text-[#f87171]' : 'text-[#ded8ca]'}>
                  {Math.round(modifiers.moveMult * 100)}%
                </div>
              </div>
              <div>
                <div className="text-[#8f887a]">Fuerza melee</div>
                <div className={modifiers.meleeMult < 0.95 ? 'text-[#f87171]' : 'text-[#ded8ca]'}>
                  {Math.round(modifiers.meleeMult * 100)}%
                </div>
              </div>
              <div>
                <div className="text-[#8f887a]">Cadencia</div>
                <div className={modifiers.cooldownMult > 1.05 ? 'text-[#fbbf24]' : 'text-[#ded8ca]'}>
                  {Math.round((1 / modifiers.cooldownMult) * 100)}%
                </div>
              </div>
              <div>
                <div className="text-[#8f887a]">Infección</div>
                <div className={p.infection > 35 ? 'text-[#a3e635]' : 'text-[#ded8ca]'}>
                  {p.immunityDiscovered ? 'Inmune' : `${Math.round(p.infection)}%`}
                </div>
              </div>
            </div>

            {/* Hygiene & Scent Signature */}
            <div className="border border-[#2e332d] bg-[#1a1d1b] p-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#d4a34a]">
                  <ShieldAlert className="w-4 h-4" />
                  <span>Higiene y Rastro Olfativo</span>
                </div>
                <span className="font-mono-tabular text-xs text-[#ede8dd]">
                  Rastreo: {scentRadius.toFixed(1)} m
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs font-mono-tabular">
                <div>
                  <div className="flex justify-between text-[#a7a092] mb-1">
                    <span>Suciedad</span>
                    <span>{Math.round(p.dirtiness)}%</span>
                  </div>
                  <div className="h-1.5 bg-[#262926]">
                    <div
                      className="h-full bg-[#a16207]"
                      style={{ width: `${Math.round(p.dirtiness)}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[#a7a092] mb-1">
                    <span>Sangre encima</span>
                    <span>{Math.round(p.bloodiness)}%</span>
                  </div>
                  <div className="h-1.5 bg-[#262926]">
                    <div
                      className="h-full bg-[#dc2626]"
                      style={{ width: `${Math.round(p.bloodiness)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="text-[11px] text-[#9b9486]">
                  {world.weather === 'lluvia' || world.weather === 'tormenta'
                    ? 'La lluvia reduce tu rastro de olor y te limpia lentamente.'
                    : 'La sangre, hemorragias y suciedad permiten a los zombis olerte a distancia.'}
                </p>
                <button
                  type="button"
                  onClick={handleWash}
                  className="px-3.5 py-1.5 border border-[#4a626b] bg-[#162124] hover:border-[#67e8f9] text-xs font-semibold text-[#cffafe] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Droplets className="w-3.5 h-3.5" />
                  <span>
                    {freeWash ? 'Lavarse (fuente cercana)' : `Lavarse (1 Agua · ${waterQty})`}
                  </span>
                </button>
              </div>
            </div>

            {feedback && (
              <div className="px-3 py-2 border border-[#5c4a26] bg-[#211c12] text-xs text-[#f3e8c8]">
                {feedback}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
