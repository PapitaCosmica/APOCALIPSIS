import {
  getActorSprite,
  getPropSprite,
  getTileSprite,
  getVehicleSprite,
  TILE_H,
  TILE_W,
} from './pixelSprites';
import {
  applyDamageToEnemy,
  chunkKeyNum,
  clamp,
  damageNpc,
  damagePlayer,
  dist,
  findNearestInteractable,
  getPerimeterRadiation,
  getPlayerCombatStats,
  isWalkableAt,
  tileAt,
  type NearbyInteractable,
  type StepEvents,
} from './simulation';
import type {
  BuildingStyle,
  EnemyEntity,
  NpcEntity,
  Particle,
  Projectile,
  PropType,
  TileData,
  WorldState,
} from './types';
import {
  CHUNK_SHIFT,
  CHUNK_SIZE,
  getChunkAtCoords,
  getChunkRevision,
} from './worldGen';

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export interface RenderablePool {
  particles: Particle[];
  particleCursor: number;
  projectiles: Projectile[];
}

const HALF_TILE_W = TILE_W / 2;
const HALF_TILE_H = TILE_H / 2;

const sharedProjectileEvents: StepEvents = {
  sfx: [],
  particleBursts: [],
  spawnedProjectiles: [],
};

const enum RenderKind {
  Prop = 0,
  Settlement = 1,
  Vehicle = 2,
  Npc = 3,
  Enemy = 4,
  Player = 5,
}

interface RenderEntry {
  kind: RenderKind;
  depth: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  prop: PropType;
  buildingStyle: BuildingStyle | undefined;
  flags: number; // bit 0: highlighted, bit 1: lootedOrFixed
  label: string | null;
  vehicleIndex: number;
  npcRef: NpcEntity | null;
  enemyRef: EnemyEntity | null;
}

const RENDER_POOL: RenderEntry[] = Array.from({ length: 1400 }, () => ({
  kind: RenderKind.Prop,
  depth: 0,
  sx: 0,
  sy: 0,
  tx: 0,
  ty: 0,
  prop: 'none',
  buildingStyle: undefined,
  flags: 0,
  label: null,
  vehicleIndex: -1,
  npcRef: null,
  enemyRef: null,
}));

function acquireRenderEntry(index: number): RenderEntry {
  if (index < RENDER_POOL.length) {
    return RENDER_POOL[index];
  }
  const extra: RenderEntry = {
    kind: RenderKind.Prop,
    depth: 0,
    sx: 0,
    sy: 0,
    tx: 0,
    ty: 0,
    prop: 'none',
    buildingStyle: undefined,
    flags: 0,
    label: null,
    vehicleIndex: -1,
    npcRef: null,
    enemyRef: null,
  };
  RENDER_POOL.push(extra);
  return extra;
}

function sortRenderPool(left: number, right: number): void {
  if (right - left <= 16) {
    for (let i = left + 1; i <= right; i++) {
      const cur = RENDER_POOL[i];
      const curDepth = cur.depth;
      let j = i - 1;
      while (j >= left && RENDER_POOL[j].depth > curDepth) {
        RENDER_POOL[j + 1] = RENDER_POOL[j];
        j--;
      }
      RENDER_POOL[j + 1] = cur;
    }
    return;
  }

  const pivotDepth = RENDER_POOL[(left + right) >> 1].depth;
  let i = left;
  let j = right;
  while (i <= j) {
    while (RENDER_POOL[i].depth < pivotDepth) i++;
    while (RENDER_POOL[j].depth > pivotDepth) j--;
    if (i <= j) {
      const tmp = RENDER_POOL[i];
      RENDER_POOL[i] = RENDER_POOL[j];
      RENDER_POOL[j] = tmp;
      i++;
      j--;
    }
  }
  if (left < j) sortRenderPool(left, j);
  if (i < right) sortRenderPool(i, right);
}

const textWidthCache = new Map<string, number>();
function getCachedTextWidth(ctx: CanvasRenderingContext2D, text: string): number {
  let w = textWidthCache.get(text);
  if (w === undefined) {
    if (textWidthCache.size > 512) textWidthCache.clear();
    w = ctx.measureText(text).width;
    textWidthCache.set(text, w);
  }
  return w;
}

const BAKED_CHUNK_W = CHUNK_SIZE * TILE_W; // 16 * 64 = 1024
const BAKED_CHUNK_H = CHUNK_SIZE * TILE_H + 8; // 16 * 32 + 8 = 520
const BAKED_ORIGIN_X = BAKED_CHUNK_W / 2; // 512
const BAKED_ORIGIN_Y = HALF_TILE_H; // 16

interface BakedChunk {
  seed: number;
  rev: number;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  propIndices: number[];
}

const BAKED_CHUNK_CACHE = new WeakMap<TileData[], BakedChunk>();

