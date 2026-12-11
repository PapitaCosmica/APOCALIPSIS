import React, { useState } from 'react';
import { PROFESSIONS, START_LOCATIONS } from '../game/data';
import type { CharacterCreationConfig } from '../game/simulation';
import type { ProfessionId, WorldState, ZoneId } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onResetWorld: () => void;
  onReturnToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onResetWorld,
  onReturnToTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 10, 9, 0.8)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Juego en Pausa"
    >
      <div className="w-full max-w-sm border border-[#3c4039] bg-[#141715] p-6 flex flex-col gap-4">
        <h2 className="font-display text-2xl tracking-wide text-[#f2ede2]">Pausa</h2>
        <p className="text-xs text-[#a7a092]">
          No existe cargar partida: cada decisión queda grabada en este mundo.
        </p>

        <div className="flex flex-col gap-2 pt-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 bg-[#d4a34a] text-[#14120e] font-semibold text-sm hover:bg-[#e2b45d] cursor-pointer"
          >
            Reanudar
          </button>
          <button
            type="button"
            onClick={onReturnToTitle}
            className="w-full py-2.5 px-4 border border-[#3a3e37] text-[#e6e2d8] text-sm hover:border-[#d4a34a] cursor-pointer"
          >
            Volver al Título
          </button>
          <button
            type="button"
            onClick={onResetWorld}
            className="w-full py-2.5 px-4 border border-[#5c2b26] text-[#fca5a5] text-sm hover:bg-[#291513] cursor-pointer"
          >
            Reiniciar Nuevo Mundo
          </button>
        </div>
      </div>
    </div>
  );
};

interface LegacyDeathModalProps {
  world: WorldState;
  onReincarnate: (config: CharacterCreationConfig) => void;
  onResetWorld: () => void;
}

export const LegacyDeathModal: React.FC<LegacyDeathModalProps> = ({
  world,
  onReincarnate,
  onResetWorld,
}) => {
  const latestLegacy = world.legacies[0];
  const [nextName, setNextName] = useState('Sofía Méndez');
  const [profession, setProfession] = useState<ProfessionId>('estudiante');
  const [startZone, setStartZone] = useState<ZoneId>('pueblo');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onReincarnate({
      name: nextName.trim() || 'Superviviente',
      profession,
      traits: ['observador', 'cobarde'],
      startZone,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 overflow-y-auto"
      style={{ backgroundColor: 'rgba(8, 10, 9, 0.88)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Legado del Superviviente"
    >
      <div className="w-full max-w-2xl border border-[#4a3a35] bg-[#141715] p-6 flex flex-col gap-5">
        <div>
          <div className="text-xs font-mono-tabular text-[#c9624f]">
            EL MUNDO CONTINÚA · DÍA {world.day} ·{' '}
            {latestLegacy?.classification.toUpperCase()}
          </div>
          <h2 className="font-display text-3xl tracking-wide text-[#f2ede2] mt-1">
            {latestLegacy ? `${latestLegacy.characterName} ha caído` : 'Superviviente caído'}
          </h2>
          <p className="text-xs text-[#b5ae9e] mt-1">
            {latestLegacy?.causeOfDeath}. Su equipo, diario y las consecuencias de sus actos permanecen en la región.
          </p>
        </div>

        {latestLegacy && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-y border-[#2c302b] py-3 font-mono-tabular">
            <div>
              <div className="text-[11px] text-[#8f887a]">Sobrevivido</div>
              <div className="text-lg font-semibold text-[#ede8dd]">
                {latestLegacy.daysSurvived} d
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8f887a]">Descubrimientos</div>
              <div className="text-lg font-semibold text-[#d4a34a]">
                {latestLegacy.discoveriesCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8f887a]">Relaciones</div>
              <div className="text-lg font-semibold text-[#ede8dd]">
                {latestLegacy.relationshipsCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8f887a]">Asentamientos</div>
              <div className="text-lg font-semibold text-[#ede8dd]">
                {world.settlements.length}
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="text-xs font-semibold text-[#d4a34a]">
            Crear Nuevo Superviviente en este mismo mundo (hereda mundo, no poder)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="next-survivor-name" className="block text-xs text-[#a7a092] mb-1">
                Nombre
              </label>
              <input
                id="next-survivor-name"
                type="text"
                value={nextName}
                onChange={(e) => setNextName(e.target.value)}
                className="w-full px-3 py-2 bg-[#1a1d1b] border border-[#3a3e37] text-xs text-[#ede8dd] focus:outline-none focus:border-[#d4a34a]"
              />
            </div>

            <div>
              <label htmlFor="next-survivor-prof" className="block text-xs text-[#a7a092] mb-1">
                Profesión
              </label>
              <select
                id="next-survivor-prof"
                value={profession}
                onChange={(e) => setProfession(e.target.value as ProfessionId)}
                className="w-full px-3 py-2 bg-[#1a1d1b] border border-[#3a3e37] text-xs text-[#ede8dd] focus:outline-none focus:border-[#d4a34a]"
              >
                {PROFESSIONS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="next-survivor-zone" className="block text-xs text-[#a7a092] mb-1">
                Lugar de entrada
              </label>
              <select
                id="next-survivor-zone"
                value={startZone}
                onChange={(e) => setStartZone(e.target.value as ZoneId)}
                className="w-full px-3 py-2 bg-[#1a1d1b] border border-[#3a3e37] text-xs text-[#ede8dd] focus:outline-none focus:border-[#d4a34a]"
              >
                {START_LOCATIONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              data-start="true"
              className="px-5 py-2.5 bg-[#c9624f] hover:bg-[#d9715d] text-[#fdfaf5] font-semibold text-sm cursor-pointer"
            >
              Continuar la Historia
            </button>
            <button
              type="button"
              onClick={onResetWorld}
              className="px-4 py-2.5 border border-[#3a3e37] text-xs text-[#a7a092] hover:text-[#ede8dd] cursor-pointer"
            >
              Empezar un Mundo Nuevo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
