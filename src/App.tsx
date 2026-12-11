import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DialoguePanel } from './components/DialoguePanel';
import { ContainerSearchModal } from './components/ContainerSearchModal';
import { GameHUD } from './components/GameHUD';
import { HealthModal } from './components/HealthModal';
import { LegacyDeathModal, PauseModal } from './components/LegacyModal';
import { NotebookModal } from './components/NotebookModal';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import {
  createRenderPool,
  renderIsometricWorld,
  screenToWorld,
  spawnParticlesFromEvents,
  updatePoolAndProjectiles,
  type CameraState,
  type RenderablePool,
} from './game/renderer';
import { X } from 'lucide-react';
import {
  createStepEvents,
  createWorld,
  deserializeWorld,
  enterBuilding,
  enterOrExitVehicle,
  exitBuilding,
  findNearestInteractable,
  getZoneAt,
  reincarnateIntoWorld,
  repairInteriorGenerator,
  repairOrRefuelVehicle,
  serializeWorld,
  stepWorld,
  storeInVehicleTrunk,
  takeFromVehicleTrunk,
  useItemFromInventory,
  type CharacterCreationConfig,
  type NearbyInteractable,
  type StepEvents,
} from './game/simulation';
import type { GameScreenState, WorldState } from './game/types';

const STORAGE_KEY = 'apocalipsis_living_world_v4';

const DEFAULT_CONFIG: CharacterCreationConfig = {
  name: 'Mateo Ríos',
  profession: 'medico',
  traits: ['observador', 'asmatico'],
  startZone: 'pueblo',
};

function loadSavedWorld(): WorldState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return deserializeWorld(raw);
  } catch {
    return null;
  }
}

