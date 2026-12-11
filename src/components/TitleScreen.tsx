import React, { useMemo, useState } from 'react';
import { PROFESSIONS, START_LOCATIONS, TRAITS } from '../game/data';
import { computeTraitBalance, type CharacterCreationConfig } from '../game/simulation';
import type { ProfessionId, TraitId, ZoneId } from '../game/types';

interface TitleScreenProps {
  hasSavedWorld: boolean;
  savedWorldSummary?: { day: number; legaciesCount: number; settlementsCount: number };
  onStartNewWorld: (config: CharacterCreationConfig) => void;
  onContinueSavedWorld: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedWorld,
  savedWorldSummary,
  onStartNewWorld,
  onContinueSavedWorld,
}) => {
  const [name, setName] = useState('Mateo Ríos');
  const [profession, setProfession] = useState<ProfessionId>('medico');
  const [traits, setTraits] = useState<TraitId[]>(['observador', 'asmatico']);
  const [startZone, setStartZone] = useState<ZoneId>('pueblo');
  const [formError, setFormError] = useState<string | null>(null);

  const traitBalance = useMemo(() => computeTraitBalance(traits), [traits]);
  const selectedProfession = PROFESSIONS.find((p) => p.id === profession) ?? PROFESSIONS[0];
  const selectedLocation =
    START_LOCATIONS.find((l) => l.id === startZone) ?? START_LOCATIONS[0];

  const toggleTrait = (id: TraitId) => {
    setFormError(null);
    setTraits((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Escribe un nombre para el superviviente.');
      return;
    }
    if (traitBalance > 2) {
      setFormError(
        'Exceso de rasgos positivos: añade algún rasgo negativo o quita uno positivo (máx. balance +2).'
      );
      return;
    }
    onStartNewWorld({
      name: name.trim(),
      profession,
      traits,
      startZone,
    });
  };

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between p-6 md:p-10 overflow-y-auto"
      style={{
        background:
          'linear-gradient(100deg, rgba(12,14,13,0.96) 0%, rgba(12,14,13,0.88) 56%, rgba(12,14,13,0.42) 100%)',
      }}
    >
      <div className="max-w-5xl w-full my-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left column: Emblem, Vision & Start CTA */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Custom SVG Title Emblem */}
          <div className="flex flex-col gap-2">
            <svg
              viewBox="0 0 360 66"
              className="w-72 md:w-80 h-auto"
              role="img"
              aria-label="APOCALIPSIS"
            >
              <rect x="0" y="6" width="6" height="52" fill="#d4a34a" />
              <text
                x="18"
                y="49"
                fill="#ede8dd"
                fontFamily="Oswald, sans-serif"
                fontWeight="700"
                fontSize="48"
                letterSpacing="4"
              >
                APOCALIPSIS
              </text>
              <line x1="18" y1="59" x2="340" y2="59" stroke="#524d43" strokeWidth="1.5" />
            </svg>
            <p className="text-sm text-[#c8c1b2] leading-relaxed max-w-md">
              No intentas ganar el apocalipsis. Intentas dejar una huella antes de que el mundo te olvide.
            </p>
          </div>

          {/* Core World Summary */}
          <div className="border border-[#333630] bg-[#151816]/90 p-4 flex flex-col gap-2 text-xs text-[#b5ae9e]">
            <div className="text-[#e6e2d8] font-semibold">
              Reglas de la Región
            </div>
            <p>
              El mundo evoluciona con o sin ti: las facciones actúan, la infección muta por entorno y tu muerte no termina la partida.
            </p>
          </div>

          {hasSavedWorld && savedWorldSummary && (
            <div className="border border-[#5c4a26] bg-[#1e1a12]/95 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs text-[#d4a34a]">
                <span className="font-semibold">Mundo Persistente Activo</span>
                <span className="font-mono-tabular">
                  Día {savedWorldSummary.day} · {savedWorldSummary.legaciesCount} legados
                </span>
              </div>
              <button
                type="button"
                onClick={onContinueSavedWorld}
                className="w-full py-2.5 px-4 bg-[#d4a34a] text-[#14120e] font-semibold text-sm hover:bg-[#e2b45d] transition-colors cursor-pointer"
              >
                Continuar Mundo Guardado
              </button>
            </div>
          )}

          {/* Primary Start CTA */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div>
              <label
                htmlFor="survivor-name"
                className="block text-xs text-[#a7a092] mb-1.5"
              >
                Nombre del superviviente
              </label>
              <input
                id="survivor-name"
                type="text"
                maxLength={26}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setFormError(null);
                }}
                className="w-full px-3.5 py-2.5 bg-[#191c1a] border border-[#3d4039] text-[#ede8dd] text-sm focus:outline-none focus:border-[#d4a34a]"
                placeholder="Ej. Elena Vargas"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs text-[#f87171]">
                {formError}
              </p>
            )}

            <button
              type="submit"
              data-start="true"
              className="w-full py-3 px-5 bg-[#c9624f] hover:bg-[#d9715d] text-[#fdfaf5] font-display tracking-wide text-lg uppercase transition-colors cursor-pointer"
            >
              Entrar al Mundo
            </button>
          </form>
        </div>

        {/* Right column: Character Creation (Profession, Traits, Start Location) */}
        <div className="lg:col-span-7 border border-[#2f332e] bg-[#141715]/95 p-5 flex flex-col gap-5">
          {/* Profession */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#d4a34a]">
                1. Profesión
              </span>
              <span className="text-xs text-[#a7a092]">
                {selectedProfession.name} · HP +{selectedProfession.bonusHp}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {PROFESSIONS.map((prof) => {
                const active = prof.id === profession;
                return (
                  <button
                    key={prof.id}
                    type="button"
                    onClick={() => setProfession(prof.id)}
                    className={`px-2.5 py-2 text-left text-xs border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2a2e28] border-[#d4a34a] text-[#ede8dd]'
                        : 'bg-[#1a1d1b] border-[#2c302b] text-[#a7a092] hover:text-[#e6e2d8]'
                    }`}
                  >
                    <div className="font-semibold truncate">{prof.name}</div>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-[#b5ae9e] leading-relaxed">
              {selectedProfession.description}
            </p>
          </div>

          {/* Traits */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#d4a34a]">
                2. Rasgos (Positivos y Negativos)
              </span>
              <span
                className={`text-xs font-mono-tabular ${
                  traitBalance > 2 ? 'text-[#f87171]' : 'text-[#a7a092]'
                }`}
              >
                Balance: {traitBalance > 0 ? `+${traitBalance}` : traitBalance} / +2 máx
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {TRAITS.map((tr) => {
                const active = traits.includes(tr.id);
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => toggleTrait(tr.id)}
                    title={tr.description}
                    className={`px-2.5 py-1.5 text-left text-xs border transition-colors cursor-pointer flex items-center justify-between gap-1 ${
                      active
                        ? tr.kind === 'positivo'
                          ? 'bg-[#1f2d24] border-[#6ee7b7] text-[#ecfdf5]'
                          : 'bg-[#2e1e1e] border-[#f87171] text-[#fef2f2]'
                        : 'bg-[#1a1d1b] border-[#2c302b] text-[#a7a092] hover:text-[#e6e2d8]'
                    }`}
                  >
                    <span className="truncate">{tr.name}</span>
                    <span className="font-mono-tabular shrink-0 opacity-80">
                      {tr.cost > 0 ? `+${tr.cost}` : tr.cost}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Starting Location */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#d4a34a]">
                3. Lugar de Inicio
              </span>
              <span className="text-xs text-[#a7a092]">
                {selectedLocation.dangerLabel}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {START_LOCATIONS.map((loc) => {
                const active = loc.id === startZone;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => setStartZone(loc.id)}
                    className={`px-2.5 py-2 text-left text-xs border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2a2e28] border-[#d4a34a] text-[#ede8dd]'
                        : 'bg-[#1a1d1b] border-[#2c302b] text-[#a7a092] hover:text-[#e6e2d8]'
                    }`}
                  >
                    <div className="font-semibold truncate">{loc.name}</div>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-[#b5ae9e]">{selectedLocation.subtitle}</p>
          </div>
        </div>
      </div>

      {/* Single flat borderless control hint line */}
      <div className="pt-4 text-xs text-[#8f887a] tracking-wide">
        WASD Mover · Shift Correr · C Sigilo · Espacio / Clic Atacar · Q Cambiar arma · E Interactuar · H Salud · J Cuaderno · Esc Pausa
      </div>
    </div>
  );
};