function getOrBakeChunk(
  chunk: TileData[],
  seed: number,
  cx: number,
  cy: number
): BakedChunk | null {
  const rev = getChunkRevision(chunk);
  let baked = BAKED_CHUNK_CACHE.get(chunk);
  if (baked && baked.rev === rev && baked.seed === seed) {
    return baked;
  }

  if (!baked) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = BAKED_CHUNK_W;
    canvas.height = BAKED_CHUNK_H;
    const cctx = canvas.getContext('2d');
    if (!cctx) return null;
    cctx.imageSmoothingEnabled = false;
    baked = {
      seed,
      rev: -1,
      canvas,
      ctx: cctx,
      propIndices: [],
    };
    BAKED_CHUNK_CACHE.set(chunk, baked);
  }

  const bctx = baked.ctx;
  bctx.clearRect(0, 0, BAKED_CHUNK_W, BAKED_CHUNK_H);
  baked.propIndices.length = 0;

  const startX = cx << CHUNK_SHIFT;
  const startY = cy << CHUNK_SHIFT;

  for (let ly = 0; ly < CHUNK_SIZE; ly++) {
    const wy = startY + ly;
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const idx = ly * CHUNK_SIZE + lx;
      const tile = chunk[idx];
      if (!tile) continue;
      const wx = startX + lx;
      const variant = ((((wx * 7 + wy * 13) % 3) + 3) % 3);
      const sprite = getTileSprite(tile.terrain, variant);
      const drawX = BAKED_ORIGIN_X + (lx - ly) * HALF_TILE_W - HALF_TILE_W;
      const drawY = BAKED_ORIGIN_Y + (lx + ly) * HALF_TILE_H - HALF_TILE_H;
      bctx.drawImage(sprite, drawX, drawY);
      if (tile.prop !== 'none') {
        baked.propIndices.push(idx);
      }
    }
  }

  baked.seed = seed;
  baked.rev = rev;
  return baked;
}

let cachedGradW = -1;
let cachedGradH = -1;
let cachedDesertGrad: CanvasGradient | null = null;
let cachedLowHpGrad: CanvasGradient | null = null;

function ensureVignetteGradients(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  if (cachedGradW === width && cachedGradH === height && cachedDesertGrad && cachedLowHpGrad) {
    return;
  }
  cachedGradW = width;
  cachedGradH = height;

  const dg = ctx.createRadialGradient(
    width / 2,
    height / 2,
    width * 0.22,
    width / 2,
    height / 2,
    width * 0.68
  );
  dg.addColorStop(0, 'rgba(180, 130, 50, 0.35)');
  dg.addColorStop(1, 'rgba(163, 230, 53, 1)');
  cachedDesertGrad = dg;

  const hg = ctx.createRadialGradient(
    width / 2,
    height / 2,
    width * 0.28,
    width / 2,
    height / 2,
    width * 0.65
  );
  hg.addColorStop(0, 'rgba(185, 28, 28, 0)');
  hg.addColorStop(1, 'rgba(153, 27, 27, 1)');
  cachedLowHpGrad = hg;
}

export function createRenderPool(): RenderablePool {
  const particles: Particle[] = new Array(128).fill(null).map(() => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    color: '#ffffff',
    size: 2,
    life: 0,
    maxLife: 1,
  }));
  const projectiles: Projectile[] = new Array(40).fill(null).map(() => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    fromPlayer: true,
    damage: 0,
    life: 0,
    color: '#f59e0b',
  }));
  return { particles, particleCursor: 0, projectiles };
}

export function spawnParticlesFromEvents(
  pool: RenderablePool,
  events: StepEvents
): void {
  for (let i = 0; i < events.particleBursts.length; i++) {
    const b = events.particleBursts[i];
    for (let j = 0; j < b.count; j++) {
      const p = pool.particles[pool.particleCursor];
      pool.particleCursor = (pool.particleCursor + 1) % pool.particles.length;
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * b.speed;
      p.active = true;
      p.x = b.x;
      p.y = b.y;
      p.z = 8 + Math.random() * 8;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.vz = 15 + Math.random() * 20;
      p.color = b.color;
      p.size = 2 + Math.floor(Math.random() * 2);
      p.life = 0.28 + Math.random() * 0.25;
      p.maxLife = p.life;
    }
  }

  for (let i = 0; i < events.spawnedProjectiles.length; i++) {
    const sp = events.spawnedProjectiles[i];
    for (let j = 0; j < pool.projectiles.length; j++) {
      const slot = pool.projectiles[j];
      if (!slot.active) {
        slot.active = true;
        slot.x = sp.x;
        slot.y = sp.y;
        slot.vx = sp.vx;
        slot.vy = sp.vy;
        slot.fromPlayer = sp.fromPlayer;
        slot.fromNpcId = sp.fromNpcId;
        slot.damage = sp.damage;
        slot.life = sp.life;
        slot.color = sp.color;
        break;
      }
    }
  }
}