function saveWorldToStorage(world: WorldState): void {
  try {
    localStorage.setItem(STORAGE_KEY, serializeWorld(world));
  } catch {
    // Ignore storage quota issues silently
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<WorldState>(createWorld(DEFAULT_CONFIG));
  const poolRef = useRef<RenderablePool>(createRenderPool());
  const cameraRef = useRef<CameraState>({
    x: worldRef.current.player.x,
    y: worldRef.current.player.y,
    zoom: 1.45,
  });

  const keysHeldRef = useRef<Set<string>>(new Set());
  const crouchToggledRef = useRef(false);
  const attackJustPressedRef = useRef(false);
  const toggleWeaponJustPressedRef = useRef(false);

  const [savedSummary, setSavedSummary] = useState<{
    day: number;
    legaciesCount: number;
    settlementsCount: number;
  } | null>(() => {
    const saved = loadSavedWorld();
    if (!saved) return null;
    return {
      day: saved.day,
      legaciesCount: saved.legacies.length,
      settlementsCount: saved.settlements.length,
    };
  });

  const [gameState, setGameState] = useState<GameScreenState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'playing';
      }
    }
    return 'title';
  });

  const gameStateRef = useRef<GameScreenState>(gameState);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [healthOpen, setHealthOpen] = useState(false);
  const [dialogueNpcId, setDialogueNpcId] = useState<string | null>(null);
  const [trunkVehicleId, setTrunkVehicleId] = useState<string | null>(null);
  const [searchContainerId, setSearchContainerId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const bannerTimeoutRef = useRef<number | null>(null);

  const [, setHudTick] = useState(0);
  const [nearestInteractable, setNearestInteractable] =
    useState<NearbyInteractable | null>(null);
  const nearestRef = useRef<NearbyInteractable | null>(null);
  const stepEventsRef = useRef<StepEvents>(createStepEvents());

  const modalOpenRef = useRef(false);
  modalOpenRef.current =
    notebookOpen ||
    healthOpen ||
    dialogueNpcId !== null ||
    trunkVehicleId !== null ||
    searchContainerId !== null;

  const showBanner = useCallback((msg: string) => {
    setStatusBanner(msg);
    if (bannerTimeoutRef.current) {
      window.clearTimeout(bannerTimeoutRef.current);
    }
    bannerTimeoutRef.current = window.setTimeout(() => {
      setStatusBanner(null);
    }, 3400);
  }, []);

  useEffect(() => {
    gameStateRef.current = gameState;
    document.body.dataset.state = gameState;
  }, [gameState]);

  const blurActiveElement = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handleStartNewWorld = useCallback((config: CharacterCreationConfig) => {
    const fresh = createWorld(config, Math.floor(Date.now() % 10000000) || 20261210);
    worldRef.current = fresh;
    poolRef.current = createRenderPool();
    cameraRef.current = { x: fresh.player.x, y: fresh.player.y, zoom: 1.45 };
    crouchToggledRef.current = false;
    keysHeldRef.current.clear();
    setNotebookOpen(false);
    setHealthOpen(false);
    setDialogueNpcId(null);
    setSearchContainerId(null);
    saveWorldToStorage(fresh);
    setSavedSummary({
      day: fresh.day,
      legaciesCount: fresh.legacies.length,
      settlementsCount: fresh.settlements.length,
    });
    blurActiveElement();
    document.body.dataset.state = 'playing';
    setGameState('playing');
    setHudTick((t) => t + 1);
  }, []);

  const handleContinueSavedWorld = useCallback(() => {
    const saved = loadSavedWorld();
    if (!saved) return;
    worldRef.current = saved;
    poolRef.current = createRenderPool();
    cameraRef.current = { x: saved.player.x, y: saved.player.y, zoom: 1.45 };
    crouchToggledRef.current = saved.player.crouching;
    keysHeldRef.current.clear();
    setNotebookOpen(false);
    setHealthOpen(false);
    setDialogueNpcId(null);
    setSearchContainerId(null);
    blurActiveElement();
    if (!saved.player.alive) {
      document.body.dataset.state = 'gameover';
      setGameState('gameover');
    } else {
      document.body.dataset.state = 'playing';
      setGameState('playing');
    }
    setHudTick((t) => t + 1);
  }, []);

  const handleReincarnate = useCallback(
    (config: CharacterCreationConfig) => {
      const w = worldRef.current;
      reincarnateIntoWorld(w, config);
      cameraRef.current = { x: w.player.x, y: w.player.y, zoom: 1.45 };
      crouchToggledRef.current = false;
      keysHeldRef.current.clear();
      saveWorldToStorage(w);
      blurActiveElement();
      document.body.dataset.state = 'playing';
      setGameState('playing');
      showBanner(`${w.player.name} entra en la región.`);
      setHudTick((t) => t + 1);
    },
    [showBanner]
  );

  const handleInteract = useCallback(() => {
    const w = worldRef.current;
    if (!w.player.alive || gameStateRef.current !== 'playing') return;
    const nearest = findNearestInteractable(w);
    if (!nearest) return;

    if (nearest.kind === 'npc') {
      keysHeldRef.current.clear();
      setDialogueNpcId(nearest.id);
      return;
    }

    if (nearest.kind === 'door') {
      keysHeldRef.current.clear();
      if (nearest.id === '__EXIT__') {
        if (exitBuilding(w)) {
          cameraRef.current.x = w.player.x;
          cameraRef.current.y = w.player.y;
          soundEngine.play('step');
          showBanner('Saliste al exterior.');
        }
      } else {
        if (enterBuilding(w, nearest.id)) {
          cameraRef.current.x = w.player.x;
          cameraRef.current.y = w.player.y;
          soundEngine.play('step');
          const intObj = w.interiors[nearest.id];
          showBanner(`Entraste a: ${intObj?.name ?? 'Interior'}`);
        }
      }
      saveWorldToStorage(w);
      const nextNear = findNearestInteractable(w);
      nearestRef.current = nextNear;
      setNearestInteractable(nextNear);
      setHudTick((t) => t + 1);
      return;
    }

    if (nearest.kind === 'vehicle') {
      const msg = enterOrExitVehicle(w, nearest.id);
      if (msg) {
        soundEngine.play('pickup');
        showBanner(msg);
        saveWorldToStorage(w);
        const nextNear = findNearestInteractable(w);
      nearestRef.current = nextNear;
      setNearestInteractable(nextNear);
        setHudTick((t) => t + 1);
      }
      return;
    }

    if (nearest.kind === 'generator') {
      const msg = repairInteriorGenerator(w, nearest.id);
      soundEngine.play('pickup');
      showBanner(msg);
      saveWorldToStorage(w);
      const nextNear = findNearestInteractable(w);
      nearestRef.current = nextNear;
      setNearestInteractable(nextNear);
      setHudTick((t) => t + 1);
      return;
    }

    if (nearest.kind === 'container') {
      keysHeldRef.current.clear();
      setSearchContainerId(nearest.id);
    }
  }, [showBanner]);

  const handleRepairVehicle = useCallback(
    (vehicleId: string) => {
      const w = worldRef.current;
      const msg = repairOrRefuelVehicle(w, vehicleId);
      soundEngine.play('pickup');
      showBanner(msg);
      saveWorldToStorage(w);
      setHudTick((t) => t + 1);
    },
    [showBanner]
  );

  const handleUseItem = useCallback(
    (itemId: string) => {
      const w = worldRef.current;
      const msg = useItemFromInventory(w, itemId);
      if (msg) {
        soundEngine.play('pickup');
        showBanner(msg);
        saveWorldToStorage(w);
        setHudTick((t) => t + 1);
      }
    },
    [showBanner]
  );

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';

      if (gameStateRef.current === 'title') {
        if (!isTyping && (e.code === 'Enter' || e.code === 'Space')) {
          e.preventDefault();
          const startBtn = document.querySelector<HTMLButtonElement>('[data-start="true"]');
          startBtn?.click();
        }
        return;
      }

      if (e.code === 'Escape' || (e.code === 'KeyP' && !isTyping)) {
        e.preventDefault();
        if (searchContainerId) {
          setSearchContainerId(null);
          return;
        }
        if (trunkVehicleId) {
          setTrunkVehicleId(null);
          return;
        }
        if (dialogueNpcId) {
          setDialogueNpcId(null);
          return;
        }
        if (healthOpen) {
          setHealthOpen(false);
          return;
        }
        if (notebookOpen) {
          setNotebookOpen(false);
          return;
        }
        if (gameStateRef.current === 'playing') {
          keysHeldRef.current.clear();
          setGameState('paused');
        } else if (gameStateRef.current === 'paused') {
          setGameState('playing');
        }
        return;
      }

      if (gameStateRef.current !== 'playing' || isTyping) return;

      if (e.code === 'KeyH') {
        e.preventDefault();
        keysHeldRef.current.clear();
        setDialogueNpcId(null);
        setNotebookOpen(false);
        setSearchContainerId(null);
        setTrunkVehicleId(null);
        setHealthOpen((v) => !v);
        return;
      }

      if (e.code === 'KeyJ') {
        e.preventDefault();
        keysHeldRef.current.clear();
        setDialogueNpcId(null);
        setHealthOpen(false);
        setSearchContainerId(null);
        setTrunkVehicleId(null);
        setNotebookOpen((v) => !v);
        return;
      }

      if (e.code === 'KeyM') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (modalOpenRef.current) return;

      if (e.code === 'KeyE') {
        e.preventDefault();
        handleInteract();
        return;
      }

      if (e.code === 'KeyC') {
        e.preventDefault();
        crouchToggledRef.current = !crouchToggledRef.current;
        return;
      }

      if (e.code === 'KeyQ') {
        e.preventDefault();
        toggleWeaponJustPressedRef.current = true;
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          attackJustPressedRef.current = true;
        }
        return;
      }

      keysHeldRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
    };

    const clearInputs = () => {
      keysHeldRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', clearInputs);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', clearInputs);
    };
  }, [
    dialogueNpcId,
    healthOpen,
    notebookOpen,
    searchContainerId,
    trunkVehicleId,
    handleInteract,
    handleToggleMute,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const resize = () => {
      const dpr = 1;
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const TARGET_FRAME_MS = 1000 / 30;
    let rafId = 0;
    let idleSaveHandle: number | null = null;
    let lastTime = performance.now();
    let hudTimer = 0;
    let nearestTimer = 0;
    let autosaveTimer = 0;
    let renderedFrozenFrame = false;

    const scheduleIdleSave = (world: WorldState) => {
      if (idleSaveHandle !== null) return;
      const runSave = () => {
        idleSaveHandle = null;
        if (gameStateRef.current === 'playing' && keysHeldRef.current.size === 0) {
          saveWorldToStorage(world);
        }
      };
      if (typeof window.requestIdleCallback === 'function') {
        idleSaveHandle = window.requestIdleCallback(runSave, { timeout: 1200 });
      } else {
        idleSaveHandle = window.setTimeout(runSave, 0);
      }
    };

    const tick = (now: number) => {
      const elapsedMs = now - lastTime;
      if (elapsedMs < TARGET_FRAME_MS - 1.5) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      lastTime = now - (elapsedMs >= TARGET_FRAME_MS * 2 ? 0 : elapsedMs % TARGET_FRAME_MS);
      const dt = Math.min(Math.max(elapsedMs / 1000, 0), 0.05);
      const timeSec = now / 1000;
      const world = worldRef.current;
      const state = gameStateRef.current;

      if (state === 'title') {
        cameraRef.current.x = 1740 + Math.cos(timeSec * 0.14) * 7;
        cameraRef.current.y = 2006 + Math.sin(timeSec * 0.11) * 6;
        cameraRef.current.zoom = 1.3;
      } else if (state === 'playing' && !modalOpenRef.current) {
        const held = keysHeldRef.current;
        let sx = 0;
        let sy = 0;
        if (held.has('KeyW') || held.has('ArrowUp')) sy -= 1;
        if (held.has('KeyS') || held.has('ArrowDown')) sy += 1;
        if (held.has('KeyA') || held.has('ArrowLeft')) sx -= 1;
        if (held.has('KeyD') || held.has('ArrowRight')) sx += 1;

        const moveX = sx + sy;
        const moveY = sy - sx;

        const events = stepWorld(
          world,
          {
            moveX,
            moveY,
            sprint: held.has('ShiftLeft') || held.has('ShiftRight'),
            crouch: crouchToggledRef.current,
            attackJustPressed: attackJustPressedRef.current,
            toggleWeaponJustPressed: toggleWeaponJustPressedRef.current,
          },
          dt,
          stepEventsRef.current
        );
        attackJustPressedRef.current = false;
        toggleWeaponJustPressedRef.current = false;

        for (let i = 0; i < events.sfx.length; i++) {
          soundEngine.play(events.sfx[i]);
        }
        spawnParticlesFromEvents(poolRef.current, events);
        updatePoolAndProjectiles(poolRef.current, world, dt, (sfx) =>
          soundEngine.play(sfx)
        );

        const camLerp = Math.min(1, dt * 9);
        cameraRef.current.x += (world.player.x - cameraRef.current.x) * camLerp;
        cameraRef.current.y += (world.player.y - cameraRef.current.y) * camLerp;

        if (!world.player.alive) {
          saveWorldToStorage(world);
          setSavedSummary({
            day: world.day,
            legaciesCount: world.legacies.length,
            settlementsCount: world.settlements.length,
          });
          document.body.dataset.state = 'gameover';
          setGameState('gameover');
        }

        nearestTimer += dt;
        if (nearestTimer >= 0.2) {
          nearestTimer = 0;
          const nextNear = world.player.alive ? findNearestInteractable(world) : null;
          const prevNear = nearestRef.current;
          nearestRef.current = nextNear;
          if (
            prevNear?.id !== nextNear?.id ||
            prevNear?.kind !== nextNear?.kind ||
            prevNear?.label !== nextNear?.label
          ) {
            setNearestInteractable(nextNear);
          }
        }

        hudTimer += dt;
        if (hudTimer >= 0.45) {
          hudTimer = 0;
          setHudTick((t) => (t + 1) % 100000);
        }

        autosaveTimer += dt;
        if (autosaveTimer >= 14.0 && held.size === 0) {
          autosaveTimer = 0;
          scheduleIdleSave(world);
        }
      }

      const shouldAnimateCanvas =
        state === 'title' || (state === 'playing' && !modalOpenRef.current);

      if (shouldAnimateCanvas || !renderedFrozenFrame) {
        renderIsometricWorld(
          ctx,
          width,
          height,
          world,
          cameraRef.current,
          poolRef.current,
          timeSec,
          nearestRef.current
        );
        renderedFrozenFrame = !shouldAnimateCanvas;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (idleSaveHandle !== null) {
        if (typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(idleSaveHandle);
        } else {
          window.clearTimeout(idleSaveHandle);
        }
      }
      observer.disconnect();
    };
  }, []);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current !== 'playing' || modalOpenRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const { wx, wy } = screenToWorld(e.clientX, e.clientY, rect, cameraRef.current);
    const p = worldRef.current.player;
    const dx = wx - p.x;
    const dy = wy - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.1) {
      p.facingX = dx / d;
      p.facingY = dy / d;
    }
    attackJustPressedRef.current = true;
  };

  const handleCanvasWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current !== 'playing') return;
    const next = cameraRef.current.zoom - e.deltaY * 0.0012;
    cameraRef.current.zoom = Math.max(0.9, Math.min(2.2, next));
  };

  const world = worldRef.current;
  const currentZone = getZoneAt(world, world.player.x, world.player.y);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0c0e0d]">
      <canvas
        ref={canvasRef}
        data-testid="world-canvas"
        onClick={handleCanvasClick}
        onWheel={handleCanvasWheel}
        className="block w-full h-full pixelated cursor-crosshair"
      />

      {gameState === 'title' && (
        <TitleScreen
          hasSavedWorld={savedSummary !== null}
          savedWorldSummary={savedSummary ?? undefined}
          onStartNewWorld={handleStartNewWorld}
          onContinueSavedWorld={handleContinueSavedWorld}
        />
      )}

      {gameState === 'playing' && (
        <GameHUD
          world={world}
          zoneName={currentZone.name}
          zoneInfection={currentZone.infectionLevel}
          zoneRadiation={currentZone.radiationLevel}
          nearest={nearestInteractable}
          muted={muted}
          statusBanner={statusBanner}
          onToggleHealth={() => {
            keysHeldRef.current.clear();
            setDialogueNpcId(null);
            setNotebookOpen(false);
            setTrunkVehicleId(null);
            setSearchContainerId(null);
            setHealthOpen((v) => !v);
          }}
          onToggleNotebook={() => {
            keysHeldRef.current.clear();
            setDialogueNpcId(null);
            setHealthOpen(false);
            setTrunkVehicleId(null);
            setSearchContainerId(null);
            setNotebookOpen((v) => !v);
          }}
          onToggleMute={handleToggleMute}
          onTogglePause={() => setGameState('paused')}
          onInteract={handleInteract}
          onRepairVehicle={handleRepairVehicle}
          onOpenTrunk={(vehId) => {
            keysHeldRef.current.clear();
            setTrunkVehicleId(vehId);
          }}
          onUseItem={handleUseItem}
          onToggleWeapon={() => {
            toggleWeaponJustPressedRef.current = true;
          }}
        />
      )}

      {gameState === 'playing' && trunkVehicleId && (() => {
        const veh = world.vehicles.find((v) => v.id === trunkVehicleId);
        if (!veh) return null;
        return (
          <div
            className="fixed inset-0 z-30 flex items-center justify-center p-4"
            style={{ backgroundColor: 'rgba(8, 10, 9, 0.75)' }}
            role="dialog"
            aria-modal="true"
            aria-label={`Maletero de ${veh.name}`}
          >
            <div className="w-full max-w-xl border border-[#3c4039] bg-[#141715] text-[#e6e2d8] p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-[#2c302b] pb-3">
                <div>
                  <h2 className="font-display text-xl tracking-wide text-[#f2ede2]">
                    Maletero · {veh.name}
                  </h2>
                  <p className="text-xs font-mono-tabular text-[#a7a092]">
                    Combustible {Math.round(veh.fuel)}% · Estado {Math.round(veh.condition)}%
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTrunkVehicleId(null)}
                  aria-label="Cerrar maletero"
                  className="w-8 h-8 border border-[#3a3e37] flex items-center justify-center text-[#b5ae9e] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-semibold text-[#d4a34a] mb-2">
                    En el maletero ({veh.trunkItems.length})
                  </div>
                  {veh.trunkItems.length === 0 ? (
                    <p className="text-xs text-[#8f887a] border border-[#282b26] p-3">
                      Maletero vacío.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {veh.trunkItems.map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => {
                            const msg = takeFromVehicleTrunk(world, veh.id, it.id, 1);
                            if (msg) {
                              soundEngine.play('pickup');
                              showBanner(msg);
                              saveWorldToStorage(world);
                              setHudTick((t) => t + 1);
                            }
                          }}
                          className="text-left px-3 py-2 border border-[#343932] bg-[#1a1d1b] hover:border-[#d4a34a] text-xs flex justify-between cursor-pointer"
                        >
                          <span>{it.name}</span>
                          <span className="font-mono-tabular text-[#d4a34a]">×{it.quantity} · Tomar</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-xs font-semibold text-[#d4a34a] mb-2">
                    Tu mochila ({world.player.inventory.length})
                  </div>
                  {world.player.inventory.length === 0 ? (
                    <p className="text-xs text-[#8f887a] border border-[#282b26] p-3">
                      Mochila vacía.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto">
                      {world.player.inventory.map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => {
                            const msg = storeInVehicleTrunk(world, veh.id, it.id, 1);
                            if (msg) {
                              soundEngine.play('pickup');
                              showBanner(msg);
                              saveWorldToStorage(world);
                              setHudTick((t) => t + 1);
                            }
                          }}
                          className="text-left px-3 py-2 border border-[#2f332e] bg-[#1a1d1b] hover:border-[#d4a34a] text-xs flex justify-between cursor-pointer"
                        >
                          <span>{it.name}</span>
                          <span className="font-mono-tabular text-[#a7a092]">×{it.quantity} · Guardar</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {gameState === 'playing' && searchContainerId && (
        <ContainerSearchModal
          world={world}
          containerId={searchContainerId}
          onClose={() => {
            saveWorldToStorage(world);
            setSearchContainerId(null);
            setHudTick((t) => t + 1);
          }}
          onWorldMutated={(msg) => {
            saveWorldToStorage(world);
            if (msg) showBanner(msg);
            setHudTick((t) => t + 1);
          }}
        />
      )}

      {gameState === 'playing' && healthOpen && (
        <HealthModal
          world={world}
          onClose={() => setHealthOpen(false)}
          onWorldMutated={(msg) => {
            saveWorldToStorage(world);
            if (msg) showBanner(msg);
            setHudTick((t) => t + 1);
          }}
        />
      )}

      {gameState === 'playing' && dialogueNpcId && (
        <DialoguePanel
          world={world}
          npcId={dialogueNpcId}
          onClose={() => setDialogueNpcId(null)}
          onWorldMutated={(msg) => {
            saveWorldToStorage(world);
            if (msg) showBanner(msg);
            setHudTick((t) => t + 1);
          }}
        />
      )}

      {gameState === 'playing' && notebookOpen && (
        <NotebookModal
          world={world}
          onClose={() => setNotebookOpen(false)}
          onUseItem={handleUseItem}
          onWorldMutated={(msg) => {
            saveWorldToStorage(world);
            if (msg) showBanner(msg);
            setHudTick((t) => t + 1);
          }}
        />
      )}

      {gameState === 'paused' && (
        <PauseModal
          onResume={() => setGameState('playing')}
          onReturnToTitle={() => setGameState('title')}
          onResetWorld={() => {
            localStorage.removeItem(STORAGE_KEY);
            setSavedSummary(null);
            setGameState('title');
          }}
        />
      )}

      {gameState === 'gameover' && (
        <LegacyDeathModal
          world={world}
          onReincarnate={handleReincarnate}
          onResetWorld={() => {
            localStorage.removeItem(STORAGE_KEY);
            setSavedSummary(null);
            setGameState('title');
          }}
        />
      )}
    </main>
  );
}
