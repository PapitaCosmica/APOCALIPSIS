import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  DESERT_RAD_RADIUS,
  DESERT_START_RADIUS,
  ENDING_LABELS,
  FACTION_LABELS,
  LETHAL_EDGE_RADIUS,
  MAP_CENTER,
  STORY_THREAD_LABELS,
  WORLD_STAGE_LABELS,
} from '../game/data';
import {
  foundOrSupportSettlement,
  getPlayerCombatStats,
  getReputationLabel,
  getSettlementTierLabel,
  resolveSettlementDilemma,
  unequipSlot,
} from '../game/simulation';
import type { EndingId, EquipmentSlot, WorldState } from '../game/types';

interface NotebookModalProps {
  world: WorldState;
  onClose: () => void;
  onUseItem: (itemId: string) => void;
  onWorldMutated: (msg?: string) => void;
}

type NotebookTab = 'conocimiento' | 'mapa' | 'asentamientos' | 'mundo';

const SLOT_LABELS: Array<{ slot: EquipmentSlot; label: string }> = [
  { slot: 'melee', label: 'Arma cuerpo a cuerpo' },
  { slot: 'ranged', label: 'Arma de fuego' },
  { slot: 'armor', label: 'Protección' },
  { slot: 'utility', label: 'Equipo' },
  { slot: 'tool', label: 'Herramienta' },
  { slot: 'accessory', label: 'Accesorio' },
];