export function updatePoolAndProjectiles(
  pool: RenderablePool,
  world: WorldState,
  dt: number,
  onHitSfx: (sfx: 'hit' | 'hurt') => void
): void {
  for (let i = 0; i < pool.particles.length; i++) {
    const p = pool.particles[i];
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.vz -= 70 * dt;
    if (p.z < 0) p.z = 0;
  }

  const store = world.entities;
  const hasEnemyBuckets = store.activeEnemyChunkKeys.length > 0;
  const hasNpcBuckets = store.activeNpcChunkKeys.length > 0;

  for (let i = 0; i < pool.projectiles.length; i++) {
    const pr = pool.projectiles[i];
    if (!pr.active) continue;
    pr.life -= dt;
    if (pr.life <= 0) {
      pr.active = false;
      continue;
    }
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;

    if (!isWalkableAt(world, pr.x, pr.y)) {
      pr.active = false;
      continue;
    }

    if (pr.fromPlayer || pr.fromNpcId) {
      let hit = false;
      if (hasEnemyBuckets) {
        const pcx = Math.floor(pr.x) >> CHUNK_SHIFT;
        const pcy = Math.floor(pr.y) >> CHUNK_SHIFT;
        for (let cy = pcy - 1; cy <= pcy + 1 && !hit; cy++) {
          for (let cx = pcx - 1; cx <= pcx + 1 && !hit; cx++) {
            const bucket = store.enemyChunks.get(chunkKeyNum(cx, cy));
            if (!bucket) continue;
            for (let j = 0; j < bucket.length; j++) {
              const e = bucket[j];
              if (e.state === 'dying') continue;
              if (dist(pr.x, pr.y, e.x, e.y) < 0.72) {
                sharedProjectileEvents.sfx.length = 0;
                sharedProjectileEvents.particleBursts.length = 0;
                sharedProjectileEvents.spawnedProjectiles.length = 0;
                applyDamageToEnemy(
                  world,
                  e,
                  pr.damage,
                  pr.vx * 0.1,
                  pr.vy * 0.1,
                  sharedProjectileEvents
                );
                spawnParticlesFromEvents(pool, sharedProjectileEvents);
                if (dist(pr.x, pr.y, world.player.x, world.player.y) < 16) {
                  onHitSfx('hit');
                }
                pr.active = false;
                hit = true;
                break;
              }
            }
          }
        }
      } else {
        for (let j = 0; j < world.enemies.length; j++) {
          const e = world.enemies[j];
          if (e.state === 'dying') continue;
          if (dist(pr.x, pr.y, e.x, e.y) < 0.72) {
            sharedProjectileEvents.sfx.length = 0;
            sharedProjectileEvents.particleBursts.length = 0;
            sharedProjectileEvents.spawnedProjectiles.length = 0;
            applyDamageToEnemy(
              world,
              e,
              pr.damage,
              pr.vx * 0.1,
              pr.vy * 0.1,
              sharedProjectileEvents
            );
            spawnParticlesFromEvents(pool, sharedProjectileEvents);
            if (dist(pr.x, pr.y, world.player.x, world.player.y) < 16) {
              onHitSfx('hit');
            }
            pr.active = false;
            break;
          }
        }
      }
    } else {
      if (dist(pr.x, pr.y, world.player.x, world.player.y) < 0.65) {
        sharedProjectileEvents.sfx.length = 0;
        sharedProjectileEvents.particleBursts.length = 0;
        sharedProjectileEvents.spawnedProjectiles.length = 0;
        damagePlayer(world, pr.damage, 'Ácido de Mutante', sharedProjectileEvents);
        spawnParticlesFromEvents(pool, sharedProjectileEvents);
        onHitSfx('hurt');
        pr.active = false;
      } else if (hasNpcBuckets) {
        let hitNpc = false;
        const pcx = Math.floor(pr.x) >> CHUNK_SHIFT;
        const pcy = Math.floor(pr.y) >> CHUNK_SHIFT;
        for (let cy = pcy - 1; cy <= pcy + 1 && !hitNpc; cy++) {
          for (let cx = pcx - 1; cx <= pcx + 1 && !hitNpc; cx++) {
            const bucket = store.npcChunks.get(chunkKeyNum(cx, cy));
            if (!bucket) continue;
            for (let j = 0; j < bucket.length; j++) {
              const n = bucket[j];
              if (!n.alive) continue;
              if (dist(pr.x, pr.y, n.x, n.y) < 0.65) {
                sharedProjectileEvents.sfx.length = 0;
                sharedProjectileEvents.particleBursts.length = 0;
                sharedProjectileEvents.spawnedProjectiles.length = 0;
                damageNpc(world, n, pr.damage, 'Mutante Ácido', sharedProjectileEvents);
                spawnParticlesFromEvents(pool, sharedProjectileEvents);
                pr.active = false;
                hitNpc = true;
                break;
              }
            }
          }
        }
      } else {
        for (let j = 0; j < world.npcs.length; j++) {
          const n = world.npcs[j];
          if (!n.alive) continue;
          if (dist(pr.x, pr.y, n.x, n.y) < 0.65) {
            sharedProjectileEvents.sfx.length = 0;
            sharedProjectileEvents.particleBursts.length = 0;
            sharedProjectileEvents.spawnedProjectiles.length = 0;
            damageNpc(world, n, pr.damage, 'Mutante Ácido', sharedProjectileEvents);
            spawnParticlesFromEvents(pool, sharedProjectileEvents);
            pr.active = false;
            break;
          }
        }
      }
    }
  }
}

export function isoProject(wx: number, wy: number): { sx: number; sy: number } {
  return {
    sx: (wx - wy) * HALF_TILE_W,
    sy: (wx + wy) * HALF_TILE_H,
  };
}

export function screenToWorld(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  cam: CameraState
): { wx: number; wy: number } {
  const cx = clientX - rect.left - rect.width / 2;
  const cy = clientY - rect.top - rect.height / 2;
  const camSx = (cam.x - cam.y) * HALF_TILE_W;
  const camSy = (cam.x + cam.y) * HALF_TILE_H;
  const ix = cx / cam.zoom + camSx;
  const iy = cy / cam.zoom + camSy;
  const wx = (ix / HALF_TILE_W + iy / HALF_TILE_H) / 2;
  const wy = (iy / HALF_TILE_H - ix / HALF_TILE_W) / 2;
  return { wx, wy };
}

function drawMeleeSlashArc(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  facingX: number,
  facingY: number,
  prog: number,
  color: string
): void {
  const isoDx = (facingX - facingY) * HALF_TILE_W;
  const isoDy = (facingX + facingY) * HALF_TILE_H;
  const baseAng = Math.atan2(isoDy, isoDx);
  const sweepStart = baseAng - 0.95 + prog * 0.45;
  const sweepEnd = sweepStart + 1.45;
  const alpha = clamp(1 - prog * 0.85, 0.12, 1);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(sx, sy - 14, 19, sweepStart, sweepEnd);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(sx, sy - 14, 15, sweepStart + 0.15, sweepEnd - 0.15);
  ctx.stroke();
  ctx.restore();
}

