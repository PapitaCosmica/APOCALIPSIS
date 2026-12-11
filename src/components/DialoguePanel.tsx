import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Package, X } from 'lucide-react';
import { FACTION_LABELS, ITEM_TEMPLATES } from '../game/data';
import {
  addChronicle,
  addInventoryItem,
  askNpcForRumor,
  clamp,
  executeRpgDialogueTopic,
  executeSpecialDialogueOption,
  getItemCount,
  getNpcGreetingAndReaction,
  getReputationLabel,
  getSpecialDialogueOptions,
  giveItemToNpc,
  shareKnowledgeWithNpc,
} from '../game/simulation';
import type { WorldState } from '../game/types';

interface DialoguePanelProps {
  world: WorldState;
  npcId: string;
  onClose: () => void;
  onWorldMutated: (bannerMsg?: string) => void;
}

interface DialogueEntry {
  speaker: 'npc' | 'player' | 'system';
  text: string;
}

const ALIGNMENT_LABELS: Record<string, string> = {
  altruista: 'Altruista',
  pragmatico: 'Pragmático',
  egoista: 'Egoísta',
  cruel: 'Cruel',
};

export const DialoguePanel: React.FC<DialoguePanelProps> = ({
  world,
  npcId,
  onClose,
  onWorldMutated,
}) => {
  const npc = world.npcs.find((n) => n.id === npcId);
  const [transcript, setTranscript] = useState<DialogueEntry[]>(() =>
    npc ? [{ speaker: 'npc', text: getNpcGreetingAndReaction(world, npc) }] : []
  );
  const [showTrade, setShowTrade] = useState(false);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!npc) return;
    setTranscript([{ speaker: 'npc', text: getNpcGreetingAndReaction(world, npc) }]);
    setShowTrade(false);
  }, [npcId]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [transcript.length]);

  if (!npc) return null;

  const faction = FACTION_LABELS[npc.faction];
  const repLabel = getReputationLabel(npc.opinion);
  const desiredItemName = npc.wantsItemId ? ITEM_TEMPLATES[npc.wantsItemId]?.name : null;
  const offerItemName = npc.offerItemId ? ITEM_TEMPLATES[npc.offerItemId]?.name : null;
  const specialOptions = getSpecialDialogueOptions(world, npc);
  const bandageQty = getItemCount(world.player.inventory, 'vendaje');
  const hasCharisma = world.player.traits.includes('carismatico');

  const canSeeImmunityDilemma =
    npc.isImmune &&
    (npc.immunityKnown || world.player.knownFactIds.includes('fact_inmune_mateo'));

  const appendLines = (...entries: DialogueEntry[]) => {
    setTranscript((prev) => [...prev.slice(-14), ...entries]);
  };

  const handleTopic = (
    playerPrompt: string,
    topicId: 'who' | 'region' | 'persuade' | 'intimidate' | 'medical_aid'
  ) => {
    const res = executeRpgDialogueTopic(world, npc.id, topicId);
    const entries: DialogueEntry[] = [
      { speaker: 'player', text: playerPrompt },
      { speaker: 'npc', text: res.npcReply },
    ];
    if (res.outcomeNote) {
      entries.push({ speaker: 'system', text: res.outcomeNote });
    }
    appendLines(...entries);
    onWorldMutated(res.outcomeNote);
  };

  const handleKnowledge = () => {
    const res = shareKnowledgeWithNpc(world, npc.id);
    appendLines(
      { speaker: 'player', text: '¿Qué información valiosa tienes sobre la región?' },
      { speaker: 'npc', text: res.message }
    );
    onWorldMutated(res.learnedFact ? `Conocimiento: ${res.learnedFact.title}` : undefined);
  };

  const handleRumor = () => {
    const rumor = askNpcForRumor(world, npc.id);
    if (!rumor) {
      appendLines(
        { speaker: 'player', text: '¿Has oído algún rumor reciente por los caminos?' },
        { speaker: 'npc', text: 'Nada fiable últimamente; solo silencio y estática.' }
      );
      return;
    }
    appendLines(
      { speaker: 'player', text: '¿Has oído algún rumor reciente por los caminos?' },
      { speaker: 'npc', text: `Se comenta esto (sin verificar): "${rumor.text}"` },
      { speaker: 'system', text: '[Rumor anotado en el Cuaderno de Campo]' }
    );
    onWorldMutated('Rumor anotado en el Cuaderno.');
  };

  const handleSpecial = (optId: string, label: string) => {
    const msg = executeSpecialDialogueOption(world, npc.id, optId);
    appendLines(
      { speaker: 'player', text: label },
      { speaker: 'system', text: msg }
    );
    onWorldMutated(msg);
  };

  const handleGiveItem = (itemId: string, itemName: string) => {
    const msg = giveItemToNpc(world, npc.id, itemId);
    appendLines(
      { speaker: 'player', text: `Toma este suministro: ${itemName}.` },
      { speaker: 'system', text: msg }
    );
    onWorldMutated(msg);
  };

  const handleImmuneChoice = (protect: boolean) => {
    if (protect) {
      npc.opinion = clamp(npc.opinion + 25, -100, 100);
      npc.trustMemory = 'Prometiste ocultar su inmunidad de las facciones.';
      world.endings.evolutivo = clamp(world.endings.evolutivo + 12, 0, 100);
      world.player.npcHelpedCount += 1;
      addChronicle(world, 'personal', `${world.player.name} juró proteger a ${npc.name}.`);
      const msg = `${npc.name} confía en ti (+25 Reputación · Impulsa Adaptación).`;
      appendLines(
        { speaker: 'player', text: 'Tu secreto está a salvo conmigo. Nadie te entregará.' },
        { speaker: 'npc', text: 'Gracias... si las facciones lo descubren, no me dejarán con vida.' },
        { speaker: 'system', text: msg }
      );
      onWorldMutated(msg);
    } else {
      npc.opinion = clamp(npc.opinion - 60, -100, 100);
      npc.hostileToPlayer = true;
      npc.trustMemory = 'Traicionaste su confianza para extraer una muestra.';
      world.player.npcHarmedCount += 1;
      addInventoryItem(world.player.inventory, ITEM_TEMPLATES.muestra_sangre, 1);
      world.endings.cientifico = clamp(world.endings.cientifico + 10, 0, 100);
      world.endings.colapso = clamp(world.endings.colapso + 4, 0, 100);
      addChronicle(
        world,
        'personal',
        `${world.player.name} extrajo por la fuerza una muestra biológica de ${npc.name}.`
      );
      const msg = `Obtuviste Muestra biológica inmune. ${npc.name} ahora es hostil.`;
      appendLines(
        { speaker: 'player', text: 'Lo siento, esa sangre puede salvar a cientos. No te muevas.' },
        { speaker: 'npc', text: '¡Maldito seas! ¡Me vendiste igual que los del laboratorio!' },
        { speaker: 'system', text: msg }
      );
      onWorldMutated(msg);
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 overflow-y-auto"
      style={{ backgroundColor: 'rgba(8, 10, 9, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`Conversación con ${npc.name}`}
    >
      <div className="w-full max-w-3xl border border-[#3c4039] bg-[#141715] text-[#e6e2d8] p-5 md:p-6 flex flex-col gap-4">
        {/* Header with Faction Crest Portrait */}
        <div className="flex items-start justify-between gap-4 border-b border-[#2a2d28] pb-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <svg
              viewBox="0 0 56 56"
              className="w-14 h-14 border border-[#3a3e37] bg-[#101311] shrink-0"
              aria-hidden="true"
            >
              <rect x="0" y="0" width="56" height="56" fill="#101311" />
              <circle cx="28" cy="21" r="10" fill={faction.color} opacity="0.85" />
              <path d="M12 52 C12 37 44 37 44 52 Z" fill={faction.color} opacity="0.7" />
              <rect x="2" y="2" width="52" height="52" fill="none" stroke={faction.color} strokeOpacity="0.4" />
            </svg>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#a7a092]">
                <span style={{ color: faction.color }} className="font-semibold">
                  {faction.name}
                </span>
                <span aria-hidden="true">·</span>
                <span>{npc.role}</span>
                <span aria-hidden="true">·</span>
                <span>Moral: {ALIGNMENT_LABELS[npc.alignment]}</span>
                {npc.isProcedural && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#d4a34a]">Superviviente errante</span>
                  </>
                )}
              </div>
              <h2 className="font-display text-2xl tracking-wide text-[#f2ede2] mt-0.5 truncate">
                {npc.name}
              </h2>
              <div className="text-[11px] font-mono-tabular text-[#9b9486] mt-0.5">
                Actitud: <span className="text-[#d4a34a] font-semibold">{npc.opinion > 0 ? `+${npc.opinion}` : npc.opinion} ({repLabel})</span>
                {' · '}Salud {Math.round(npc.hp)}/{npc.maxHp}
                {' · '}Memoria: {npc.trustMemory}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar diálogo"
            className="w-9 h-9 border border-[#3a3e37] flex items-center justify-center text-[#b5ae9e] hover:text-[#ffffff] hover:border-[#d4a34a] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Compact NPC Needs Strip */}
        <div className="grid grid-cols-5 gap-2 text-[11px] font-mono-tabular bg-[#101311] border border-[#282b26] px-3 py-2">
          <div>
            <span className="text-[#8f887a]">Saciedad </span>
            <span className="text-[#d6d0c2]">{Math.round(100 - npc.needs.hunger)}%</span>
          </div>
          <div>
            <span className="text-[#8f887a]">Hidrat. </span>
            <span className="text-[#d6d0c2]">{Math.round(100 - npc.needs.thirst)}%</span>
          </div>
          <div>
            <span className="text-[#8f887a]">Descanso </span>
            <span className="text-[#d6d0c2]">{Math.round(100 - npc.needs.fatigue)}%</span>
          </div>
          <div>
            <span className="text-[#8f887a]">Seguridad </span>
            <span className="text-[#d6d0c2]">{Math.round(npc.needs.security)}%</span>
          </div>
          <div>
            <span className="text-[#8f887a]">Mental </span>
            <span className="text-[#d6d0c2]">{Math.round(npc.needs.mental)}%</span>
          </div>
        </div>

        {/* Fallout / Elder Scrolls Transcript Log */}
        <div className="bg-[#181b19] border border-[#2d312c] p-3.5 max-h-52 overflow-y-auto flex flex-col gap-2.5">
          {transcript.map((entry, i) => (
            <div
              key={i}
              className={`text-xs leading-relaxed ${
                entry.speaker === 'player'
                  ? 'text-[#d4a34a] pl-3 border-l border-[#5c4a26]'
                  : entry.speaker === 'system'
                    ? 'font-mono-tabular text-[#6ee7b7]'
                    : 'text-[#ede8dd]'
              }`}
            >
              {entry.speaker === 'player' && (
                <span className="font-semibold mr-1.5">{world.player.name}:</span>
              )}
              {entry.speaker === 'npc' && (
                <span className="font-semibold mr-1.5" style={{ color: faction.color }}>
                  {npc.name}:
                </span>
              )}
              <span>{entry.text}</span>
            </div>
          ))}
          <div ref={logEndRef} />
        </div>

        {/* Interactive RPG Topic Choices */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] text-[#a7a092]">
            <span className="flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#d4a34a]" />
              Temas de conversación
            </span>
            <button
              type="button"
              onClick={() => setShowTrade((v) => !v)}
              className="flex items-center gap-1.5 text-[#d4a34a] hover:text-[#f3e8c8] font-semibold cursor-pointer"
            >
              <Package className="w-3.5 h-3.5" />
              <span>{showTrade ? 'Ocultar trueque' : 'Abrir trueque y suministros'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => handleTopic('¿Quién eres y qué buscas en esta zona?', 'who')}
              className="text-left px-3 py-2 border border-[#343932] bg-[#1a1d1b] hover:border-[#d4a34a] text-xs text-[#ede8dd] cursor-pointer"
            >
              1. ¿Quién eres y cuál es tu historia?
            </button>

            <button
              type="button"
              onClick={() => handleTopic('¿Cómo ves la situación de este sector?', 'region')}
              className="text-left px-3 py-2 border border-[#343932] bg-[#1a1d1b] hover:border-[#d4a34a] text-xs text-[#ede8dd] cursor-pointer"
            >
              2. ¿Cómo ves esta zona y el mundo?
            </button>

            <button
              type="button"
              onClick={handleKnowledge}
              className="text-left px-3 py-2 border border-[#5c4a26] bg-[#211d14] hover:border-[#d4a34a] text-xs text-[#f3e8c8] cursor-pointer"
            >
              3. Intercambiar información útil
            </button>

            <button
              type="button"
              onClick={handleRumor}
              className="text-left px-3 py-2 border border-[#343932] bg-[#1a1d1b] hover:border-[#d4a34a] text-xs text-[#ede8dd] cursor-pointer"
            >
              4. Preguntar por rumores locales
            </button>

            <button
              type="button"
              onClick={() =>
                handleTopic('Deberíamos cooperar; juntos sobreviviremos más tiempo.', 'persuade')
              }
              className="text-left px-3 py-2 border border-[#3e4a44] bg-[#17201c] hover:border-[#6ee7b7] text-xs text-[#ede8dd] cursor-pointer"
            >
              <span className="font-mono-tabular text-[#6ee7b7] mr-1.5">
                {hasCharisma ? '[Carisma]' : '[Persuasión]'}
              </span>
              Convencer de colaborar
            </button>

            <button
              type="button"
              onClick={() =>
                handleTopic('Dame lo que llevas encima si no quieres problemas.', 'intimidate')
              }
              className="text-left px-3 py-2 border border-[#4a3535] bg-[#201616] hover:border-[#f87171] text-xs text-[#ede8dd] cursor-pointer"
            >
              <span className="font-mono-tabular text-[#f87171] mr-1.5">[Intimidación]</span>
              Exigir suministros
            </button>

            {(npc.hp < npc.maxHp || world.player.profession === 'medico') && (
              <button
                type="button"
                onClick={() =>
                  handleTopic('Déjame revisar y vendar tus heridas.', 'medical_aid')
                }
                className="text-left px-3 py-2 border border-[#3e4a44] bg-[#17211d] hover:border-[#6ee7b7] text-xs text-[#ede8dd] cursor-pointer sm:col-span-2"
              >
                <span className="font-mono-tabular text-[#6ee7b7] mr-1.5">
                  [Auxilio médico · {bandageQty} vendas]
                </span>
                Curar heridas de {npc.name}
              </button>
            )}
          </div>

          {specialOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSpecial(opt.id, opt.label)}
              className="text-left px-3 py-2 border border-[#3e4a44] bg-[#17211d] hover:border-[#6ee7b7] text-xs cursor-pointer"
            >
              <span className="font-mono-tabular font-semibold text-[#6ee7b7] mr-2">
                {opt.tag}
              </span>
              <span className="text-[#ede8dd] font-semibold">{opt.label}</span>
            </button>
          ))}

          {canSeeImmunityDilemma && (
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleImmuneChoice(true)}
                className="px-3.5 py-2 border border-[#67e8f9] text-[#cffafe] text-xs font-semibold hover:bg-[#16282b] cursor-pointer"
              >
                Proteger su secreto (Inmunidad)
              </button>
              <button
                type="button"
                onClick={() => handleImmuneChoice(false)}
                className="px-3.5 py-2 border border-[#ef4444] text-[#fecaca] text-xs font-semibold hover:bg-[#2b1515] cursor-pointer"
              >
                Extraer muestra biológica por la fuerza
              </button>
            </div>
          )}
        </div>

        {/* Gift / Trade Items Drawer */}
        {showTrade && (
          <div className="border-t border-[#2a2d28] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#a7a092] mb-2">
              <span>Entregar o intercambiar suministros</span>
              {desiredItemName && offerItemName && (
                <span>
                  Busca: <strong className="text-[#ede8dd]">{desiredItemName}</strong> → Ofrece{' '}
                  <strong className="text-[#d4a34a]">{offerItemName}</strong>
                </span>
              )}
            </div>

            {world.player.inventory.length === 0 ? (
              <p className="text-xs text-[#7c766a]">Tu mochila está vacía.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                {world.player.inventory.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleGiveItem(item.id, item.name)}
                    className={`px-2.5 py-1.5 border text-xs font-mono-tabular cursor-pointer transition-colors ${
                      item.id === npc.wantsItemId
                        ? 'border-[#d4a34a] bg-[#262015] text-[#f3e8c8]'
                        : 'border-[#353933] bg-[#1a1d1b] text-[#c7c0b0] hover:border-[#6e6a60]'
                    }`}
                  >
                    Dar {item.name} ({item.quantity})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
