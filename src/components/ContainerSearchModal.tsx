import React, { useEffect, useState } from 'react';
import { PackageSearch, X } from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  findContainerById,
  stepContainerSearch,
  takeAllFromContainer,
  takeItemFromContainer,
} from '../game/simulation';
import type { WorldState } from '../game/types';

interface ContainerSearchModalProps {
  world: WorldState;
  containerId: string;
  onClose: () => void;
  onWorldMutated: (bannerMsg?: string) => void;
}

export const ContainerSearchModal: React.FC<ContainerSearchModalProps> = ({
  world,
  containerId,
  onClose,
  onWorldMutated,
}) => {
  const [, setTick] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const c = findContainerById(world, containerId);
    if (!c) return;
    if (c.searched) return;

    const timer = window.setInterval(() => {
      const res = stepContainerSearch(world, containerId, 0.05);
      if (res.newlyRevealed.length > 0) {
        soundEngine.play('pickup');
      }
      if (res.discoveredClueTitle) {
        soundEngine.play('clue');
        setStatusMsg(`Pista descubierta: ${res.discoveredClueTitle}`);
        onWorldMutated(`Pista registrada: ${res.discoveredClueTitle}`);
      } else if (res.completed) {
        onWorldMutated();
      }
      setTick((t) => t + 1);
      if (res.completed) {
        window.clearInterval(timer);
      }
    }, 50);

    return () => window.clearInterval(timer);
  }, [world, containerId, onWorldMutated]);

  const container = findContainerById(world, containerId);
  if (!container) return null;

  const progressPct = Math.round((container.searchProgress ?? (container.searched ? 1 : 0)) * 100);
  const completed = Boolean(container.searched || progressPct >= 100);
  const revealedLimit = completed ? container.items.length : container.revealedCount ?? 0;
  const revealedItems = container.items.slice(0, revealedLimit);
  const unrevealedCount = Math.max(0, container.items.length - revealedLimit);
  const clue = container.clueId ? world.cluesCatalog[container.clueId] : null;

  const handleTakeOne = (itemId: string) => {
    const res = takeItemFromContainer(world, containerId, itemId);
    setStatusMsg(res.message);
    if (res.taken) {
      soundEngine.play('pickup');
      onWorldMutated(res.message);
    }
    setTick((t) => t + 1);
  };

  const handleTakeAll = () => {
    const res = takeAllFromContainer(world, containerId);
    setStatusMsg(res.message);
    if (res.items.length > 0) {
      soundEngine.play('pickup');
      onWorldMutated(res.message);
    }
    setTick((t) => t + 1);
    if (completed && container.items.length === 0) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 10, 9, 0.76)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`Registrando ${container.label}`}
    >
      <div className="w-full max-w-lg border border-[#3c4039] bg-[#141715] text-[#e6e2d8] p-5 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4 border-b border-[#2a2d28] pb-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#d4a34a]">
              <PackageSearch className="w-4 h-4" />
              <span>{completed ? 'Registro completado' : 'Registrando compartimentos...'}</span>
            </div>
            <h2 className="font-display text-2xl tracking-wide text-[#f2ede2] mt-0.5">
              {container.label}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar registro"
            className="w-9 h-9 border border-[#3a3e37] flex items-center justify-center text-[#b5ae9e] hover:text-white hover:border-[#d4a34a] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progressive Search Bar */}
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs font-mono-tabular text-[#a7a092]">
            <span>{completed ? 'Contenido inspeccionado' : 'Rebuscando entre objetos...'}</span>
            <span className="text-[#d4a34a] font-semibold">{progressPct}%</span>
          </div>
          <div className="h-2.5 bg-[#232624] overflow-hidden border border-[#2f332e]">
            <div
              className="h-full bg-[#d4a34a] transition-all duration-75"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {clue && completed && (
          <div className="border border-[#5c4a26] bg-[#211c12] p-3 text-xs">
            <div className="font-semibold text-[#fbbf24]">Documento / Pista: {clue.title}</div>
            <p className="text-[#ded8ca] mt-1 leading-relaxed">{clue.summary}</p>
          </div>
        )}

        {/* Discovered Items List */}
        <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
          {revealedItems.map((it) => (
            <div
              key={it.id}
              className="border border-[#343932] bg-[#1a1d1b] px-3 py-2 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#ede8dd] truncate">
                  {it.name} <span className="font-mono-tabular text-[#d4a34a]">×{it.quantity}</span>
                </div>
                <div className="text-[11px] text-[#9b9486] truncate">{it.description}</div>
              </div>
              <button
                type="button"
                onClick={() => handleTakeOne(it.id)}
                className="px-3 py-1.5 border border-[#4a4f46] bg-[#141715] hover:border-[#d4a34a] text-xs font-semibold text-[#ede8dd] cursor-pointer whitespace-nowrap shrink-0"
              >
                Tomar
              </button>
            </div>
          ))}

          {!completed &&
            Array.from({ length: unrevealedCount }).map((_, idx) => (
              <div
                key={`hidden-${idx}`}
                className="border border-dashed border-[#2d312c] bg-[#111412] px-3 py-2 text-xs text-[#6e6a60] font-mono-tabular"
              >
                Inspeccionando compartimento oculto...
              </div>
            ))}

          {completed && container.items.length === 0 && (
            <div className="border border-[#282b26] bg-[#111412] p-4 text-xs text-[#8f887a] text-center">
              No queda nada útil en este contenedor.
            </div>
          )}
        </div>

        {statusMsg && (
          <div className="text-xs text-[#e2b45d] font-mono-tabular">{statusMsg}</div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-[#2a2d28] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-[#3a3e37] bg-[#1a1d1b] hover:border-[#a7a092] text-xs font-semibold text-[#d6d0c2] cursor-pointer whitespace-nowrap"
          >
            {completed ? 'Cerrar' : 'Cancelar búsqueda'}
          </button>

          <button
            type="button"
            disabled={revealedItems.length === 0}
            onClick={handleTakeAll}
            className={`px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              revealedItems.length > 0
                ? 'bg-[#d4a34a] hover:bg-[#e2b45d] text-[#14120e] cursor-pointer'
                : 'bg-[#262925] text-[#5e5a52] cursor-not-allowed'
            }`}
          >
            Tomar todo ({revealedItems.length})
          </button>
        </div>
      </div>
    </div>
  );
};