function drawMuzzleFlash(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  facingX: number,
  facingY: number,
  prog: number
): void {
  if (prog > 0.58) return;
  const isoDx = (facingX - facingY) * HALF_TILE_W;
  const isoDy = (facingX + facingY) * HALF_TILE_H;
  const len = Math.hypot(isoDx, isoDy) || 1;
  const ux = isoDx / len;
  const uy = isoDy / len;
  const tipX = sx + ux * 16;
  const tipY = sy - 15 + uy * 12;
  const r = (1 - prog / 0.58) * 7 + 2;

  ctx.save();
  ctx.globalAlpha = clamp(1 - prog * 1.6, 0.15, 0.95);
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(tipX, tipY, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(tipX, tipY, r * 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderIsometricWorld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  world: WorldState,
  cam: CameraState,
  pool: RenderablePool,
  timeSec: number,
  nearestOverride?: NearbyInteractable | null
): void {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0c0e0d';
  ctx.fillRect(0, 0, width, height);

  const trauma = world.cameraTrauma * world.cameraTrauma;
  const shakeX = trauma > 0.001 ? (Math.random() * 2 - 1) * trauma * 10 : 0;
  const shakeY = trauma > 0.001 ? (Math.random() * 2 - 1) * trauma * 7 : 0;

  const camSx = (cam.x - cam.y) * HALF_TILE_W;
  const camSy = (cam.x + cam.y) * HALF_TILE_H;

  ctx.save();
  ctx.translate(Math.round(width / 2 + shakeX), Math.round(height / 2 + shakeY));
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-camSx, -camSy);

  const activeInterior = world.player.currentInteriorId
    ? world.interiors[world.player.currentInteriorId]
    : null;

  const viewW = width / cam.zoom;
  const viewH = height / cam.zoom;
  const cullW = viewW * 0.72;
  const cullH = viewH * 0.75;

  // Project viewport corners inline without object allocation
  const leftIx = camSx - viewW * 0.5;
  const rightIx = camSx + viewW * 0.5;
  const topIy = camSy - viewH * 0.5;
  const botIy = camSy + viewH * 0.5;

  const wx0 = (leftIx / HALF_TILE_W + topIy / HALF_TILE_H) * 0.5;
  const wy0 = (topIy / HALF_TILE_H - leftIx / HALF_TILE_W) * 0.5;
  const wx1 = (rightIx / HALF_TILE_W + topIy / HALF_TILE_H) * 0.5;
  const wy1 = (topIy / HALF_TILE_H - rightIx / HALF_TILE_W) * 0.5;
  const wx2 = (leftIx / HALF_TILE_W + botIy / HALF_TILE_H) * 0.5;
  const wy2 = (botIy / HALF_TILE_H - leftIx / HALF_TILE_W) * 0.5;
  const wx3 = (rightIx / HALF_TILE_W + botIy / HALF_TILE_H) * 0.5;
  const wy3 = (botIy / HALF_TILE_H - rightIx / HALF_TILE_W) * 0.5;

  let minX = Math.min(wx0, wx1, wx2, wx3);
  let maxX = Math.max(wx0, wx1, wx2, wx3);
  let minY = Math.min(wy0, wy1, wy2, wy3);
  let maxY = Math.max(wy0, wy1, wy2, wy3);

  if (activeInterior) {
    minX = Math.max(0, Math.floor(minX) - 2);
    maxX = Math.min(activeInterior.width - 1, Math.ceil(maxX) + 2);
    minY = Math.max(0, Math.floor(minY) - 2);
    maxY = Math.min(activeInterior.height - 1, Math.ceil(maxY) + 3);
  } else {
    minX = Math.floor(minX) - 2;
    maxX = Math.ceil(maxX) + 2;
    minY = Math.floor(minY) - 2;
    maxY = Math.ceil(maxY) + 3;
  }

  const nearest =
    nearestOverride !== undefined
      ? nearestOverride
      : world.player.alive
        ? findNearestInteractable(world)
        : null;

  const highlightTileX =
    nearest &&
    (nearest.kind === 'container' ||
      nearest.kind === 'door' ||
      nearest.kind === 'generator')
      ? Math.floor(nearest.x)
      : -999999;
  const highlightTileY =
    highlightTileX !== -999999 ? Math.floor(nearest!.y) : -999999;

  let drawCount = 0;

  if (activeInterior) {
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const tile = activeInterior.tiles[y * activeInterior.width + x];
        if (!tile) continue;

        const sx = (x - y) * HALF_TILE_W;
        const sy = (x + y) * HALF_TILE_H;
        if (Math.abs(sx - camSx) > cullW || Math.abs(sy - camSy) > cullH) {
          continue;
        }

        const sprite = getTileSprite(tile.terrain, (x * 7 + y * 13) % 3);
        ctx.drawImage(
          sprite,
          Math.round(sx - HALF_TILE_W),
          Math.round(sy - HALF_TILE_H)
        );

        if (tile.prop !== 'none') {
          const isFixedGen =
            tile.prop === 'generator' && activeInterior.generatorFixed ? true : false;
          const lootedOrFixed = tile.looted || isFixedGen;
          const style = tile.buildingStyle ?? activeInterior.style;
          const propSprite = getPropSprite(tile.prop, lootedOrFixed, style);
          if (propSprite) {
            const isHighlighted = highlightTileX === x && highlightTileY === y;
            const entry = acquireRenderEntry(drawCount++);
            entry.kind = RenderKind.Prop;
            entry.depth = x + y + 0.4;
            entry.sx = sx;
            entry.sy = sy;
            entry.tx = x;
            entry.ty = y;
            entry.prop = tile.prop;
            entry.buildingStyle = style;
            entry.flags = (isHighlighted ? 1 : 0) | (lootedOrFixed ? 2 : 0);
            entry.label = null;
          }
        }
      }
    }
  } else {
    const minCx = Math.floor(minX) >> CHUNK_SHIFT;
    const maxCx = Math.floor(maxX) >> CHUNK_SHIFT;
    const minCy = Math.floor(minY) >> CHUNK_SHIFT;
    const maxCy = Math.floor(maxY) >> CHUNK_SHIFT;

    for (let cy = minCy; cy <= maxCy; cy++) {
      const startY = cy << CHUNK_SHIFT;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const startX = cx << CHUNK_SHIFT;
        const originSx = (startX - startY) * HALF_TILE_W;
        const originSy = (startX + startY) * HALF_TILE_H;

        if (
          originSx + BAKED_ORIGIN_X < leftIx - 64 ||
          originSx - BAKED_ORIGIN_X > rightIx + 64 ||
          originSy + BAKED_CHUNK_H < topIy - 64 ||
          originSy - BAKED_ORIGIN_Y > botIy + 64
        ) {
          continue;
        }

        const chunk = getChunkAtCoords(world, cx, cy);
        const baked = getOrBakeChunk(chunk, world.seed, cx, cy);
        if (baked) {
          ctx.drawImage(
            baked.canvas,
            Math.round(originSx - BAKED_ORIGIN_X),
            Math.round(originSy - BAKED_ORIGIN_Y)
          );

          const propIndices = baked.propIndices;
          for (let k = 0; k < propIndices.length; k++) {
            const tile = chunk[propIndices[k]];
            if (!tile || tile.prop === 'none') continue;
            const x = tile.x;
            const y = tile.y;
            const sx = (x - y) * HALF_TILE_W;
            const sy = (x + y) * HALF_TILE_H;
            if (Math.abs(sx - camSx) > cullW || Math.abs(sy - camSy) > cullH) {
              continue;
            }
            const lootedOrFixed = tile.looted;
            const style = tile.buildingStyle;
            const propSprite = getPropSprite(tile.prop, lootedOrFixed, style);
            if (propSprite) {
              const isHighlighted = highlightTileX === x && highlightTileY === y;
              const buildingTitle =
                tile.prop === 'door' && tile.doorBuildingId
                  ? world.interiors[tile.doorBuildingId]?.name ?? null
                  : null;
              const entry = acquireRenderEntry(drawCount++);
              entry.kind = RenderKind.Prop;
              entry.depth = x + y + 0.4;
              entry.sx = sx;
              entry.sy = sy;
              entry.tx = x;
              entry.ty = y;
              entry.prop = tile.prop;
              entry.buildingStyle = style;
              entry.flags = (isHighlighted ? 1 : 0) | (lootedOrFixed ? 2 : 0);
              entry.label = buildingTitle;
            }
          }
        }
      }
    }
  }

  for (let i = 0; i < world.soundRings.length; i++) {
    const r = world.soundRings[i];
    const sx = (r.x - r.y) * HALF_TILE_W;
    const sy = (r.x + r.y) * HALF_TILE_H;
    ctx.save();
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = r.alpha * 0.75;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r.radius * HALF_TILE_W, r.radius * HALF_TILE_H, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (!activeInterior) {
    for (let i = 0; i < world.settlements.length; i++) {
      const s = world.settlements[i];
      if (s.x < minX - 4 || s.x > maxX + 4 || s.y < minY - 4 || s.y > maxY + 4) continue;
      const sx = (s.x - s.y) * HALF_TILE_W;
      const sy = (s.x + s.y) * HALF_TILE_H;
      const entry = acquireRenderEntry(drawCount++);
      entry.kind = RenderKind.Settlement;
      entry.depth = s.x + s.y + 0.3;
      entry.sx = sx;
      entry.sy = sy;
    }

    for (let i = 0; i < world.vehicles.length; i++) {
      const v = world.vehicles[i];
      if (v.x < minX || v.x > maxX || v.y < minY || v.y > maxY) continue;
      const sx = (v.x - v.y) * HALF_TILE_W;
      const sy = (v.x + v.y) * HALF_TILE_H;
      const isHighlighted = nearest?.kind === 'vehicle' && nearest.id === v.id;
      const entry = acquireRenderEntry(drawCount++);
      entry.kind = RenderKind.Vehicle;
      entry.depth = v.x + v.y + 0.2;
      entry.sx = sx;
      entry.sy = sy;
      entry.vehicleIndex = i;
      entry.flags = isHighlighted ? 1 : 0;
    }

    const store = world.entities;
    const minCx = Math.floor(minX) >> CHUNK_SHIFT;
    const maxCx = Math.floor(maxX) >> CHUNK_SHIFT;
    const minCy = Math.floor(minY) >> CHUNK_SHIFT;
    const maxCy = Math.floor(maxY) >> CHUNK_SHIFT;

    if (store.activeNpcChunkKeys.length > 0) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const bucket = store.npcChunks.get(chunkKeyNum(cx, cy));
          if (!bucket) continue;
          for (let j = 0; j < bucket.length; j++) {
            const n = bucket[j];
            if (!n.alive || n.x < minX || n.x > maxX || n.y < minY || n.y > maxY) continue;
            const entry = acquireRenderEntry(drawCount++);
            entry.kind = RenderKind.Npc;
            entry.depth = n.x + n.y;
            entry.sx = (n.x - n.y) * HALF_TILE_W;
            entry.sy = (n.x + n.y) * HALF_TILE_H;
            entry.npcRef = n;
            entry.flags = nearest?.kind === 'npc' && nearest.id === n.id ? 1 : 0;
          }
        }
      }
    } else {
      for (let i = 0; i < world.npcs.length; i++) {
        const n = world.npcs[i];
        if (!n.alive || n.x < minX || n.x > maxX || n.y < minY || n.y > maxY) continue;
        const entry = acquireRenderEntry(drawCount++);
        entry.kind = RenderKind.Npc;
        entry.depth = n.x + n.y;
        entry.sx = (n.x - n.y) * HALF_TILE_W;
        entry.sy = (n.x + n.y) * HALF_TILE_H;
        entry.npcRef = n;
        entry.flags = nearest?.kind === 'npc' && nearest.id === n.id ? 1 : 0;
      }
    }

    if (store.activeEnemyChunkKeys.length > 0) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const bucket = store.enemyChunks.get(chunkKeyNum(cx, cy));
          if (!bucket) continue;
          for (let j = 0; j < bucket.length; j++) {
            const e = bucket[j];
            if (e.x < minX || e.x > maxX || e.y < minY || e.y > maxY) continue;
            const entry = acquireRenderEntry(drawCount++);
            entry.kind = RenderKind.Enemy;
            entry.depth = e.x + e.y;
            entry.sx = (e.x - e.y) * HALF_TILE_W;
            entry.sy = (e.x + e.y) * HALF_TILE_H;
            entry.enemyRef = e;
          }
        }
      }
    } else {
      for (let i = 0; i < world.enemies.length; i++) {
        const e = world.enemies[i];
        if (e.x < minX || e.x > maxX || e.y < minY || e.y > maxY) continue;
        const entry = acquireRenderEntry(drawCount++);
        entry.kind = RenderKind.Enemy;
        entry.depth = e.x + e.y;
        entry.sx = (e.x - e.y) * HALF_TILE_W;
        entry.sy = (e.x + e.y) * HALF_TILE_H;
        entry.enemyRef = e;
      }
    }
  }

  const p = world.player;
  if (p.alive && !p.activeVehicleId) {
    const entry = acquireRenderEntry(drawCount++);
    entry.kind = RenderKind.Player;
    entry.depth = p.x + p.y;
    entry.sx = (p.x - p.y) * HALF_TILE_W;
    entry.sy = (p.x + p.y) * HALF_TILE_H;
  }

  if (drawCount > 1) {
    sortRenderPool(0, drawCount - 1);
  }

  for (let i = 0; i < drawCount; i++) {
    const item = RENDER_POOL[i];
    const sx = item.sx;
    const sy = item.sy;

    switch (item.kind) {
      case RenderKind.Prop: {
        if ((item.flags & 1) !== 0) {
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.9)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(sx, sy + 2, 16, 8, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        const propSprite = getPropSprite(
          item.prop,
          (item.flags & 2) !== 0,
          item.buildingStyle
        );
        if (propSprite) {
          ctx.drawImage(propSprite, Math.round(sx - 32), Math.round(sy - 54));
        }
        if (
          item.label &&
          dist(item.tx + 0.5, item.ty + 0.5, p.x, p.y) < 12
        ) {
          ctx.font = '600 9px "DM Sans", sans-serif';
          ctx.textAlign = 'center';
          const w = getCachedTextWidth(ctx, item.label) + 8;
          ctx.fillStyle = 'rgba(12, 14, 13, 0.8)';
          ctx.fillRect(Math.round(sx - w / 2), Math.round(sy - 50), Math.round(w), 12);
          ctx.fillStyle = '#e6e2d8';
          ctx.fillText(item.label, Math.round(sx), Math.round(sy - 41));
        }
        break;
      }

      case RenderKind.Settlement: {
        ctx.fillStyle = 'rgba(212, 163, 74, 0.25)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 48, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case RenderKind.Vehicle: {
        const v = world.vehicles[item.vehicleIndex];
        if (!v) break;
        const vSprite = getVehicleSprite(v.kind);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 4, 20, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        if ((item.flags & 1) !== 0) {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(sx, sy + 3, 24, 11, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.drawImage(vSprite, Math.round(sx - 32), Math.round(sy - 30));
        break;
      }

      case RenderKind.Npc: {
        const n = item.npcRef;
        if (!n) break;
        const sprite = getActorSprite('npc', n.faction);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2, 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        if ((item.flags & 1) !== 0) {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(sx, sy + 2, 14, 7, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        let animOffX = 0;
        let animOffY = 0;
        let npcAnimProg = 0;
        if (n.attackAnimTimer > 0 && n.attackAnimKind !== 'none') {
          const totalDur = n.attackAnimKind === 'ranged' ? 0.18 : 0.24;
          npcAnimProg = clamp(1 - n.attackAnimTimer / totalDur, 0, 1);
          const isoDx = (n.facingX - n.facingY) * HALF_TILE_W;
          const isoDy = (n.facingX + n.facingY) * HALF_TILE_H;
          const len = Math.hypot(isoDx, isoDy) || 1;
          const mag =
            n.attackAnimKind === 'melee'
              ? Math.sin(npcAnimProg * Math.PI) * 5
              : -Math.sin(npcAnimProg * Math.PI) * 2.5;
          animOffX = (isoDx / len) * mag;
          animOffY = (isoDy / len) * mag;
        }

        const bob = Math.sin(n.walkPhase) * 1.5;
        ctx.drawImage(
          sprite,
          Math.round(sx - 14 + animOffX),
          Math.round(sy - 30 + bob + animOffY)
        );

        if (n.attackAnimTimer > 0) {
          if (n.attackAnimKind === 'melee') {
            drawMeleeSlashArc(
              ctx,
              sx + animOffX,
              sy + animOffY,
              n.facingX,
              n.facingY,
              npcAnimProg,
              '#fcd34d'
            );
          } else if (n.attackAnimKind === 'ranged') {
            drawMuzzleFlash(
              ctx,
              sx + animOffX,
              sy + animOffY,
              n.facingX,
              n.facingY,
              npcAnimProg
            );
          }
        }

        if (n.hitFlash > 0) {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
          ctx.fillRect(Math.round(sx - 9 + animOffX), Math.round(sy - 26 + animOffY), 18, 22);
        }

        if (n.hp < n.maxHp) {
          const bw = 20;
          ctx.fillStyle = '#18181b';
          ctx.fillRect(Math.round(sx - bw / 2), Math.round(sy - 36), bw, 3);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(
            Math.round(sx - bw / 2),
            Math.round(sy - 36),
            Math.round(bw * clamp(n.hp / n.maxHp, 0, 1)),
            3
          );
        }

        if (n.tier !== 'comun' || dist(n.x, n.y, p.x, p.y) < 7) {
          ctx.font = '600 9px "DM Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(12, 14, 13, 0.78)';
          const w = getCachedTextWidth(ctx, n.name) + 8;
          ctx.fillRect(Math.round(sx - w / 2), Math.round(sy - 46), Math.round(w), 12);
          ctx.fillStyle = n.immunityKnown
            ? '#67e8f9'
            : n.tier === 'legendario'
              ? '#fbbf24'
              : '#e6e2d8';
          ctx.fillText(n.name, Math.round(sx), Math.round(sy - 37));
        }
        break;
      }

      case RenderKind.Enemy: {
        const e = item.enemyRef;
        if (!e) break;
        const sprite = getActorSprite('enemy', e.archetype);
        const isDying = e.state === 'dying';
        if (isDying) {
          ctx.save();
          ctx.globalAlpha = clamp(e.koTimer / 0.35, 0, 1);
          ctx.translate(sx, sy);
          ctx.rotate(0.8);
          ctx.translate(-sx, -sy);
        }

        let enemyOffX = 0;
        let enemyOffY = 0;
        if (!isDying) {
          const isoDx = (e.facingX - e.facingY) * HALF_TILE_W;
          const isoDy = (e.facingX + e.facingY) * HALF_TILE_H;
          const len = Math.hypot(isoDx, isoDy) || 1;
          if (e.state === 'windup') {
            enemyOffX = -(isoDx / len) * 2.5;
            enemyOffY = -(isoDy / len) * 2.5;
          } else if (e.state === 'attack' || (e.state === 'recover' && e.stateTimer > 0.25)) {
            enemyOffX = (isoDx / len) * 6;
            enemyOffY = (isoDy / len) * 4.5;
          }
        }

        if (e.state === 'windup') {
          ctx.strokeStyle = e.archetype === 'mutante' ? '#a3e635' : '#ef4444';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(sx, sy + 2, 16, 8, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2, e.archetype === 'aberracion' ? 14 : 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        const bob = e.state === 'chase' ? Math.sin(e.walkPhase) * 2 : 0;
        const scale = e.archetype === 'aberracion' ? 1.25 : 1;
        const drawW = 28 * scale;
        const drawH = 36 * scale;
        ctx.drawImage(
          sprite,
          Math.round(sx - drawW / 2 + enemyOffX),
          Math.round(sy - drawH + 5 + bob + enemyOffY),
          Math.round(drawW),
          Math.round(drawH)
        );

        if (!isDying && (e.state === 'attack' || (e.state === 'recover' && e.stateTimer > 0.28))) {
          const clawProg = e.state === 'attack' ? 0.25 : clamp((0.55 - e.stateTimer) / 0.3, 0.3, 0.9);
          drawMeleeSlashArc(
            ctx,
            sx + enemyOffX,
            sy + enemyOffY,
            e.facingX,
            e.facingY,
            clawProg,
            e.archetype === 'mutante' ? '#a3e635' : '#f87171'
          );
        }

        if (e.hitFlash > 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.fillRect(Math.round(sx - 9 + enemyOffX), Math.round(sy - 26 + enemyOffY), 18, 22);
        }

        if (!isDying && (e.state === 'investigate' || (e.state === 'chase' && e.alertness >= 75))) {
          ctx.font = '700 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = e.state === 'investigate' ? '#fbbf24' : '#f87171';
          ctx.fillText(
            e.state === 'investigate' ? '?' : '!',
            Math.round(sx),
            Math.round(sy - drawH - 8)
          );
        }

        if (e.hp < e.maxHp && !isDying) {
          const bw = 22;
          ctx.fillStyle = '#18181b';
          ctx.fillRect(Math.round(sx - bw / 2), Math.round(sy - drawH - 4), bw, 3);
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(
            Math.round(sx - bw / 2),
            Math.round(sy - drawH - 4),
            Math.round(bw * clamp(e.hp / e.maxHp, 0, 1)),
            3
          );
        }

        if (isDying) {
          ctx.restore();
        }
        break;
      }

      case RenderKind.Player: {
        const sprite = getActorSprite(
          'player',
          p.profession,
          p.crouching,
          p.equipment.armor?.id
        );
        if (p.crouching) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(sx, sy + 2, 14, 7, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (p.scentRadius >= 6 && (p.bloodiness >= 30 || p.dirtiness >= 55 || p.bleeding)) {
          const pulse = 0.25 + Math.sin(timeSec * 4) * 0.1;
          ctx.save();
          ctx.globalAlpha = pulse;
          ctx.strokeStyle = p.bleeding || p.bloodiness >= 40 ? '#ef4444' : '#d4a34a';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(sx, sy + 2, 18, 9, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2, 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        let pOffX = 0;
        let pOffY = 0;
        let animProg = 0;
        if (p.attackAnimTimer > 0 && p.attackAnimDuration > 0 && p.attackAnimKind !== 'none') {
          animProg = clamp(1 - p.attackAnimTimer / p.attackAnimDuration, 0, 1);
          const isoDx = (p.facingX - p.facingY) * HALF_TILE_W;
          const isoDy = (p.facingX + p.facingY) * HALF_TILE_H;
          const len = Math.hypot(isoDx, isoDy) || 1;
          const mag =
            p.attackAnimKind === 'melee'
              ? Math.sin(animProg * Math.PI) * 5.5
              : -Math.sin(animProg * Math.PI) * 3;
          pOffX = (isoDx / len) * mag;
          pOffY = (isoDy / len) * mag;
        }

        const bob = Math.sin(p.walkPhase) * 1.5;
        ctx.drawImage(sprite, Math.round(sx - 14 + pOffX), Math.round(sy - 30 + bob + pOffY));

        if (p.bloodiness >= 35) {
          ctx.fillStyle = '#b91c1c';
          ctx.fillRect(Math.round(sx - 4 + pOffX), Math.round(sy - 19 + bob + pOffY), 2, 2);
          ctx.fillRect(Math.round(sx + 2 + pOffX), Math.round(sy - 14 + bob + pOffY), 2, 2);
        }

        if (p.attackAnimTimer > 0 && p.attackAnimDuration > 0) {
          if (p.attackAnimKind === 'melee') {
            drawMeleeSlashArc(
              ctx,
              sx + pOffX,
              sy + pOffY,
              p.facingX,
              p.facingY,
              animProg,
              '#fde68a'
            );
          } else if (p.attackAnimKind === 'ranged') {
            drawMuzzleFlash(
              ctx,
              sx + pOffX,
              sy + pOffY,
              p.facingX,
              p.facingY,
              animProg
            );
          }
        }

        const aimWx = p.x + p.facingX * 0.9;
        const aimWy = p.y + p.facingY * 0.9;
        const aimSx = (aimWx - aimWy) * HALF_TILE_W;
        const aimSy = (aimWx + aimWy) * HALF_TILE_H;
        ctx.fillStyle = p.weaponMode === 'ranged' ? '#f59e0b' : '#e6e2d8';
        ctx.fillRect(Math.round(aimSx - 1.5), Math.round(aimSy - 1.5), 3, 3);

        if (p.hitFlash > 0) {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
          ctx.fillRect(Math.round(sx - 9 + pOffX), Math.round(sy - 26 + pOffY), 18, 22);
        }
        break;
      }
    }
  }

  for (let i = 0; i < pool.projectiles.length; i++) {
    const pr = pool.projectiles[i];
    if (!pr.active) continue;
    const sx = (pr.x - pr.y) * HALF_TILE_W;
    const sy = (pr.x + pr.y) * HALF_TILE_H;
    ctx.fillStyle = pr.color;
    ctx.fillRect(Math.round(sx - 2), Math.round(sy - 12), 4, 4);
  }

  for (let i = 0; i < pool.particles.length; i++) {
    const pt = pool.particles[i];
    if (!pt.active) continue;
    const sx = (pt.x - pt.y) * HALF_TILE_W;
    const sy = (pt.x + pt.y) * HALF_TILE_H;
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.fillRect(Math.round(sx), Math.round(sy - pt.z), pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < world.floatingTexts.length; i++) {
    const ft = world.floatingTexts[i];
    const sx = (ft.x - ft.y) * HALF_TILE_W;
    const sy = (ft.x + ft.y) * HALF_TILE_H;
    ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000000';
    ctx.fillText(ft.text, Math.round(sx + 1), Math.round(sy - 32 + 1));
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(sx), Math.round(sy - 32));
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // Interior dim / Night / Weather lighting
  const stats = getPlayerCombatStats(p);
  const nightFactor =
    world.hour >= 20 || world.hour < 6
      ? 0.42
      : world.hour >= 18
        ? ((world.hour - 18) / 2) * 0.42
        : world.hour < 7
          ? ((7 - world.hour) / 1) * 0.42
          : 0;

  const darkness = activeInterior
    ? activeInterior.generatorFixed
      ? 0.08
      : 0.34 - stats.visionBonus * 0.14
    : Math.max(0, nightFactor - stats.visionBonus * 0.12);

  if (darkness > 0.02) {
    ctx.fillStyle = '#0a0e16';
    ctx.globalAlpha = darkness;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  }

  ensureVignetteGradients(ctx, width, height);

  if (!activeInterior) {
    const perimeterRad = getPerimeterRadiation(p.x, p.y);
    if (perimeterRad > 12 && cachedDesertGrad) {
      const intensity = Math.min(0.32, (perimeterRad - 10) * 0.004);
      ctx.globalAlpha = intensity;
      ctx.fillStyle = cachedDesertGrad;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }

    if (world.weather === 'niebla_toxica') {
      ctx.fillStyle = 'rgba(74, 102, 42, 0.14)';
      ctx.fillRect(0, 0, width, height);
    } else if (world.weather === 'lluvia' || world.weather === 'tormenta') {
      ctx.strokeStyle = 'rgba(165, 190, 210, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const dropCount = world.weather === 'tormenta' ? 65 : 35;
      for (let i = 0; i < dropCount; i++) {
        const rx = ((i * 197 + Math.floor(timeSec * 380)) % (width + 80)) - 40;
        const ry = ((i * 113 + Math.floor(timeSec * 620)) % (height + 40)) - 20;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, ry + 14);
      }
      ctx.stroke();
    }
  }

  if (p.alive && p.hp < 35 && cachedLowHpGrad) {
    const pulse = 0.2 + Math.sin(timeSec * 5) * 0.08;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = cachedLowHpGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  }
}