export const NotebookModal: React.FC<NotebookModalProps> = ({
  world,
  onClose,
  onUseItem,
  onWorldMutated,
}) => {
  const [tab, setTab] = useState<NotebookTab>('conocimiento');
  const [mapScope, setMapScope] = useState<'county' | 'region'>('county');
  const [settlementName, setSettlementName] = useState('');
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const p = world.player;
  const stats = getPlayerCombatStats(p);
  const discoveredClues = p.knownClueIds
    .map((id) => world.cluesCatalog[id])
    .filter(Boolean);
  const learnedFacts = p.knownFactIds
    .map((id) => world.factsCatalog[id])
    .filter(Boolean);

  const handleUnequip = (slot: EquipmentSlot) => {
    const msg = unequipSlot(world, slot);
    if (msg) {
      setActionMsg(msg);
      onWorldMutated(msg);
    }
  };

  const handleFoundOrSupport = (e: React.FormEvent) => {
    e.preventDefault();
    const res = foundOrSupportSettlement(world, settlementName);
    setActionMsg(res.message);
    if (res.ok) setSettlementName('');
    onWorldMutated(res.message);
  };

  const handleDilemma = (settlementId: string, optionId: string) => {
    const msg = resolveSettlementDilemma(world, settlementId, optionId);
    setActionMsg(msg);
    onWorldMutated(msg);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 10, 9, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Cuaderno de Campo"
    >
      <div className="w-full max-w-5xl max-h-[88vh] border border-[#3c4039] bg-[#141715] text-[#e6e2d8] flex flex-col">
        <div className="px-5 py-4 border-b border-[#2c302b] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h2 className="font-display text-xl tracking-wide text-[#f2ede2]">
              Cuaderno de Campo
            </h2>
            <span className="text-xs font-mono-tabular text-[#a7a092]">
              Día {world.day} · {p.name} · {WORLD_STAGE_LABELS[world.stage].title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['conocimiento', 'Equipo y Conocimiento'],
                ['mapa', 'Mapa y Personas'],
                ['asentamientos', 'Asentamientos'],
                ['mundo', 'Estados y Legado'],
              ] as Array<[NotebookTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setActionMsg(null);
                }}
                className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  tab === id
                    ? 'bg-[#2a2e28] border-[#d4a34a] text-[#fdfaf5]'
                    : 'bg-[#191c1a] border-[#2e322d] text-[#a7a092] hover:text-[#e6e2d8]'
                }`}
              >
                {label}
              </button>
            ))}

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Cuaderno"
              className="ml-2 w-8 h-8 border border-[#3a3e37] flex items-center justify-center text-[#b5ae9e] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {actionMsg && (
          <div className="mx-5 mt-3 px-3 py-2 border border-[#5c4a26] bg-[#211c12] text-xs text-[#f3e8c8]">
            {actionMsg}
          </div>
        )}

        <div className="p-5 overflow-y-auto flex-1">
          {tab === 'conocimiento' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Clues, Knowledge, Rumors, Lost Info */}
              <div className="lg:col-span-7 flex flex-col gap-5">
                <div>
                  <h3 className="text-xs font-semibold text-[#d4a34a] mb-2">
                    Conocimiento Local · Hilos de Historia ({discoveredClues.length})
                  </h3>
                  {discoveredClues.length === 0 ? (
                    <p className="text-xs text-[#8f887a] border border-[#282b26] p-3">
                      Explora interiores de edificios reales (escritorios, neveras, botiquines y armeros) para descubrir hilos conectados de la región.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {Object.entries(
                        discoveredClues.reduce<Record<string, typeof discoveredClues>>((acc, c) => {
                          if (!acc[c.storyThreadId]) acc[c.storyThreadId] = [];
                          acc[c.storyThreadId].push(c);
                          return acc;
                        }, {})
                      ).map(([threadId, clues]) => {
                        const threadMeta = STORY_THREAD_LABELS[threadId];
                        return (
                          <div
                            key={threadId}
                            className="border border-[#343932] bg-[#171a18] p-3 flex flex-col gap-2"
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#272b26] pb-1.5">
                              <span className="text-xs font-semibold text-[#d4a34a]">
                                {threadMeta?.title ?? threadId}
                              </span>
                              {threadMeta && (
                                <span className="text-[11px] text-[#8f887a]">
                                  {threadMeta.subtitle}
                                </span>
                              )}
                            </div>
                            {clues.map((clue) => (
                              <div
                                key={clue.id}
                                className="border border-[#2b2f2a] bg-[#1c201d] p-2.5"
                              >
                                <div className="flex items-center justify-between text-[11px] text-[#a7a092]">
                                  <span className="capitalize">{clue.type}</span>
                                  <span className="font-mono-tabular">
                                    Día {clue.discoveredDay} · {clue.discoveredBy}
                                  </span>
                                </div>
                                <div className="font-semibold text-xs text-[#ede8dd] mt-0.5">
                                  {clue.title}
                                </div>
                                <p className="text-xs text-[#c7c0b0] mt-1 leading-relaxed">
                                  {clue.summary}
                                </p>
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-[#d4a34a] mb-2">
                    Rumores Oídos ({p.rumors.length})
                  </h3>
                  {p.rumors.length === 0 ? (
                    <p className="text-xs text-[#8f887a] border border-[#282b26] p-3">
                      Pregunta a los supervivientes por rumores. Pueden ser verdaderos, parciales o falsos hasta visitar la zona.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {p.rumors.map((r) => (
                        <div
                          key={r.id}
                          className="border border-[#2f332e] bg-[#1a1d1b] p-3 text-xs"
                        >
                          <div className="flex items-center justify-between text-[#a7a092]">
                            <span>Fuente: {r.sourceName}</span>
                            <span
                              className={
                                !r.verified
                                  ? 'text-[#d4a34a]'
                                  : r.truth === 'verdadero'
                                    ? 'text-[#6ee7b7]'
                                    : r.truth === 'falso'
                                      ? 'text-[#f87171]'
                                      : 'text-[#fbbf24]'
                              }
                            >
                              {r.verified ? `Verificado (${r.truth})` : 'Sin verificar'}
                            </span>
                          </div>
                          <p className="text-[#ede8dd] mt-1">“{r.text}”</p>
                          {r.verified && (
                            <p className="text-[#b5ae9e] mt-1">{r.verificationOutcome}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-[#d4a34a] mb-2">
                    Conocimiento de Facciones ({learnedFacts.length}) · Información Perdida ({world.lostInformation.length})
                  </h3>
                  <div className="flex flex-col gap-2">
                    {learnedFacts.map((fact) => (
                      <div
                        key={fact.id}
                        className="border border-[#2f332e] bg-[#1a1d1b] p-2.5 text-xs"
                      >
                        <div className="font-semibold text-[#ede8dd]">{fact.title}</div>
                        <div className="text-[#b5ae9e] mt-0.5">{fact.detail}</div>
                      </div>
                    ))}
                    {world.lostInformation.map((lost) => (
                      <div
                        key={lost.id}
                        className="border border-[#4a2b28] bg-[#1f1514] p-2.5 text-xs"
                      >
                        <div className="font-semibold text-[#fca5a5]">
                          Perdida: {lost.title}
                        </div>
                        <div className="text-[#d6b4b0] mt-0.5">
                          Día {lost.dayLost} · {lost.reason}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Survivor Equipment + Mochila */}
              <div className="lg:col-span-5 flex flex-col gap-5">
                <div className="border border-[#2f332e] bg-[#1a1d1b] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <h3 className="text-xs font-semibold text-[#d4a34a]">
                      Equipamiento del Superviviente
                    </h3>
                    <span className="text-[11px] font-mono-tabular text-[#a7a092]">
                      CaC {stats.meleeDamage} · Fuego {stats.rangedDamage} · Blind.{' '}
                      {Math.round(stats.armorReduction * 100)}%
                    </span>
                  </div>
                  {(stats.speedBonus > 0 ||
                    stats.repairBonus > 0 ||
                    stats.lootBonus > 0 ||
                    stats.radResist > 0 ||
                    stats.bleedResist > 0) && (
                    <div className="mb-2.5 flex flex-wrap gap-2 text-[10px] font-mono-tabular text-[#b8b1a3]">
                      {stats.speedBonus > 0 && (
                        <span>Vel. +{Math.round(stats.speedBonus * 100)}%</span>
                      )}
                      {stats.repairBonus > 0 && (
                        <span>Reparación +{Math.round(stats.repairBonus * 100)}%</span>
                      )}
                      {stats.lootBonus > 0 && (
                        <span>Saqueo +{Math.round(stats.lootBonus * 100)}%</span>
                      )}
                      {stats.radResist > 0 && (
                        <span>Rad -{Math.round(stats.radResist * 100)}%</span>
                      )}
                      {stats.bleedResist > 0 && (
                        <span>Sangrado -{Math.round(stats.bleedResist * 100)}%</span>
                      )}
                    </div>
                  )}
                  <div className="flex flex-col gap-2">
                    {SLOT_LABELS.map(({ slot, label }) => {
                      const eq = p.equipment[slot];
                      return (
                        <div
                          key={slot}
                          className="border border-[#2b2e29] bg-[#141715] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="text-[10px] text-[#8f887a]">{label}</div>
                            <div className="font-semibold text-[#ede8dd]">
                              {eq ? eq.name : 'Vacío'}
                            </div>
                          </div>
                          {eq && (
                            <button
                              type="button"
                              onClick={() => handleUnequip(slot)}
                              className="px-2 py-1 border border-[#3f443d] text-[11px] text-[#c7c0b0] hover:border-[#d4a34a] cursor-pointer"
                            >
                              Quitar
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-[#d4a34a] mb-2">
                    Mochila ({p.inventory.length} tipos)
                  </h3>
                  {p.inventory.length === 0 ? (
                    <p className="text-xs text-[#8f887a] border border-[#282b26] p-3">
                      No cargas suministros actualmente.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {p.inventory.map((item) => {
                        const usable =
                          item.category === 'consumible' || item.category === 'medico';
                        const equippable = Boolean(item.equipStats);
                        return (
                          <div
                            key={item.id}
                            className="border border-[#2f332e] bg-[#1a1d1b] p-3 flex items-start justify-between gap-3"
                          >
                            <div>
                              <div className="text-xs font-semibold text-[#ede8dd]">
                                {item.name}{' '}
                                <span className="font-mono-tabular text-[#d4a34a]">
                                  ×{item.quantity}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#9b9486] mt-0.5">
                                {item.description}
                              </p>
                            </div>
                            {(usable || equippable) && (
                              <button
                                type="button"
                                onClick={() => onUseItem(item.id)}
                                className="px-2.5 py-1 border border-[#464a42] text-xs text-[#ede8dd] hover:border-[#d4a34a] shrink-0 cursor-pointer"
                              >
                                {equippable ? 'Equipar' : 'Usar'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'mapa' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-6">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-xs font-semibold text-[#d4a34a]">
                    {mapScope === 'county'
                      ? 'Centro del Condado (1650–2370)'
                      : 'Región 4,000×4,000 · Páramo Exterior'}
                  </h3>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setMapScope('county')}
                      className={`px-2 py-0.5 text-[11px] border cursor-pointer ${
                        mapScope === 'county'
                          ? 'border-[#d4a34a] bg-[#2a2e28] text-[#fdfaf5]'
                          : 'border-[#323630] bg-[#191c1a] text-[#a7a092]'
                      }`}
                    >
                      Condado
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapScope('region')}
                      className={`px-2 py-0.5 text-[11px] border cursor-pointer ${
                        mapScope === 'region'
                          ? 'border-[#d4a34a] bg-[#2a2e28] text-[#fdfaf5]'
                          : 'border-[#323630] bg-[#191c1a] text-[#a7a092]'
                      }`}
                    >
                      4,000×4,000
                    </button>
                  </div>
                </div>
                <div className="border border-[#2f332e] bg-[#0f1210] p-2">
                  {mapScope === 'county' ? (
                    <svg viewBox="1625 1625 760 820" className="w-full h-auto bg-[#151a16]">
                      {/* Río Negro winding horizontally */}
                      <path
                        d="M 1625 2150 Q 1815 2140 2005 2160 T 2385 2150"
                        fill="none"
                        stroke="#244759"
                        strokeWidth="12"
                      />

                      {/* 3x3 Regional Highways */}
                      {[1740, 2000, 2260].map((y) => (
                        <line
                          key={`h${y}`}
                          x1="1625"
                          y1={y}
                          x2="2385"
                          y2={y}
                          stroke="#44423b"
                          strokeWidth="8"
                        />
                      ))}
                      {[1740, 2000, 2260].map((x) => (
                        <line
                          key={`v${x}`}
                          x1={x}
                          y1="1625"
                          x2={x}
                          y2="2445"
                          stroke="#44423b"
                          strokeWidth="8"
                        />
                      ))}

                      {/* Airport Runway & Shooting Ranges */}
                      <rect x="2208" y="1976" width="104" height="10" fill="#52525b" />
                      <rect x="2020" y="1994" width="18" height="8" fill="#a8a29e" />
                      <rect x="2266" y="1732" width="18" height="8" fill="#a8a29e" />

                      {/* Zone Radii */}
                      {Object.values(world.zones)
                        .filter((z) => z.id !== 'bosque')
                        .map((z) => (
                          <circle
                            key={z.id}
                            cx={z.centerX}
                            cy={z.centerY}
                            r={z.radius * 0.78}
                            fill={
                              z.infectionLevel > 60
                                ? 'rgba(185,28,28,0.22)'
                                : z.radiationLevel > 25
                                  ? 'rgba(132,204,22,0.20)'
                                  : 'rgba(212,163,74,0.12)'
                            }
                            stroke="#474c45"
                            strokeWidth="2.5"
                          />
                        ))}

                      {/* Real Multi-Tile Building Footprints */}
                      {Object.values(world.interiors).map((b) => (
                        <rect
                          key={b.id}
                          x={b.footprintX}
                          y={b.footprintY}
                          width={b.footprintW * 1.4}
                          height={b.footprintH * 1.4}
                          fill="#8d8372"
                          stroke="#252824"
                          strokeWidth="1"
                        />
                      ))}

                      {/* Vehicles */}
                      {world.vehicles.map((v) => (
                        <rect key={v.id} x={v.x - 3.5} y={v.y - 3.5} width="7" height="7" fill="#38bdf8" />
                      ))}

                      {/* Settlements / Autonomous NPC Bases */}
                      {world.settlements.map((s) => (
                        <rect
                          key={s.id}
                          x={s.x - 5}
                          y={s.y - 5}
                          width="10"
                          height="10"
                          fill="#34d399"
                          stroke="#0c0e0d"
                          strokeWidth="1.5"
                        />
                      ))}

                      {/* Nests */}
                      {world.nests.map((nt) => (
                        <circle key={nt.id} cx={nt.x} cy={nt.y} r="7" fill="#e11d48" />
                      ))}

                      {/* Legacy Graves */}
                      {world.legacies.map((l) => (
                        <circle key={l.id} cx={l.deathX} cy={l.deathY} r="6" fill="#a8a29e" />
                      ))}

                      {/* Zone Labels rendered on top with dark halo */}
                      {Object.values(world.zones)
                        .filter((z) => z.id !== 'bosque')
                        .map((z) => (
                          <text
                            key={`lbl_${z.id}`}
                            x={z.centerX}
                            y={z.centerY - z.radius * 0.78 - 6}
                            textAnchor="middle"
                            fill="#e7e1d3"
                            stroke="#0f1210"
                            strokeWidth="5"
                            paintOrder="stroke"
                            fontSize="18"
                            fontWeight="600"
                            fontFamily="DM Sans, sans-serif"
                          >
                            {z.name.split('·')[0].trim()}
                          </text>
                        ))}

                      {/* Player */}
                      <circle
                        cx={p.currentInteriorId ? p.exteriorReturnX : p.x}
                        cy={p.currentInteriorId ? p.exteriorReturnY : p.y}
                        r="9"
                        fill="#fbbf24"
                        stroke="#0c0e0d"
                        strokeWidth="2.5"
                      />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 4000 4000" className="w-full h-auto bg-[#362c1e]">
                      {/* Lethal outer radiation ring */}
                      <rect
                        x={MAP_CENTER - LETHAL_EDGE_RADIUS}
                        y={MAP_CENTER - LETHAL_EDGE_RADIUS}
                        width={LETHAL_EDGE_RADIUS * 2}
                        height={LETHAL_EDGE_RADIUS * 2}
                        fill="#45351f"
                        stroke="#dc2626"
                        strokeWidth="26"
                        strokeDasharray="75 50"
                      />
                      {/* Desert radiation transition */}
                      <rect
                        x={MAP_CENTER - DESERT_RAD_RADIUS}
                        y={MAP_CENTER - DESERT_RAD_RADIUS}
                        width={DESERT_RAD_RADIUS * 2}
                        height={DESERT_RAD_RADIUS * 2}
                        fill="#2d2d20"
                        stroke="#d97706"
                        strokeWidth="20"
                      />
                      {/* Habitable green valley */}
                      <rect
                        x={MAP_CENTER - DESERT_START_RADIUS}
                        y={MAP_CENTER - DESERT_START_RADIUS}
                        width={DESERT_START_RADIUS * 2}
                        height={DESERT_START_RADIUS * 2}
                        fill="#172019"
                        stroke="#4b5548"
                        strokeWidth="16"
                      />
                      {[1740, 2000, 2260].map((c) => (
                        <React.Fragment key={`reg_${c}`}>
                          <line x1="0" y1={c} x2="4000" y2={c} stroke="#44423b" strokeWidth="18" />
                          <line x1={c} y1="0" x2={c} y2="4000" stroke="#44423b" strokeWidth="18" />
                        </React.Fragment>
                      ))}
                      <rect
                        x="1660"
                        y="1660"
                        width="700"
                        height="720"
                        fill="rgba(212,163,74,0.08)"
                        stroke="#d4a34a"
                        strokeWidth="14"
                      />
                      {world.settlements.map((s) => (
                        <circle key={`rs_${s.id}`} cx={s.x} cy={s.y} r="38" fill="#34d399" />
                      ))}
                      <circle
                        cx={p.currentInteriorId ? p.exteriorReturnX : p.x}
                        cy={p.currentInteriorId ? p.exteriorReturnY : p.y}
                        r="58"
                        fill="#fbbf24"
                        stroke="#0c0e0d"
                        strokeWidth="14"
                      />
                      <text x="2000" y="115" textAnchor="middle" fill="#fca5a5" fontSize="95" fontWeight="700">
                        DESIERTO EXTERIOR · RADIACIÓN LETAL
                      </text>
                      <text x="2000" y="840" textAnchor="middle" fill="#fbbf24" fontSize="105" fontWeight="600">
                        ZONA ÁRIDA · RADIACIÓN CRECIENTE
                      </text>
                      <text x="2000" y="1360" textAnchor="middle" fill="#e7e1d3" fontSize="115" fontWeight="600">
                        VALLE CENTRAL · ZONA VERDE
                      </text>
                    </svg>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[#a7a092]">
                  <span>● Amarillo: Tú</span>
                  <span>■ Arena: Edificios</span>
                  <span>■ Azul: Vehículos</span>
                  <span>■ Verde: Bases y Refugios</span>
                  <span>● Rojo: Nidos</span>
                </div>
              </div>

              <div className="md:col-span-6">
                <h3 className="text-xs font-semibold text-[#d4a34a] mb-2">
                  Personas y Reputación Individual
                </h3>
                <div className="flex flex-col gap-2 max-h-96 overflow-y-auto pr-1">
                  {world.npcs.map((n) => (
                    <div
                      key={n.id}
                      className={`border p-2.5 flex items-center justify-between gap-2 text-xs ${
                        n.alive
                          ? 'border-[#2f332e] bg-[#1a1d1b]'
                          : 'border-[#3d2525] bg-[#1b1414] opacity-75'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-[#ede8dd]">
                          {n.name}{' '}
                          <span className="font-normal text-[#8f887a]">
                            · {FACTION_LABELS[n.faction].name}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#a7a092] mt-0.5">
                          {n.alive
                            ? `Estado: ${n.activity} · HP ${Math.round(n.hp)}/${n.maxHp} · ${world.zones[n.zoneId]?.name}`
                            : `Fallecido en ${world.zones[n.zoneId]?.name}`}
                        </div>
                      </div>
                      <div className="text-right font-mono-tabular shrink-0">
                        <div
                          className={
                            n.opinion >= 20
                              ? 'text-[#6ee7b7]'
                              : n.opinion <= -20
                                ? 'text-[#f87171]'
                                : 'text-[#d4a34a]'
                          }
                        >
                          {n.opinion > 0 ? `+${n.opinion}` : n.opinion}
                        </div>
                        <div className="text-[10px] text-[#8f887a]">
                          {getReputationLabel(n.opinion)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'asentamientos' && (
            <div className="flex flex-col gap-5">
              <form
                onSubmit={handleFoundOrSupport}
                className="border border-[#2f332e] bg-[#1a1d1b] p-4 flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
              >
                <div className="flex-1">
                  <label htmlFor="settlement-name" className="block text-xs text-[#a7a092] mb-1">
                    Fundar Refugio en tu zona actual (2 Chatarra) o mantener muros y generador existentes (1 Chatarra)
                  </label>
                  <input
                    id="settlement-name"
                    type="text"
                    value={settlementName}
                    onChange={(e) => setSettlementName(e.target.value)}
                    placeholder="Nombre del refugio..."
                    className="w-full px-3 py-2 bg-[#141715] border border-[#3a3e37] text-xs text-[#ede8dd] focus:outline-none focus:border-[#d4a34a]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#d4a34a] text-[#14120e] text-xs font-semibold hover:bg-[#e2b45d] cursor-pointer whitespace-nowrap"
                >
                  Fundar / Mantener
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {world.settlements.map((s) => (
                  <div
                    key={s.id}
                    className="border border-[#2f332e] bg-[#1a1d1b] p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-baseline justify-between">
                      <div>
                        <h4 className="font-semibold text-sm text-[#ede8dd]">
                          {s.name} ·{' '}
                          <span className="text-[#d4a34a]">
                            {getSettlementTierLabel(s.population)}
                          </span>
                        </h4>
                        <div className="text-[11px] text-[#8f887a]">
                          Fundado por {s.foundedBy} · {world.zones[s.zoneId]?.name}
                        </div>
                        {s.claimedBuildingName && (
                          <div className="text-[11px] text-[#6ee7b7] mt-0.5">
                            Base física: {s.claimedBuildingName} · Fortificación Nv.{s.fortificationLevel ?? 0}/4
                          </div>
                        )}
                      </div>
                      <span className="font-mono-tabular text-xs text-[#d4a34a]">
                        {s.population} hab.
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs font-mono-tabular border-y border-[#2a2d28] py-2">
                      <div>Comida: {s.foodStock}</div>
                      <div>Agua: {s.waterStock}</div>
                      <div>Energía: {s.powerLevel}%</div>
                      <div>Muros: {s.wallIntegrity}%</div>
                      <div>Defensa: {s.defense}</div>
                      <div>Moral: {s.morale}%</div>
                    </div>

                    {s.activeDilemma ? (
                      <div className="bg-[#141715] border border-[#3c3a2d] p-3 flex flex-col gap-2">
                        <div className="text-xs font-semibold text-[#d4a34a]">
                          {s.activeDilemma.speakerName} · {s.activeDilemma.speakerRole}
                        </div>
                        <p className="text-xs text-[#ded8ca] leading-relaxed">
                          “{s.activeDilemma.prompt}”
                        </p>
                        <div className="flex flex-col gap-1.5 mt-1">
                          {s.activeDilemma.options.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => handleDilemma(s.id, opt.id)}
                              className="text-left px-3 py-2 border border-[#373b35] bg-[#1c201d] hover:border-[#d4a34a] text-xs cursor-pointer"
                            >
                              <div className="font-semibold text-[#ede8dd]">{opt.label}</div>
                              <div className="text-[11px] text-[#9b9486]">{opt.effectText}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-[#8f887a]">
                        Sin peticiones urgentes esta hora. La comunidad opera de forma autónoma.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'mundo' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-6 flex flex-col gap-3">
                <div className="border border-[#3a3d36] bg-[#1a1d1b] p-3">
                  <div className="text-xs font-semibold text-[#d4a34a]">
                    {WORLD_STAGE_LABELS[world.stage].title}
                  </div>
                  <div className="text-xs text-[#c7c0b0] mt-0.5">
                    {WORLD_STAGE_LABELS[world.stage].focus}
                  </div>
                </div>

                <h3 className="text-xs font-semibold text-[#d4a34a]">
                  Estados del Mundo (Finales Emergentes)
                </h3>
                {(Object.keys(ENDING_LABELS) as EndingId[]).map((eid) => {
                  const pct = Math.round(world.endings[eid]);
                  const reached = world.reachedEndings.includes(eid);
                  return (
                    <div key={eid} className="border border-[#2f332e] bg-[#1a1d1b] p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#ede8dd]">
                          {ENDING_LABELS[eid].name}
                        </span>
                        <span className="font-mono-tabular text-[#d4a34a]">
                          {pct}% {reached ? '· Consolidado' : ''}
                        </span>
                      </div>
                      <div className="h-1.5 bg-[#262925] mt-1.5">
                        <div
                          className={`h-full ${eid === 'colapso' ? 'bg-[#c94a38]' : 'bg-[#d4a34a]'}`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-[#9b9486] mt-1">
                        {ENDING_LABELS[eid].desc}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="md:col-span-6 flex flex-col gap-4">
                <div>
                  <h3 className="text-xs font-semibold text-[#d4a34a] mb-2">
                    Crónica del Mundo
                  </h3>
                  <div className="border border-[#2f332e] bg-[#1a1d1b] p-3 max-h-56 overflow-y-auto flex flex-col gap-2">
                    {world.chronicle.slice(0, 18).map((entry) => (
                      <div
                        key={entry.id}
                        className="text-xs border-b border-[#262925] pb-1.5 last:border-none"
                      >
                        <span className="font-mono-tabular text-[#8f887a] mr-2">
                          D{entry.day} {String(entry.hour).padStart(2, '0')}h
                        </span>
                        <span className="text-[#ded8ca]">{entry.text}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-[#d4a34a] mb-2">
                    Legados Anteriores ({world.legacies.length})
                  </h3>
                  {world.legacies.length === 0 ? (
                    <p className="text-xs text-[#8f887a] border border-[#282b26] p-3">
                      Ningún superviviente controlado ha caído aún en esta línea temporal.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2 max-h-44 overflow-y-auto">
                      {world.legacies.map((leg) => (
                        <div
                          key={leg.id}
                          className="border border-[#2f332e] bg-[#1a1d1b] p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between font-semibold text-[#ede8dd]">
                            <span>{leg.characterName}</span>
                            <span className="text-[#d4a34a]">{leg.classification}</span>
                          </div>
                          <div className="text-[#a7a092] mt-0.5">
                            {leg.daysSurvived} días · {leg.causeOfDeath}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
