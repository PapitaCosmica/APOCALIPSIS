import {
  ENEMY_ARCHETYPE_CATALOG,
  INITIAL_CLUES,
  INITIAL_FACTS,
  ITEM_TEMPLATES,
  LIMB_METADATA,
  MAP_HEIGHT,
  MAP_WIDTH,
  NPC_PROFILE_CATALOG,
  PROCEDURAL_NPC_FIRST_NAMES,
  PROCEDURAL_NPC_LAST_NAMES,
  PROCEDURAL_NPC_ROLES,
  PROFESSIONS,
  RUMORS_POOL,
  SETTLEMENT_DILEMMAS,
  START_LOCATIONS,
  TRAITS,
  ZONE_DEFINITIONS,
  rollLazyEnemyLoot,
} from './data';
import type {
  BodyLimbId,
  EnemyArchetype,
  EnemyEntity,
  EndingId,
  EntityLodTier,
  EquipmentSlot,
  FactionId,
  InventoryItem,
  KnowledgeFact,
  LegacyClassification,
  LegacyRecord,
  LimbState,
  NestEntity,
  NpcActivity,
  NpcEntity,
  PlayerBodyLimbs,
  PlayerCharacter,
  ProfessionId,
  Projectile,
  RumorEntry,
  Settlement,
  TileData,
  TileMutation,
  TraitId,
  VehicleEntity,
  WeatherType,
  WorldContainer,
  WorldEntitiesStore,
  WorldStage,
  WorldState,
  ZoneId,
  ZoneState,
} from './types';
import {
  BUILDING_BLUEPRINTS,
  CHUNK_SHIFT,
  buildAllInteriors,
  chunkKeyNum,
  clearExteriorAreaWalkable,
  fortifyBuildingPerimeter,
  getExteriorTile,
  getPerimeterRadiation,
  mutateExteriorTile,
} from './worldGen';

export {
  BUILDING_BLUEPRINTS,
  CHUNK_SHIFT,
  ENEMY_ARCHETYPE_CATALOG,
  NPC_PROFILE_CATALOG,
  chunkKeyNum,
  getPerimeterRadiation,
  rollLazyEnemyLoot,
};

export function createEmptyEntitiesStore(): WorldEntitiesStore {
  return {
    transforms: new Map(),
    health: new Map(),
    enemyBrains: new Map(),
    npcBrains: new Map(),
    npcNeeds: new Map(),
    npcSocial: new Map(),
    npcById: new Map(),
    enemyById: new Map(),
    enemyChunks: new Map(),
    npcChunks: new Map(),
    activeEnemyChunkKeys: [],
    activeNpcChunkKeys: [],
    pendingEnemyRemovals: [],
    midLodTimer: 0,
    farLodTimer: 0,
  };
}

export const NEAR_LOD_RADIUS = 24;
export const MID_LOD_RADIUS = 75;
const NEAR_LOD_RADIUS_SQ = NEAR_LOD_RADIUS * NEAR_LOD_RADIUS;
const MID_LOD_RADIUS_SQ = MID_LOD_RADIUS * MID_LOD_RADIUS;

export function computeEntityLodTier(
  x: number,
  y: number,
  px: number,
  py: number
): EntityLodTier {
  const dx = x - px;
  const dy = y - py;
  const d2 = dx * dx + dy * dy;
  if (d2 <= NEAR_LOD_RADIUS_SQ) return 'near';
  if (d2 <= MID_LOD_RADIUS_SQ) return 'mid';
  return 'far';
}

export function rebuildSpatialBuckets(world: WorldState): void {
  const store = world.entities;
  for (let i = 0; i < store.activeEnemyChunkKeys.length; i++) {
    const arr = store.enemyChunks.get(store.activeEnemyChunkKeys[i]);
    if (arr) arr.length = 0;
  }
  store.activeEnemyChunkKeys.length = 0;

  for (let i = 0; i < store.activeNpcChunkKeys.length; i++) {
    const arr = store.npcChunks.get(store.activeNpcChunkKeys[i]);
    if (arr) arr.length = 0;
  }
  store.activeNpcChunkKeys.length = 0;

  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    const k = chunkKeyNum(Math.floor(e.x) >> CHUNK_SHIFT, Math.floor(e.y) >> CHUNK_SHIFT);
    let bucket = store.enemyChunks.get(k);
    if (!bucket) {
      bucket = [];
      store.enemyChunks.set(k, bucket);
    }
    if (bucket.length === 0) store.activeEnemyChunkKeys.push(k);
    bucket.push(e);
  }

  for (let i = 0; i < world.npcs.length; i++) {
    const n = world.npcs[i];
    if (!n.alive) continue;
    const k = chunkKeyNum(Math.floor(n.x) >> CHUNK_SHIFT, Math.floor(n.y) >> CHUNK_SHIFT);
    let bucket = store.npcChunks.get(k);
    if (!bucket) {
      bucket = [];
      store.npcChunks.set(k, bucket);
    }
    if (bucket.length === 0) store.activeNpcChunkKeys.push(k);
    bucket.push(n);
  }
}

export function registerEnemyInStore(
  store: WorldEntitiesStore,
  e: EnemyEntity,
  px: number,
  py: number
): void {
  store.enemyById.set(e.id, e);
  store.transforms.set(e.id, {
    x: e.x,
    y: e.y,
    vx: e.vx,
    vy: e.vy,
    facingX: e.facingX,
    facingY: e.facingY,
    zoneId: e.zoneId,
    walkPhase: e.walkPhase,
  });
  store.health.set(e.id, {
    hp: e.hp,
    maxHp: e.maxHp,
    hitFlash: e.hitFlash,
    alive: e.state !== 'dying' && e.hp > 0,
  });
  store.enemyBrains.set(e.id, {
    archetype: e.archetype,
    state: e.state,
    stateTimer: e.stateTimer,
    alertness: e.alertness,
    targetX: e.targetX,
    targetY: e.targetY,
    targetKind: e.targetKind,
    targetEntityId: e.targetEntityId,
    koTimer: e.koTimer,
    lodTier: computeEntityLodTier(e.x, e.y, px, py),
    aiTimer: e.stateTimer,
  });
}

export function unregisterEnemyFromStore(store: WorldEntitiesStore, id: string): void {
  store.enemyById.delete(id);
  store.transforms.delete(id);
  store.health.delete(id);
  store.enemyBrains.delete(id);
}

export function registerNpcInStore(
  store: WorldEntitiesStore,
  n: NpcEntity,
  px: number,
  py: number
): void {
  store.npcById.set(n.id, n);
  store.transforms.set(n.id, {
    x: n.x,
    y: n.y,
    vx: 0,
    vy: 0,
    facingX: 0,
    facingY: 1,
    zoneId: n.zoneId,
    walkPhase: n.walkPhase,
  });
  store.health.set(n.id, {
    hp: n.hp,
    maxHp: n.maxHp,
    hitFlash: n.hitFlash,
    alive: n.alive,
  });
  store.npcBrains.set(n.id, {
    profileId: n.id,
    homeX: n.homeX,
    homeY: n.homeY,
    activity: n.activity,
    aiTimer: n.aiTimer,
    attackCooldown: n.attackCooldown,
    ammo: n.ammo,
    hostileToPlayer: n.hostileToPlayer,
    lodTier: computeEntityLodTier(n.x, n.y, px, py),
  });
  store.npcNeeds.set(n.id, n.needs);
  store.npcSocial.set(n.id, {
    opinion: n.opinion,
    immunityKnown: n.immunityKnown,
    trustMemory: n.trustMemory,
    knownFactIds: n.knownFacts.map((f) => f.id),
    dialogueLine: n.dialogueLine,
  });
}

export function syncEnemyComponent(
  store: WorldEntitiesStore,
  e: EnemyEntity,
  px: number,
  py: number
): void {
  const t = store.transforms.get(e.id);
  const h = store.health.get(e.id);
  const b = store.enemyBrains.get(e.id);
  if (!t || !h || !b) {
    registerEnemyInStore(store, e, px, py);
    return;
  }
  t.x = e.x;
  t.y = e.y;
  t.vx = e.vx;
  t.vy = e.vy;
  t.facingX = e.facingX;
  t.facingY = e.facingY;
  t.zoneId = e.zoneId;
  t.walkPhase = e.walkPhase;

  h.hp = e.hp;
  h.hitFlash = e.hitFlash;
  h.alive = e.state !== 'dying' && e.hp > 0;

  b.state = e.state;
  b.stateTimer = e.stateTimer;
  b.alertness = e.alertness;
  b.targetX = e.targetX;
  b.targetY = e.targetY;
  b.targetKind = e.targetKind;
  b.targetEntityId = e.targetEntityId;
  b.koTimer = e.koTimer;
  b.lodTier = computeEntityLodTier(e.x, e.y, px, py);
}

export function syncNpcComponent(
  store: WorldEntitiesStore,
  n: NpcEntity,
  px: number,
  py: number
): void {
  const t = store.transforms.get(n.id);
  const h = store.health.get(n.id);
  const b = store.npcBrains.get(n.id);
  const s = store.npcSocial.get(n.id);
  if (!t || !h || !b || !s) {
    registerNpcInStore(store, n, px, py);
    return;
  }
  t.x = n.x;
  t.y = n.y;
  t.zoneId = n.zoneId;
  t.walkPhase = n.walkPhase;

  h.hp = n.hp;
  h.hitFlash = n.hitFlash;
  h.alive = n.alive;

  b.activity = n.activity;
  b.aiTimer = n.aiTimer;
  b.attackCooldown = n.attackCooldown;
  b.ammo = n.ammo;
  b.hostileToPlayer = n.hostileToPlayer;
  b.lodTier = computeEntityLodTier(n.x, n.y, px, py);

  s.opinion = n.opinion;
  s.immunityKnown = n.immunityKnown;
  s.trustMemory = n.trustMemory;
  s.dialogueLine = n.dialogueLine;
}

export function syncEntitiesStore(world: WorldState): void {
  const store = world.entities;
  const px = world.player.x;
  const py = world.player.y;

  for (let i = 0; i < world.enemies.length; i++) {
    syncEnemyComponent(store, world.enemies[i], px, py);
  }

  for (let i = 0; i < world.npcs.length; i++) {
    syncNpcComponent(store, world.npcs[i], px, py);
  }
}

export function createEnemyFromCatalog(
  id: string,
  archetype: EnemyArchetype,
  x: number,
  y: number,
  zoneId: ZoneId,
  walkPhase = 0
): EnemyEntity {
  const def = ENEMY_ARCHETYPE_CATALOG[archetype];
  return {
    id,
    archetype,
    name: def.name,
    zoneId,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: def.maxHp,
    maxHp: def.maxHp,
    speed: def.speed,
    damage: def.damage,
    alertness: 0,
    targetX: x,
    targetY: y,
    targetKind: 'none',
    state: 'idle',
    stateTimer: 0,
    hitFlash: 0,
    walkPhase,
    koTimer: 0,
    facingX: 0,
    facingY: 1,
  };
}

export function createNpcFromProfile(
  profileId: string,
  opts: {
    x: number;
    y: number;
    zoneId: ZoneId;
    opinion: number;
    activity: NpcActivity;
    trustMemory: string;
    aiTimer: number;
    dialogueLine?: string;
  }
): NpcEntity {
  const prof = NPC_PROFILE_CATALOG[profileId];
  return {
    id: prof.id,
    name: prof.name,
    faction: prof.faction,
    tier: prof.tier,
    role: prof.role,
    alignment: prof.alignment,
    isImmune: prof.isImmune,
    immunityKnown: false,
    personality: prof.personality,
    fear: prof.fear,
    goal: prof.goal,
    zoneId: opts.zoneId,
    x: opts.x,
    y: opts.y,
    homeX: opts.x,
    homeY: opts.y,
    hp: prof.maxHp,
    maxHp: prof.maxHp,
    needs: {
      hunger: 20,
      thirst: 20,
      fatigue: 15,
      security: 65,
      mental: 70,
    },
    combatDamage: prof.combatDamage,
    hasFirearm: prof.hasFirearm,
    ammo: prof.startingAmmo,
    attackCooldown: 0,
    opinion: opts.opinion,
    trustMemory: opts.trustMemory,
    activity: opts.activity,
    knownFacts: prof.startingFactIds
      .map((fid) => INITIAL_FACTS[fid])
      .filter(Boolean),
    offerItemId: prof.offerItemId,
    wantsItemId: prof.wantsItemId,
    hitFlash: 0,
    walkPhase: 0,
    facingX: 0,
    facingY: 1,
    attackAnimTimer: 0,
    attackAnimKind: 'none',
    aiTimer: opts.aiTimer,
    hostileToPlayer: false,
    alive: true,
    dialogueLine: opts.dialogueLine ?? prof.defaultDialogueLine,
  };
}

export function createProceduralNpc(
  id: string,
  opts: {
    x: number;
    y: number;
    zoneId: ZoneId;
    rng: () => number;
  }
): NpcEntity {
  const { rng } = opts;
  const first =
    PROCEDURAL_NPC_FIRST_NAMES[Math.floor(rng() * PROCEDURAL_NPC_FIRST_NAMES.length)];
  const last =
    PROCEDURAL_NPC_LAST_NAMES[Math.floor(rng() * PROCEDURAL_NPC_LAST_NAMES.length)];
  const tpl = PROCEDURAL_NPC_ROLES[Math.floor(rng() * PROCEDURAL_NPC_ROLES.length)];
  const factKeys = Object.keys(INITIAL_FACTS);
  const randomFact =
    rng() < 0.55 && factKeys.length > 0
      ? INITIAL_FACTS[factKeys[Math.floor(rng() * factKeys.length)]]
      : null;

  return {
    id,
    name: `${first} ${last}`,
    faction: tpl.faction,
    tier: 'comun',
    role: tpl.role,
    alignment: tpl.alignment,
    isImmune: rng() < 0.06,
    immunityKnown: false,
    personality: tpl.personality,
    fear: tpl.fear,
    goal: tpl.goal,
    zoneId: opts.zoneId,
    x: opts.x,
    y: opts.y,
    homeX: opts.x,
    homeY: opts.y,
    hp: 90 + Math.floor(rng() * 30),
    maxHp: 110,
    needs: {
      hunger: 15 + Math.floor(rng() * 35),
      thirst: 15 + Math.floor(rng() * 35),
      fatigue: 10 + Math.floor(rng() * 25),
      security: 55 + Math.floor(rng() * 25),
      mental: 60 + Math.floor(rng() * 25),
    },
    combatDamage: tpl.combatDamage,
    hasFirearm: tpl.hasFirearm,
    ammo: tpl.hasFirearm ? 8 + Math.floor(rng() * 10) : 0,
    attackCooldown: 0,
    opinion: Math.floor(rng() * 31) - 10,
    trustMemory: 'Superviviente errante encontrado en la región.',
    activity: rng() < 0.5 ? 'viajando' : 'recolectando',
    knownFacts: randomFact ? [randomFact] : [],
    offerItemId: tpl.offerItemId,
    wantsItemId: tpl.wantsItemId,
    hitFlash: 0,
    walkPhase: rng() * 6,
    facingX: 0,
    facingY: 1,
    attackAnimTimer: 0,
    attackAnimKind: 'none',
    aiTimer: 1 + rng() * 2.5,
    hostileToPlayer: false,
    isProcedural: true,
    alive: true,
    dialogueLine: tpl.line,
  };
}

export interface CharacterCreationConfig {
  name: string;
  profession: ProfessionId;
  traits: TraitId[];
  startZone: ZoneId;
}

export interface PlayerInputState {
  moveX: number;
  moveY: number;
  sprint: boolean;
  crouch: boolean;
  attackJustPressed: boolean;
  toggleWeaponJustPressed: boolean;
}

export interface StepEvents {
  sfx: Array<
    | 'step'
    | 'melee'
    | 'gunshot'
    | 'hit'
    | 'hurt'
    | 'clue'
    | 'pickup'
    | 'death'
    | 'telegraph'
  >;
  particleBursts: Array<{
    x: number;
    y: number;
    color: string;
    count: number;
    speed: number;
  }>;
  spawnedProjectiles: Projectile[];
}

export function createStepEvents(): StepEvents {
  return {
    sfx: [],
    particleBursts: [],
    spawnedProjectiles: [],
  };
}

export interface SpecialDialogueOption {
  id: string;
  tag: string;
  label: string;
  description: string;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function tileAt(world: WorldState, tx: number, ty: number): TileData | null {
  const ix = Math.floor(tx);
  const iy = Math.floor(ty);
  if (world.player.currentInteriorId) {
    const interior = world.interiors[world.player.currentInteriorId];
    if (!interior) return null;
    if (ix < 0 || iy < 0 || ix >= interior.width || iy >= interior.height) return null;
    return interior.tiles[iy * interior.width + ix] ?? null;
  }
  return getExteriorTile(world, ix, iy);
}

export function isWalkableAt(world: WorldState, x: number, y: number): boolean {
  const t = tileAt(world, x, y);
  return t !== null && t.walkable;
}

export function getZoneAt(world: WorldState, x: number, y: number): ZoneState {
  if (world.player.currentInteriorId) {
    const interior = world.interiors[world.player.currentInteriorId];
    if (interior && world.zones[interior.zoneId]) {
      return world.zones[interior.zoneId];
    }
  }
  let best: ZoneState = world.zones.bosque;
  let bestDist = Infinity;
  for (const z of Object.values(world.zones)) {
    if (z.id === 'bosque') continue;
    const d = dist(x, y, z.centerX, z.centerY);
    if (d <= z.radius && d < bestDist) {
      bestDist = d;
      best = z;
    }
  }
  return best;
}

export function addChronicle(
  world: WorldState,
  tier: 'personal' | 'regional' | 'global',
  text: string
): void {
  world.chronicle.unshift({
    id: `chr_${world.totalHoursElapsed}_${world.chronicle.length}_${Math.floor(Math.random() * 999)}`,
    day: world.day,
    hour: Math.floor(world.hour),
    tier,
    text,
  });
  if (world.chronicle.length > 70) {
    world.chronicle.length = 70;
  }
}

export function addInventoryItem(
  inventory: InventoryItem[],
  item: Omit<InventoryItem, 'quantity'>,
  qty: number
): void {
  if (qty <= 0) return;
  const existing = inventory.find((i) => i.id === item.id);
  if (existing) {
    existing.quantity += qty;
  } else {
    inventory.push({ ...item, quantity: qty });
  }
}

export function consumeInventoryItem(
  inventory: InventoryItem[],
  itemId: string,
  qty = 1
): boolean {
  const idx = inventory.findIndex((i) => i.id === itemId);
  if (idx === -1 || inventory[idx].quantity < qty) return false;
  inventory[idx].quantity -= qty;
  if (inventory[idx].quantity <= 0) {
    inventory.splice(idx, 1);
  }
  return true;
}

export function getItemCount(inventory: InventoryItem[], itemId: string): number {
  return inventory.find((i) => i.id === itemId)?.quantity ?? 0;
}

export function computeTraitBalance(traitIds: TraitId[]): number {
  let sum = 0;
  for (const id of traitIds) {
    const def = TRAITS.find((t) => t.id === id);
    if (def) sum += def.cost;
  }
  return sum;
}

export const ALL_EQUIPMENT_SLOTS: EquipmentSlot[] = [
  'melee',
  'ranged',
  'armor',
  'utility',
  'tool',
  'accessory',
];

export function createDefaultLimbs(): PlayerBodyLimbs {
  const limbs = {} as PlayerBodyLimbs;
  for (let i = 0; i < LIMB_METADATA.length; i++) {
    const m = LIMB_METADATA[i];
    limbs[m.id] = {
      id: m.id,
      label: m.label,
      hp: 100,
      maxHp: 100,
      bleeding: false,
      fractured: false,
      infected: false,
      bandaged: false,
    };
  }
  return limbs;
}

export function getPlayerLimbModifiers(p: PlayerCharacter) {
  const limbs = p.limbs;
  if (!limbs) {
    return {
      moveMult: 1,
      meleeMult: 1,
      spreadPenalty: 0,
      cooldownMult: 1,
      bleedingLimbCount: p.bleeding ? 1 : 0,
      fracturedLimbCount: 0,
      infectedLimbCount: 0,
    };
  }

  let legPenalty = 0;
  if (limbs.leftLeg.hp < 65 || limbs.leftLeg.fractured) {
    legPenalty += limbs.leftLeg.fractured ? 0.22 : (65 - limbs.leftLeg.hp) * 0.0025;
  }
  if (limbs.rightLeg.hp < 65 || limbs.rightLeg.fractured) {
    legPenalty += limbs.rightLeg.fractured ? 0.22 : (65 - limbs.rightLeg.hp) * 0.0025;
  }

  let armPenalty = 0;
  if (limbs.leftArm.hp < 65 || limbs.leftArm.fractured) {
    armPenalty += limbs.leftArm.fractured ? 0.16 : (65 - limbs.leftArm.hp) * 0.002;
  }
  if (limbs.rightArm.hp < 65 || limbs.rightArm.fractured) {
    armPenalty += limbs.rightArm.fractured ? 0.2 : (65 - limbs.rightArm.hp) * 0.0025;
  }

  const headConcussed = limbs.head.hp < 55;
  let bleedingLimbCount = 0;
  let fracturedLimbCount = 0;
  let infectedLimbCount = 0;
  for (let i = 0; i < LIMB_METADATA.length; i++) {
    const l = limbs[LIMB_METADATA[i].id];
    if (l.bleeding) bleedingLimbCount++;
    if (l.fractured) fracturedLimbCount++;
    if (l.infected) infectedLimbCount++;
  }

  return {
    moveMult: clamp(1 - legPenalty, 0.58, 1),
    meleeMult: clamp(1 - armPenalty, 0.62, 1),
    spreadPenalty: armPenalty * 0.35 + (headConcussed ? 0.08 : 0),
    cooldownMult: clamp(1 + armPenalty * 0.7, 1, 1.45),
    bleedingLimbCount,
    fracturedLimbCount,
    infectedLimbCount,
  };
}

export function computePlayerScentRadius(world: WorldState): number {
  const p = world.player;
  const stats = getPlayerCombatStats(p);
  const limbs = getPlayerLimbModifiers(p);
  let scent =
    1.8 +
    (p.bloodiness / 100) * 7.2 +
    (p.dirtiness / 100) * 3.8 +
    (p.bleeding || limbs.bleedingLimbCount > 0 ? 4.0 : 0);

  if (!p.currentInteriorId) {
    if (world.weather === 'tormenta') scent *= 0.55;
    else if (world.weather === 'lluvia') scent *= 0.68;
    else if (world.weather === 'niebla_toxica') scent *= 0.92;
  } else {
    scent *= 0.65;
  }

  if (p.traits.includes('sigiloso')) scent *= 0.85;
  scent *= 1 - stats.radResist * 0.38;
  return clamp(scent, 1.4, 16.5);
}

export function getPlayerCombatStats(p: PlayerCharacter) {
  const prof = PROFESSIONS.find((pr) => pr.id === p.profession) ?? PROFESSIONS[0];
  let meleeBonusDmg = 0;
  let meleeRangeBonus = 0;
  let armorSum = 0;
  let radResistSum = 0;
  let bleedResistSum = 0;
  let visionBonus = 0;
  let speedBonus = 0;
  let staminaCostMult = 1;
  let repairBonus = 0;
  let lootBonus = 0;

  for (let i = 0; i < ALL_EQUIPMENT_SLOTS.length; i++) {
    const slot = ALL_EQUIPMENT_SLOTS[i];
    const eq = p.equipment[slot]?.equipStats;
    if (!eq) continue;
    if (slot !== 'ranged') {
      meleeBonusDmg += eq.damageBonus ?? 0;
      meleeRangeBonus += eq.rangeBonus ?? 0;
    }
    armorSum += eq.armor ?? 0;
    radResistSum += eq.radResist ?? 0;
    bleedResistSum += eq.bleedResist ?? 0;
    visionBonus += eq.visionBonus ?? 0;
    speedBonus += eq.speedBonus ?? 0;
    if (eq.staminaCostMult !== undefined) {
      staminaCostMult *= eq.staminaCostMult;
    }
    repairBonus += eq.repairBonus ?? 0;
    lootBonus += eq.lootBonus ?? 0;
  }

  const rangedStats = p.equipment.ranged?.equipStats;
  const meleeStats = p.equipment.melee?.equipStats;
  const limbMods = getPlayerLimbModifiers(p);

  return {
    meleeDamage: Math.round(
      (18 + prof.meleeBonus + (p.traits.includes('fuerte') ? 8 : 0) + meleeBonusDmg) *
        limbMods.meleeMult
    ),
    meleeRange: 2.1 + meleeRangeBonus,
    meleeCooldown: (meleeStats?.attackCooldown ?? 0.46) * limbMods.cooldownMult,
    rangedDamage: 34 + prof.rangedBonus + (rangedStats?.damageBonus ?? 0),
    rangedNoise: 14.5 + (rangedStats?.noiseDelta ?? 0),
    rangedCooldown: (rangedStats?.attackCooldown ?? 0.42) * limbMods.cooldownMult,
    projectileSpeed: rangedStats?.projectileSpeed ?? 15,
    pellets: Math.max(1, rangedStats?.pellets ?? 1),
    rangedSpread: (rangedStats?.spread ?? 0.03) + limbMods.spreadPenalty,
    armorReduction: clamp(armorSum, 0, 0.65),
    radResist: clamp(radResistSum, 0, 0.85),
    bleedResist: clamp(bleedResistSum, 0, 0.85),
    visionBonus: Math.max(0, visionBonus - (p.limbs?.head?.hp < 50 ? 0.35 : 0)),
    speedBonus: clamp(speedBonus, -0.3, 0.5),
    limbMoveMult: limbMods.moveMult,
    staminaCostMult: clamp(staminaCostMult, 0.4, 1.8),
    repairBonus: clamp(repairBonus, 0, 1.5),
    lootBonus: clamp(lootBonus, 0, 1.5),
  };
}

export function equipInventoryItem(world: WorldState, itemId: string): string | null {
  const p = world.player;
  const item = p.inventory.find((i) => i.id === itemId);
  if (!item || !item.equipStats) return null;

  const slot = item.equipStats.slot;
  const previous = p.equipment[slot];
  if (previous && previous.id === item.id) {
    return `${item.name} ya está equipado.`;
  }

  consumeInventoryItem(p.inventory, item.id, 1);
  if (previous) {
    addInventoryItem(p.inventory, previous, 1);
  }
  p.equipment[slot] = { ...item, quantity: 1 };
  if (slot === 'ranged' && getItemCount(p.inventory, 'municion') > 0) {
    p.weaponMode = 'ranged';
  }
  return `Equipado: ${item.name}.`;
}

export function unequipSlot(world: WorldState, slot: EquipmentSlot): string | null {
  const p = world.player;
  const current = p.equipment[slot];
  if (!current) return null;
  p.equipment[slot] = null;
  addInventoryItem(p.inventory, current, 1);
  if (slot === 'ranged' && p.weaponMode === 'ranged') {
    p.weaponMode = 'melee';
  }
  return `Guardado en mochila: ${current.name}.`;
}

export function createPlayer(
  config: CharacterCreationConfig,
  spawnX: number,
  spawnY: number,
  rng: () => number
): PlayerCharacter {
  const prof = PROFESSIONS.find((p) => p.id === config.profession) ?? PROFESSIONS[0];
  const hasStrong = config.traits.includes('fuerte');
  const maxHp = 100 + prof.bonusHp + (hasStrong ? 20 : 0);
  const inventory: InventoryItem[] = prof.startingItems.map((it) => ({ ...it }));
  const knownFactIds: string[] = [];
  if (config.profession === 'cientifico') knownFactIds.push('fact_lab_a');
  if (config.profession === 'mecanico') knownFactIds.push('fact_ruta_exterior');

  const equipment: PlayerCharacter['equipment'] = {
    melee: null,
    ranged: null,
    armor: null,
    utility: null,
    tool: null,
    accessory: null,
  };
  if (prof.startingEquipment) {
    for (const slot of ALL_EQUIPMENT_SLOTS) {
      const tmplId = prof.startingEquipment[slot];
      if (tmplId && ITEM_TEMPLATES[tmplId]) {
        equipment[slot] = { ...ITEM_TEMPLATES[tmplId], quantity: 1 };
      }
    }
  }

  return {
    id: `surv_${Date.now()}_${Math.floor(rng() * 1000)}`,
    name: config.name.trim() || 'Superviviente',
    profession: prof.id,
    traits: [...config.traits],
    isImmune: rng() < 0.08,
    immunityDiscovered: false,
    x: spawnX + 0.5,
    y: spawnY + 0.5,
    vx: 0,
    vy: 0,
    facingX: 0,
    facingY: 1,
    hp: maxHp,
    maxHp,
    limbs: createDefaultLimbs(),
    dirtiness: 8,
    bloodiness: 0,
    scentRadius: 2.1,
    hunger: 14,
    thirst: 16,
    stamina: 100,
    infection: 0,
    bleeding: false,
    morale: 78,
    crouching: false,
    weaponMode:
      equipment.ranged && getItemCount(inventory, 'municion') > 0 ? 'ranged' : 'melee',
    attackCooldown: 0,
    attackAnimTimer: 0,
    attackAnimDuration: 0.25,
    attackAnimKind: 'none',
    hitFlash: 0,
    walkPhase: 0,
    noiseLevel: 0,
    equipment,
    inventory,
    knownClueIds: [],
    knownFactIds,
    rumors: [],
    activeVehicleId: null,
    currentInteriorId: null,
    exteriorReturnX: spawnX + 0.5,
    exteriorReturnY: spawnY + 0.5,
    daysSurvived: 0,
    kills: 0,
    npcHelpedCount: 0,
    npcHarmedCount: 0,
    alive: true,
  };
}

export function createWorld(
  config: CharacterCreationConfig,
  seed = 20261210
): WorldState {
  const rng = mulberry32(seed);
  const zones: Record<ZoneId, ZoneState> = {} as Record<ZoneId, ZoneState>;
  for (const z of ZONE_DEFINITIONS) {
    zones[z.id] = {
      id: z.id,
      name: z.name,
      centerX: z.x,
      centerY: z.y,
      radius: z.radius,
      infectionLevel: z.baseInfection,
      radiationLevel: z.baseRadiation,
      corpseDensity: z.id === 'ciudad' ? 45 : z.id === 'hospital' ? 35 : 10,
      humanActivity: z.id === 'militar' || z.id === 'gasolinera' || z.id === 'aeropuerto' ? 35 : 15,
      controlledBy:
        z.id === 'militar'
          ? 'militares'
          : z.id === 'gasolinera'
            ? 'comerciantes'
            : z.id === 'rural'
              ? 'supervivientes'
              : undefined,
      description: z.description,
    };
  }

  const interiors = buildAllInteriors();
  const startLoc =
    START_LOCATIONS.find((l) => l.id === config.startZone) ?? START_LOCATIONS[0];
  const player = createPlayer(config, startLoc.spawnX, startLoc.spawnY, rng);

  // Zero scattered outdoor ground crates! All exterior loot lives in vehicle trunks or legacy graves.
  const containers: WorldContainer[] = [];

  // Vehicles distributed at realistic roadways, airport aprons & roadside stops
  const vehicles: VehicleEntity[] = [
    {
      id: 'veh_bici_pueblo',
      kind: 'bicicleta',
      name: 'Bicicleta de montaña',
      zoneId: 'pueblo',
      x: 1742.5,
      y: 2008.5,
      facingX: 1,
      facingY: 0,
      maxSpeed: 8.2,
      fuel: 100,
      condition: 94,
      noiseRadius: 2.8,
      trunkItems: [],
    },
    {
      id: 'veh_coche_ciudad',
      kind: 'coche',
      name: 'Patrulla Distrito Central',
      zoneId: 'ciudad',
      x: 1744.5,
      y: 1742.5,
      facingX: 1,
      facingY: 0,
      maxSpeed: 12.6,
      fuel: 48,
      condition: 80,
      noiseRadius: 11.5,
      trunkItems: [
        { ...ITEM_TEMPLATES.municion, quantity: 6 },
        { ...ITEM_TEMPLATES.vendaje, quantity: 2 },
      ],
    },
    {
      id: 'veh_coche_ciudad_2',
      kind: 'coche',
      name: 'Sedán Urbano Oeste',
      zoneId: 'ciudad',
      x: 1716.5,
      y: 1742.5,
      facingX: 0,
      facingY: 1,
      maxSpeed: 12.0,
      fuel: 44,
      condition: 76,
      noiseRadius: 11.5,
      trunkItems: [
        { ...ITEM_TEMPLATES.agua, quantity: 2 },
        { ...ITEM_TEMPLATES.chatarra, quantity: 2 },
      ],
    },
    {
      id: 'veh_coche_ruta9',
      kind: 'coche',
      name: 'Sedán civil Ruta 9',
      zoneId: 'gasolinera',
      x: 2003.5,
      y: 2001.5,
      facingX: 1,
      facingY: 0,
      maxSpeed: 12.8,
      fuel: 65,
      condition: 84,
      noiseRadius: 11.5,
      trunkItems: [
        { ...ITEM_TEMPLATES.agua, quantity: 2 },
        { ...ITEM_TEMPLATES.combustible, quantity: 1 },
      ],
    },
    {
      id: 'veh_moto_hospital',
      kind: 'moto',
      name: 'Moto de reparto médico',
      zoneId: 'hospital',
      x: 2004.5,
      y: 1745.5,
      facingX: 0,
      facingY: 1,
      maxSpeed: 13.5,
      fuel: 62,
      condition: 86,
      noiseRadius: 12.5,
      trunkItems: [{ ...ITEM_TEMPLATES.vendaje, quantity: 2 }],
    },
    {
      id: 'veh_camion_rural',
      kind: 'camion',
      name: 'Camión de carga agrícola',
      zoneId: 'rural',
      x: 1738.5,
      y: 2258.5,
      facingX: 1,
      facingY: 0,
      maxSpeed: 10.6,
      fuel: 54,
      condition: 76,
      noiseRadius: 14,
      trunkItems: [
        { ...ITEM_TEMPLATES.racion, quantity: 2 },
        { ...ITEM_TEMPLATES.chatarra, quantity: 2 },
      ],
    },
    {
      id: 'veh_coche_militar',
      kind: 'coche',
      name: 'Todoterreno Bastión',
      zoneId: 'militar',
      x: 2258.5,
      y: 1746.5,
      facingX: -1,
      facingY: 0,
      maxSpeed: 13.2,
      fuel: 72,
      condition: 94,
      noiseRadius: 11.5,
      trunkItems: [
        { ...ITEM_TEMPLATES.municion, quantity: 4 },
        { ...ITEM_TEMPLATES.racion, quantity: 1 },
      ],
    },
    {
      id: 'veh_pickup_presa',
      kind: 'camion',
      name: 'Camioneta de la Presa',
      zoneId: 'presa',
      x: 2002.5,
      y: 2143.5,
      facingX: 1,
      facingY: 0,
      maxSpeed: 11.0,
      fuel: 45,
      condition: 74,
      noiseRadius: 13.5,
      trunkItems: [
        { ...ITEM_TEMPLATES.chatarra, quantity: 3 },
        { ...ITEM_TEMPLATES.combustible, quantity: 1 },
      ],
    },
    {
      id: 'veh_coche_aeropuerto',
      kind: 'coche',
      name: 'Vehículo de Pista Ala Rota',
      zoneId: 'aeropuerto',
      x: 2254.5,
      y: 2004.5,
      facingX: 1,
      facingY: 0,
      maxSpeed: 13.8,
      fuel: 68,
      condition: 90,
      noiseRadius: 11.5,
      trunkItems: [
        { ...ITEM_TEMPLATES.combustible, quantity: 1 },
        { ...ITEM_TEMPLATES.linterna, quantity: 1 },
      ],
    },
    {
      id: 'veh_camion_aeropuerto',
      kind: 'camion',
      name: 'Camión Cisterna Aéreo',
      zoneId: 'aeropuerto',
      x: 2270.5,
      y: 2004.5,
      facingX: -1,
      facingY: 0,
      maxSpeed: 11.2,
      fuel: 80,
      condition: 82,
      noiseRadius: 14,
      trunkItems: [
        { ...ITEM_TEMPLATES.combustible, quantity: 2 },
        { ...ITEM_TEMPLATES.chatarra, quantity: 3 },
      ],
    },
    {
      id: 'veh_moto_parador',
      kind: 'moto',
      name: 'Moto del Parador Norte',
      zoneId: 'bosque',
      x: 1872.5,
      y: 1738.5,
      facingX: 1,
      facingY: 0,
      maxSpeed: 13.2,
      fuel: 58,
      condition: 82,
      noiseRadius: 12.5,
      trunkItems: [{ ...ITEM_TEMPLATES.agua, quantity: 2 }],
    },
  ];

  const nests: NestEntity[] = [
    {
      id: 'nest_pantano',
      zoneId: 'nido',
      name: 'Nido del Pantano',
      x: 2130,
      y: 2370,
      level: 1,
      growth: 25,
      active: true,
    },
    {
      id: 'nest_ciudad',
      zoneId: 'ciudad',
      name: 'Foco Subterráneo Central',
      x: 1708,
      y: 1770,
      level: 1,
      growth: 15,
      active: true,
    },
    {
      id: 'nest_aeropuerto',
      zoneId: 'aeropuerto',
      name: 'Colmena de Hangar Este',
      x: 2302,
      y: 2022,
      level: 1,
      growth: 10,
      active: true,
    },
  ];

  const npcs: NpcEntity[] = [
    createNpcFromProfile('npc_elena', {
      zoneId: 'hospital',
      x: 2002.5,
      y: 1743.5,
      opinion: 10,
      activity: 'investigando',
      trustMemory: 'Aún evalúa si buscas conocimiento o botín.',
      aiTimer: 1,
    }),
    createNpcFromProfile('npc_vargas', {
      zoneId: 'militar',
      x: 2257.5,
      y: 1744.5,
      opinion: -5,
      activity: 'patrullando',
      trustMemory: 'Desconfía de civiles sin salvoconducto.',
      aiTimer: 1.5,
    }),
    createNpcFromProfile('npc_kael', {
      zoneId: 'gasolinera',
      x: 2001.5,
      y: 1997.5,
      opinion: 15,
      activity: 'comerciando',
      trustMemory: 'Respeta a quien trae combustible o chatarra.',
      aiTimer: 2,
    }),
    createNpcFromProfile('npc_valeria', {
      zoneId: 'aeropuerto',
      x: 2251.5,
      y: 2003.5,
      opinion: 18,
      activity: 'patrullando',
      trustMemory: 'Busca módulos de radio para la torre de control.',
      aiTimer: 1.6,
    }),
    createNpcFromProfile('npc_mateo', {
      zoneId: 'rural',
      x: 1735.5,
      y: 2255.5,
      opinion: 5,
      activity: 'oculto',
      trustMemory: 'Evita hablar sobre su salud.',
      aiTimer: 1.8,
    }),
    createNpcFromProfile('npc_clara', {
      zoneId: 'pueblo',
      x: 1734.5,
      y: 2013.5,
      opinion: 25,
      activity: 'recolectando',
      trustMemory: 'Recibe con calma a todo herido.',
      aiTimer: 1.2,
    }),
    createNpcFromProfile('npc_bruno', {
      zoneId: 'pueblo',
      x: 1748.5,
      y: 2012.5,
      opinion: 30,
      activity: 'patrullando',
      trustMemory: 'A diferencia de Vargas, defiende a los vecinos.',
      aiTimer: 2.1,
    }),
    createNpcFromProfile('npc_cuervo', {
      zoneId: 'presa',
      x: 1996.5,
      y: 2143.5,
      opinion: -35,
      activity: 'patrullando',
      trustMemory: 'Solo entiende fuerza o sobornos.',
      aiTimer: 1.5,
    }),
    createNpcFromProfile('npc_sara', {
      zoneId: 'ciudad',
      x: 1743.5,
      y: 1744.5,
      opinion: 20,
      activity: 'recolectando',
      trustMemory: 'Valora el sigilo.',
      aiTimer: 1.4,
    }),
    createNpcFromProfile('npc_hector', {
      zoneId: 'ciudad',
      x: 1731.5,
      y: 1754.5,
      opinion: 12,
      activity: 'defendiendo',
      trustMemory: 'Respeta a quien mantiene las barricadas.',
      aiTimer: 1.7,
      dialogueLine:
        'Si entras en la armería revisa el armero y el mostrador. Hay escopetas y chalecos para aguantar los bloqueos.',
    }),
  ];

  const settlements: Settlement[] = [
    {
      id: 'set_sauce',
      name: 'Comuna El Sauce',
      zoneId: 'rural',
      x: 1732,
      y: 2255,
      foundedBy: 'Vecinos del Valle',
      claimedBuildingId: 'int_rural_granero',
      claimedBuildingName: 'Granja y Granero El Sauce',
      claimedFaction: 'supervivientes',
      fortificationLevel: 2,
      population: 12,
      foodStock: 26,
      waterStock: 24,
      powerLevel: 65,
      wallIntegrity: 82,
      defense: 22,
      morale: 64,
      activeDilemma: SETTLEMENT_DILEMMAS[0],
    },
  ];

  const world: WorldState = {
    seed,
    mapWidth: MAP_WIDTH,
    mapHeight: MAP_HEIGHT,
    day: 1,
    hour: 8.5,
    totalHoursElapsed: 0,
    stage: 'caos',
    weather: 'despejado',
    weatherTimer: 6,
    globalDifficulty: 1,
    tileMutations: {},
    chunkCache: new Map<number, TileData[]>(),
    interiors,
    zones,
    player,
    entities: createEmptyEntitiesStore(),
    npcs,
    enemies: [],
    vehicles,
    nests,
    containers,
    cluesCatalog: JSON.parse(JSON.stringify(INITIAL_CLUES)),
    factsCatalog: JSON.parse(JSON.stringify(INITIAL_FACTS)),
    lostInformation: [],
    settlements,
    legacies: [],
    chronicle: [
      {
        id: 'chr_init_1',
        day: 1,
        hour: 8,
        tier: 'global',
        text: 'Etapa 1 (Caos): El colapso avanza en todo el condado. Pueblos, autopistas y aeropuerto siguen en pie.',
      },
      {
        id: 'chr_init_2',
        day: 1,
        hour: 8,
        tier: 'personal',
        text: `${player.name} despierta en ${startLoc.name}. Explora edificios reales, armerías, campos de tiro y rutas entre pueblos.`,
      },
    ],
    endings: {
      cientifico: 12,
      militar: 15,
      comercial: 14,
      comunitario: 16,
      evolutivo: 8,
      colapso: 22,
    },
    reachedEndings: [],
    simTickAccumulator: 0,
    hourAccumulator: 0,
    hitstopTimer: 0,
    cameraTrauma: 0,
    soundRings: [],
    floatingTexts: [],
    activeDialogueNpcId: null,
    activeContainerId: null,
  };

  // Spawn 6 randomized wandering survivors across varied county hubs & highways
  for (let rIdx = 0; rIdx < 6; rIdx++) {
    const zPick = ZONE_DEFINITIONS[Math.floor(rng() * (ZONE_DEFINITIONS.length - 2))];
    for (let attempt = 0; attempt < 8; attempt++) {
      const ang = rng() * Math.PI * 2;
      const rad = 14 + rng() * Math.max(20, zPick.radius * 0.65);
      const nx = Math.floor(zPick.x + Math.cos(ang) * rad) + 0.5;
      const ny = Math.floor(zPick.y + Math.sin(ang) * rad) + 0.5;
      const t = getExteriorTile(world, Math.floor(nx), Math.floor(ny));
      if (!t.walkable) continue;
      const wanderer = createProceduralNpc(`npc_wand_${seed}_${rIdx}`, {
        x: nx,
        y: ny,
        zoneId: zPick.id,
        rng,
      });
      npcs.push(wanderer);
      registerNpcInStore(world.entities, wanderer, player.x, player.y);
      break;
    }
  }

  for (const n of npcs) {
    registerNpcInStore(world.entities, n, player.x, player.y);
  }

  // Campfires at safe hubs & real building fortification for Comuna El Sauce
  mutateExteriorTile(world, 1738, 2254, { prop: 'campfire', walkable: false });
  mutateExteriorTile(world, 1998, 2002, { prop: 'campfire', walkable: false });
  fortifyBuildingPerimeter(world, 'int_rural_granero', 2, 'supervivientes');

  for (const loc of START_LOCATIONS) {
    clearExteriorAreaWalkable(world, loc.spawnX, loc.spawnY, 2);
  }
  for (const n of npcs) {
    clearExteriorAreaWalkable(world, Math.floor(n.x), Math.floor(n.y), 1);
  }

  // Spawn enemies across all town/POI radii and roadside checkpoints (kept >= 8.5 tiles from spawns & NPCs)
  const spawnEnemy = (
    archetype: EnemyArchetype,
    x: number,
    y: number,
    zoneId: ZoneId
  ) => {
    if (dist(x, y, player.x, player.y) < 8.5) return;
    if (START_LOCATIONS.some((loc) => dist(x, y, loc.spawnX, loc.spawnY) < 8.5)) return;
    if (npcs.some((n) => dist(x, y, n.x, n.y) < 8.5)) return;
    const t = getExteriorTile(world, Math.floor(x), Math.floor(y));
    if (!t.walkable) return;
    const enemy = createEnemyFromCatalog(
      `enm_${world.enemies.length}_${archetype}`,
      archetype,
      x,
      y,
      zoneId,
      rng() * 6
    );
    world.enemies.push(enemy);
    registerEnemyInStore(world.entities, enemy, player.x, player.y);
  };

  for (let i = 0; i < 240; i++) {
    const zPick = ZONE_DEFINITIONS[Math.floor(rng() * (ZONE_DEFINITIONS.length - 1))];
    const ang = rng() * Math.PI * 2;
    const rad = rng() * (zPick.radius * 0.8);
    const ex = Math.floor(zPick.x + Math.cos(ang) * rad) + 0.5;
    const ey = Math.floor(zPick.y + Math.sin(ang) * rad) + 0.5;
    let archetype: EnemyArchetype = 'errante';
    if (zPick.id === 'laboratorio_b' || zPick.id === 'laboratorio_a') {
      archetype = rng() < 0.5 ? 'aberracion' : 'mutante';
    } else if (zPick.id === 'nido') {
      archetype = rng() < 0.65 ? 'acechador' : 'mutante';
    } else if (zPick.id === 'ciudad' || zPick.id === 'hospital' || zPick.id === 'aeropuerto') {
      archetype = rng() < 0.72 ? 'errante' : 'mutante';
    } else if (zPick.id === 'rural' || zPick.id === 'gasolinera') {
      if (rng() < 0.55) continue;
    }
    spawnEnemy(archetype, ex, ey, zPick.id);
  }

  // Roadside threats along between-town highways & paradores
  for (const stop of [
    [1874, 1744],
    [1876, 2002],
    [2134, 2002],
    [1872, 1870],
    [2130, 1744],
  ]) {
    spawnEnemy('errante', stop[0] + 0.5, stop[1] + 0.5, 'bosque');
    spawnEnemy('errante', stop[0] + 4.5, stop[1] - 3.5, 'bosque');
  }

  // Guaranteed nearby threats on town outskirts so combat encounters happen naturally
  spawnEnemy('errante', 1758.5, 2012.5, 'pueblo');
  spawnEnemy('errante', 1762.5, 1745.5, 'ciudad');
  spawnEnemy('errante', 2022.5, 1748.5, 'hospital');
  spawnEnemy('errante', 2284.5, 2008.5, 'aeropuerto');
  spawnEnemy('errante', 2032.5, 2002.5, 'gasolinera');

  return world;
}

interface SerializedWorldV4 {
  version: 4;
  seed: number;
  day: number;
  hour: number;
  totalHoursElapsed: number;
  stage: WorldStage;
  weather: WeatherType;
  weatherTimer: number;
  globalDifficulty: number;
  zones: Record<ZoneId, ZoneState>;
  player: PlayerCharacter;
  npcs: NpcEntity[];
  enemies: EnemyEntity[];
  vehicles: VehicleEntity[];
  nests: NestEntity[];
  containers: WorldContainer[];
  cluesCatalog: WorldState['cluesCatalog'];
  factsCatalog: WorldState['factsCatalog'];
  lostInformation: WorldState['lostInformation'];
  settlements: Settlement[];
  legacies: LegacyRecord[];
  chronicle: WorldState['chronicle'];
  endings: WorldState['endings'];
  reachedEndings: EndingId[];
  interiorStates: Record<
    string,
    {
      generatorFixed: boolean;
      lootedContainerIds: string[];
      containerItems: Record<string, InventoryItem[]>;
    }
  >;
  tileMutations: Record<string, TileMutation>;
}

export function serializeWorld(world: WorldState): string {
  const interiorStates: SerializedWorldV4['interiorStates'] = {};
  for (const [id, interior] of Object.entries(world.interiors)) {
    const containerItems: Record<string, InventoryItem[]> = {};
    const lootedContainerIds: string[] = [];
    for (const c of interior.containers) {
      if (c.looted) lootedContainerIds.push(c.id);
      containerItems[c.id] = c.items;
    }
    interiorStates[id] = {
      generatorFixed: interior.generatorFixed,
      lootedContainerIds,
      containerItems,
    };
  }

  const payload: SerializedWorldV4 = {
    version: 4,
    seed: world.seed,
    day: world.day,
    hour: world.hour,
    totalHoursElapsed: world.totalHoursElapsed,
    stage: world.stage,
    weather: world.weather,
    weatherTimer: world.weatherTimer,
    globalDifficulty: world.globalDifficulty,
    zones: world.zones,
    player: world.player,
    npcs: world.npcs,
    enemies: world.enemies,
    vehicles: world.vehicles,
    nests: world.nests,
    containers: world.containers,
    cluesCatalog: world.cluesCatalog,
    factsCatalog: world.factsCatalog,
    lostInformation: world.lostInformation,
    settlements: world.settlements,
    legacies: world.legacies,
    chronicle: world.chronicle,
    endings: world.endings,
    reachedEndings: world.reachedEndings,
    interiorStates,
    tileMutations: world.tileMutations,
  };

  return JSON.stringify(payload);
}

export function deserializeWorld(raw: string): WorldState | null {
  try {
    const data = JSON.parse(raw) as SerializedWorldV4;
    if (!data || data.version !== 4 || !data.player || !data.zones) return null;

    const interiors = buildAllInteriors();

    for (const [id, st] of Object.entries(data.interiorStates || {})) {
      const interior = interiors[id];
      if (!interior) continue;
      interior.generatorFixed = st.generatorFixed;
      for (const c of interior.containers) {
        if (st.lootedContainerIds.includes(c.id)) {
          c.looted = true;
          const tile = interior.tiles[c.y * interior.width + c.x];
          if (tile) tile.looted = true;
        }
        if (st.containerItems[c.id]) {
          c.items = st.containerItems[c.id];
        }
      }
    }

    data.player.equipment = {
      melee: data.player.equipment?.melee ?? null,
      ranged: data.player.equipment?.ranged ?? null,
      armor: data.player.equipment?.armor ?? null,
      utility: data.player.equipment?.utility ?? null,
      tool: data.player.equipment?.tool ?? null,
      accessory: data.player.equipment?.accessory ?? null,
    };

    const defaultLimbs = createDefaultLimbs();
    if (data.player.limbs) {
      for (const m of LIMB_METADATA) {
        if (data.player.limbs[m.id]) {
          defaultLimbs[m.id] = { ...defaultLimbs[m.id], ...data.player.limbs[m.id] };
        }
      }
    }
    data.player.limbs = defaultLimbs;
    data.player.dirtiness = data.player.dirtiness ?? 8;
    data.player.bloodiness = data.player.bloodiness ?? 0;
    data.player.scentRadius = data.player.scentRadius ?? 2.1;
    data.player.attackAnimTimer = 0;
    data.player.attackAnimDuration = 0.25;
    data.player.attackAnimKind = 'none';

    for (const n of data.npcs) {
      n.facingX = n.facingX ?? 0;
      n.facingY = n.facingY ?? 1;
      n.attackAnimTimer = 0;
      n.attackAnimKind = 'none';
    }

    const restored: WorldState = {
      seed: data.seed,
      mapWidth: MAP_WIDTH,
      mapHeight: MAP_HEIGHT,
      day: data.day,
      hour: data.hour,
      totalHoursElapsed: data.totalHoursElapsed,
      stage: data.stage,
      weather: data.weather,
      weatherTimer: data.weatherTimer,
      globalDifficulty: data.globalDifficulty,
      tileMutations: data.tileMutations || {},
      chunkCache: new Map<number, TileData[]>(),
      interiors,
      zones: data.zones,
      player: data.player,
      entities: createEmptyEntitiesStore(),
      npcs: data.npcs,
      enemies: data.enemies,
      vehicles: data.vehicles,
      nests: data.nests,
      containers: data.containers || [],
      cluesCatalog: data.cluesCatalog,
      factsCatalog: data.factsCatalog,
      lostInformation: data.lostInformation || [],
      settlements: data.settlements || [],
      legacies: data.legacies || [],
      chronicle: data.chronicle || [],
      endings: data.endings,
      reachedEndings: data.reachedEndings || [],
      simTickAccumulator: 0,
      hourAccumulator: 0,
      hitstopTimer: 0,
      cameraTrauma: 0,
      soundRings: [],
      floatingTexts: [],
      activeDialogueNpcId: null,
      activeContainerId: null,
    };

    for (const n of restored.npcs) {
      registerNpcInStore(restored.entities, n, restored.player.x, restored.player.y);
    }
    for (const e of restored.enemies) {
      registerEnemyInStore(restored.entities, e, restored.player.x, restored.player.y);
    }
    return restored;
  } catch {
    return null;
  }
}

export function emitSoundWave(
  world: WorldState,
  x: number,
  y: number,
  radius: number,
  color = 'rgba(212, 163, 74, 0.7)'
): void {
  world.soundRings.push({
    x,
    y,
    radius: 0.3,
    maxRadius: radius,
    alpha: 0.9,
    color,
  });

  if (world.player.currentInteriorId) return;

  for (const e of world.enemies) {
    if (e.state === 'dying') continue;
    const d = dist(x, y, e.x, e.y);
    if (d <= radius) {
      e.alertness = clamp(e.alertness + 55, 0, 100);
      e.targetX = x;
      e.targetY = y;
      if (e.state === 'idle') {
        e.state = 'investigate';
        e.stateTimer = 4.5;
      }
    }
  }
}

export function enterBuilding(world: WorldState, buildingId: string): boolean {
  const interior = world.interiors[buildingId];
  if (!interior || world.player.activeVehicleId) return false;
  world.player.exteriorReturnX = interior.exteriorDoorX + 0.5;
  world.player.exteriorReturnY = interior.exteriorDoorY + 1.25;
  if (!isWalkableAtExterior(world, world.player.exteriorReturnX, world.player.exteriorReturnY)) {
    world.player.exteriorReturnX = world.player.x;
    world.player.exteriorReturnY = world.player.y;
  }
  world.player.currentInteriorId = buildingId;
  world.player.x = interior.spawnX;
  world.player.y = interior.spawnY;

  verifyZoneRumors(world, interior.zoneId);
  return true;
}

export function exitBuilding(world: WorldState): boolean {
  if (!world.player.currentInteriorId) return false;
  world.player.currentInteriorId = null;
  world.player.x = world.player.exteriorReturnX;
  world.player.y = world.player.exteriorReturnY;
  return true;
}

function isWalkableAtExterior(world: WorldState, x: number, y: number): boolean {
  const t = getExteriorTile(world, Math.floor(x), Math.floor(y));
  return t.walkable;
}

export function enterOrExitVehicle(world: WorldState, vehicleId?: string): string | null {
  const p = world.player;
  if (p.currentInteriorId) return null;
  if (p.activeVehicleId) {
    const v = world.vehicles.find((vh) => vh.id === p.activeVehicleId);
    p.activeVehicleId = null;
    if (v) {
      v.x = p.x;
      v.y = p.y;
      return `Bajaste de ${v.name}.`;
    }
    return 'Saliste del vehículo.';
  }

  const target = vehicleId
    ? world.vehicles.find((vh) => vh.id === vehicleId)
    : world.vehicles.find((vh) => dist(p.x, p.y, vh.x, vh.y) < 2.3);
  if (!target) return null;

  if (target.condition <= 10) {
    return `${target.name} está averiado. Necesita chatarra para repararse.`;
  }
  if (target.kind !== 'bicicleta' && target.fuel <= 0) {
    return `${target.name} no tiene combustible.`;
  }

  p.activeVehicleId = target.id;
  p.x = target.x;
  p.y = target.y;
  return `Conduciendo: ${target.name}.`;
}

export function repairOrRefuelVehicle(world: WorldState, vehicleId: string): string {
  const v = world.vehicles.find((vh) => vh.id === vehicleId);
  if (!v) return 'Vehículo no encontrado.';
  const p = world.player;
  const stats = getPlayerCombatStats(p);
  const repairMult = 1 + stats.repairBonus;

  if (v.kind !== 'bicicleta' && v.fuel < 85 && consumeInventoryItem(p.inventory, 'combustible', 1)) {
    v.fuel = clamp(v.fuel + Math.round(45 * repairMult), 0, 100);
    return `Repostaste ${v.name} (Combustible ${Math.round(v.fuel)}%).`;
  }
  if (v.condition < 90 && consumeInventoryItem(p.inventory, 'chatarra', 1)) {
    v.condition = clamp(v.condition + Math.round(35 * repairMult), 0, 100);
    return `Reparaste ${v.name} (Estado ${Math.round(v.condition)}%).`;
  }
  return 'Necesitas Bidón de combustible o Chatarra.';
}

export function takeFromVehicleTrunk(
  world: WorldState,
  vehicleId: string,
  itemId: string,
  qty = 1
): string | null {
  const v = world.vehicles.find((vh) => vh.id === vehicleId);
  if (!v) return null;
  const item = v.trunkItems.find((i) => i.id === itemId);
  if (!item) return null;
  const amount = Math.min(qty, item.quantity);
  if (!consumeInventoryItem(v.trunkItems, itemId, amount)) return null;
  addInventoryItem(world.player.inventory, item, amount);
  return `Sacaste ${item.name} ×${amount} del maletero.`;
}

export function storeInVehicleTrunk(
  world: WorldState,
  vehicleId: string,
  itemId: string,
  qty = 1
): string | null {
  const v = world.vehicles.find((vh) => vh.id === vehicleId);
  if (!v) return null;
  const item = world.player.inventory.find((i) => i.id === itemId);
  if (!item) return null;
  const amount = Math.min(qty, item.quantity);
  if (!consumeInventoryItem(world.player.inventory, itemId, amount)) return null;
  addInventoryItem(v.trunkItems, item, amount);
  return `Guardaste ${item.name} ×${amount} en el maletero de ${v.name}.`;
}

export function stepWorld(
  world: WorldState,
  input: PlayerInputState,
  rawDt: number,
  outEvents?: StepEvents
): StepEvents {
  const events: StepEvents = outEvents ?? {
    sfx: [],
    particleBursts: [],
    spawnedProjectiles: [],
  };
  events.sfx.length = 0;
  events.particleBursts.length = 0;
  events.spawnedProjectiles.length = 0;

  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const store = world.entities;

  world.cameraTrauma = Math.max(0, world.cameraTrauma - dt * 1.9);
  world.player.hitFlash = Math.max(0, world.player.hitFlash - dt);

  for (let i = world.soundRings.length - 1; i >= 0; i--) {
    const r = world.soundRings[i];
    r.radius += dt * Math.max(4, r.maxRadius * 1.8);
    r.alpha = clamp(1 - r.radius / r.maxRadius, 0, 1);
    if (r.radius >= r.maxRadius) {
      const last = world.soundRings.pop()!;
      if (i < world.soundRings.length) world.soundRings[i] = last;
    }
  }

  for (let i = world.floatingTexts.length - 1; i >= 0; i--) {
    const ft = world.floatingTexts[i];
    ft.life -= dt;
    ft.y -= dt * 0.45;
    if (ft.life <= 0) {
      const last = world.floatingTexts.pop()!;
      if (i < world.floatingTexts.length) world.floatingTexts[i] = last;
    }
  }

  if (world.hitstopTimer > 0) {
    world.hitstopTimer = Math.max(0, world.hitstopTimer - dt);
    return events;
  }

  const p = world.player;
  if (!p.alive) return events;

  if (input.toggleWeaponJustPressed) {
    p.weaponMode = p.weaponMode === 'melee' ? 'ranged' : 'melee';
  }

  p.crouching = input.crouch && !p.activeVehicleId;
  p.attackCooldown = Math.max(0, p.attackCooldown - dt);
  p.attackAnimTimer = Math.max(0, p.attackAnimTimer - dt);
  if (p.attackAnimTimer <= 0) {
    p.attackAnimKind = 'none';
  }

  const hasAsthma = p.traits.includes('asmatico');
  const hasStealth = p.traits.includes('sigiloso');
  const stats = getPlayerCombatStats(p);

  let activeVehicle: VehicleEntity | null = null;
  if (p.activeVehicleId) {
    for (let i = 0; i < world.vehicles.length; i++) {
      if (world.vehicles[i].id === p.activeVehicleId) {
        activeVehicle = world.vehicles[i];
        break;
      }
    }
  }

  const isMoving = Math.abs(input.moveX) > 0.05 || Math.abs(input.moveY) > 0.05;
  const canSprint = input.sprint && !p.crouching && !activeVehicle && p.stamina > 6 && isMoving;

  let speed =
    (p.crouching ? 2.1 : canSprint ? 4.9 : 3.45) *
    (1 + stats.speedBonus) *
    stats.limbMoveMult;
  if (activeVehicle) {
    if (activeVehicle.kind !== 'bicicleta' && activeVehicle.fuel <= 0) {
      speed = 0.8;
    } else {
      const underTile = !p.currentInteriorId ? getExteriorTile(world, p.x, p.y) : null;
      const roadBoost =
        underTile &&
        (underTile.terrain === 'road' ||
          underTile.terrain === 'asphalt' ||
          underTile.terrain === 'bridge' ||
          underTile.terrain === 'runway')
          ? 1.55
          : 1.0;
      speed =
        activeVehicle.maxSpeed *
        (0.6 + 0.4 * (activeVehicle.condition / 100)) *
        roadBoost;
    }
  }

  if (canSprint || (activeVehicle?.kind === 'bicicleta' && isMoving)) {
    p.stamina = Math.max(
      0,
      p.stamina - dt * (hasAsthma ? 22 : 12) * stats.staminaCostMult
    );
  } else {
    p.stamina = Math.min(100, p.stamina + dt * (hasAsthma ? 8 : 13));
  }

  if (isMoving) {
    const len = Math.hypot(input.moveX, input.moveY) || 1;
    const nx = input.moveX / len;
    const ny = input.moveY / len;
    p.facingX = nx;
    p.facingY = ny;

    const nextX = p.x + nx * speed * dt;
    const nextY = p.y + ny * speed * dt;

    if (isWalkableAt(world, nextX, p.y)) p.x = nextX;
    if (isWalkableAt(world, p.x, nextY)) p.y = nextY;

    if (activeVehicle) {
      activeVehicle.x = p.x;
      activeVehicle.y = p.y;
      activeVehicle.facingX = nx;
      activeVehicle.facingY = ny;
      if (activeVehicle.kind !== 'bicicleta') {
        activeVehicle.fuel = Math.max(0, activeVehicle.fuel - dt * 1.1);
      }
      if (Math.random() < dt * 0.6) {
        emitSoundWave(world, p.x, p.y, activeVehicle.noiseRadius, 'rgba(212, 163, 74, 0.55)');
      }
      p.noiseLevel = Math.round(activeVehicle.noiseRadius * 7);
    } else {
      const dirtRate = p.crouching ? 0.45 : canSprint ? 0.28 : 0.1;
      p.dirtiness = clamp(p.dirtiness + dt * dirtRate, 0, 100);
      const prevStep = Math.floor(p.walkPhase / Math.PI);
      p.walkPhase += speed * dt * 2.4;
      if (Math.floor(p.walkPhase / Math.PI) !== prevStep) {
        events.sfx.push('step');
        if (canSprint) {
          emitSoundWave(world, p.x, p.y, hasStealth ? 4.2 : 6.5, 'rgba(212, 163, 74, 0.45)');
        }
      }
      p.noiseLevel = Math.round(
        (p.crouching ? 12 : canSprint ? 68 : 32) * (hasStealth ? 0.65 : 1)
      );
    }
  } else {
    p.noiseLevel = Math.max(0, p.noiseLevel - Math.round(dt * 40));
  }

  // Rain gently cleans exterior dirt & blood; active bleeding increases bloodiness
  if (!p.currentInteriorId && (world.weather === 'lluvia' || world.weather === 'tormenta')) {
    const washRate = world.weather === 'tormenta' ? 1.8 : 0.9;
    p.bloodiness = clamp(p.bloodiness - dt * washRate, 0, 100);
    p.dirtiness = clamp(p.dirtiness - dt * washRate * 0.8, 0, 100);
  }
  if (p.bleeding) {
    p.bloodiness = clamp(p.bloodiness + dt * 1.4, 0, 100);
  }
  p.scentRadius = computePlayerScentRadius(world);

  // Zero-GC spatial chunk indexing for enemies and NPCs
  rebuildSpatialBuckets(world);
  const pcx = Math.floor(p.x) >> CHUNK_SHIFT;
  const pcy = Math.floor(p.y) >> CHUNK_SHIFT;

  // Player Attack
  if (input.attackJustPressed && p.attackCooldown <= 0 && !activeVehicle) {
    if (p.weaponMode === 'ranged' && getItemCount(p.inventory, 'municion') > 0) {
      consumeInventoryItem(p.inventory, 'municion', 1);
      p.attackCooldown = stats.rangedCooldown;
      p.attackAnimKind = 'ranged';
      p.attackAnimDuration = 0.2;
      p.attackAnimTimer = 0.2;
      events.sfx.push('gunshot');
      world.cameraTrauma = Math.min(1, world.cameraTrauma + 0.35);
      emitSoundWave(world, p.x, p.y, stats.rangedNoise, 'rgba(220, 96, 70, 0.8)');
      p.noiseLevel = 95;

      const spread = stats.rangedSpread + (p.traits.includes('miope') ? 0.11 : 0);
      const aimAngle = Math.atan2(p.facingY, p.facingX);
      const pelletDamage = stats.rangedDamage / stats.pellets;

      for (let pellet = 0; pellet < stats.pellets; pellet++) {
        const pelletOffset =
          stats.pellets > 1
            ? ((pellet / (stats.pellets - 1)) - 0.5) * spread + (Math.random() - 0.5) * 0.04
            : (Math.random() - 0.5) * spread;
        const shotAngle = aimAngle + pelletOffset;
        events.spawnedProjectiles.push({
          active: true,
          x: p.x + p.facingX * 0.4,
          y: p.y + p.facingY * 0.4,
          vx: Math.cos(shotAngle) * stats.projectileSpeed,
          vy: Math.sin(shotAngle) * stats.projectileSpeed,
          fromPlayer: true,
          damage: pelletDamage,
          life: 0.78,
          color: '#f59e0b',
        });
      }
    } else {
      p.attackCooldown = stats.meleeCooldown;
      p.attackAnimKind = 'melee';
      p.attackAnimDuration = 0.28;
      p.attackAnimTimer = 0.28;
      p.stamina = Math.max(0, p.stamina - 8 * stats.staminaCostMult);
      events.sfx.push('melee');
      emitSoundWave(world, p.x, p.y, 4.0, 'rgba(214, 200, 175, 0.45)');

      let hitAny = false;
      if (!p.currentInteriorId) {
        for (let cy = pcy - 1; cy <= pcy + 1; cy++) {
          for (let cx = pcx - 1; cx <= pcx + 1; cx++) {
            const bucket = store.enemyChunks.get(chunkKeyNum(cx, cy));
            if (!bucket) continue;
            for (let j = 0; j < bucket.length; j++) {
              const e = bucket[j];
              if (e.state === 'dying') continue;
              const d = dist(p.x, p.y, e.x, e.y);
              if (d <= stats.meleeRange) {
                const dx = (e.x - p.x) / (d || 1);
                const dy = (e.y - p.y) / (d || 1);
                const dot = dx * p.facingX + dy * p.facingY;
                if (dot > -0.15 || d < 1.1) {
                  applyDamageToEnemy(world, e, stats.meleeDamage, dx, dy, events);
                  hitAny = true;
                }
              }
            }
          }
        }
      }
      if (hitAny) {
        world.hitstopTimer = 0.045;
        world.cameraTrauma = Math.min(1, world.cameraTrauma + 0.25);
      }
    }
  }

  // 3-Band LOD Timers
  store.midLodTimer += dt;
  const runMid = store.midLodTimer >= 0.6;
  const midDt = runMid ? store.midLodTimer : 0;
  if (runMid) store.midLodTimer = 0;

  store.farLodTimer += dt;
  const runFar = store.farLodTimer >= 2.0;
  const farDt = runFar ? store.farLodTimer : 0;
  if (runFar) store.farLodTimer = 0;

  // Exterior Simulation: 3-Band LOD (Near every frame, Mid every 0.6s, Far every 2.0s)
  if (!p.currentInteriorId) {
    const attackTokensMax = 4;
    let activeAttackers = 0;
    for (let cy = pcy - 1; cy <= pcy + 1; cy++) {
      for (let cx = pcx - 1; cx <= pcx + 1; cx++) {
        const bucket = store.enemyChunks.get(chunkKeyNum(cx, cy));
        if (!bucket) continue;
        for (let j = 0; j < bucket.length; j++) {
          const st = bucket[j].state;
          if (st === 'windup' || st === 'attack') activeAttackers++;
        }
      }
    }

    const playerSight = p.crouching ? 4.5 : activeVehicle ? 10 : 7.8;

    // BAND 1: NEAR (<= 24 tiles via 3x3 spatial chunks around player)
    for (let cy = pcy - 1; cy <= pcy + 1; cy++) {
      for (let cx = pcx - 1; cx <= pcx + 1; cx++) {
        const bucket = store.enemyChunks.get(chunkKeyNum(cx, cy));
        if (!bucket) continue;
        for (let j = 0; j < bucket.length; j++) {
          const e = bucket[j];
          if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

          const dxP = e.x - p.x;
          const dyP = e.y - p.y;
          const d2P = dxP * dxP + dyP * dyP;
          if (d2P > NEAR_LOD_RADIUS_SQ) continue;

          if (e.state === 'dying') {
            e.koTimer -= dt;
            if (e.koTimer <= 0) {
              store.pendingEnemyRemovals.push(e.id);
            } else {
              syncEnemyComponent(store, e, p.x, p.y);
            }
            continue;
          }

          const dPlayer = Math.sqrt(d2P);
          const archMult =
            e.archetype === 'acechador' ? 1.25 : e.archetype === 'aberracion' ? 1.15 : 1;
          const soundReach = p.noiseLevel >= 65 ? 11 : p.noiseLevel >= 35 ? 6.2 : 0;
          const scentReach = p.scentRadius * archMult;
          const canSeePlayer = dPlayer <= playerSight;
          const canHearPlayer = dPlayer <= soundReach;
          const canSmellPlayer = dPlayer <= scentReach;

          let preyX = p.x;
          let preyY = p.y;
          let preyDist = canSeePlayer ? dPlayer : Infinity;
          let preyKind: 'none' | 'player' | 'npc' = preyDist < Infinity ? 'player' : 'none';
          let preyNpc: NpcEntity | null = null;

          if (dPlayer <= 16) {
            const ecx = Math.floor(e.x) >> CHUNK_SHIFT;
            const ecy = Math.floor(e.y) >> CHUNK_SHIFT;
            for (let ncy = ecy - 1; ncy <= ecy + 1; ncy++) {
              for (let ncx = ecx - 1; ncx <= ecx + 1; ncx++) {
                const nBucket = store.npcChunks.get(chunkKeyNum(ncx, ncy));
                if (!nBucket) continue;
                for (let k = 0; k < nBucket.length; k++) {
                  const n = nBucket[k];
                  if (!n.alive) continue;
                  const dNpc = dist(e.x, e.y, n.x, n.y);
                  if (dNpc <= 7.2 && dNpc < preyDist) {
                    preyDist = dNpc;
                    preyX = n.x;
                    preyY = n.y;
                    preyKind = 'npc';
                    preyNpc = n;
                  }
                }
              }
            }
          }

          if (preyKind !== 'none') {
            e.targetX = preyX;
            e.targetY = preyY;
            e.targetKind = preyKind;
            e.targetEntityId = preyNpc?.id;
            e.alertness = 100;
            if (e.state === 'idle' || e.state === 'investigate') {
              e.state = 'chase';
            }
          } else if (canSmellPlayer || canHearPlayer) {
            const gain = (canSmellPlayer ? 54 : 40) * dt;
            e.alertness = clamp(e.alertness + gain, 0, 100);
            e.targetX = p.x;
            e.targetY = p.y;
            if (e.alertness >= 78 || dPlayer <= scentReach * 0.6) {
              e.targetKind = 'player';
              e.state = 'chase';
            } else if (e.state === 'idle') {
              e.state = 'investigate';
              e.stateTimer = 4.2;
            }
          } else {
            e.alertness = Math.max(0, e.alertness - dt * 12);
          }

          if (e.targetKind === 'npc' && e.targetEntityId) {
            const tgt = store.npcById.get(e.targetEntityId);
            if (tgt && tgt.alive) {
              preyX = tgt.x;
              preyY = tgt.y;
              preyDist = dist(e.x, e.y, tgt.x, tgt.y);
              preyNpc = tgt;
            } else {
              e.targetKind = 'none';
              e.state = 'idle';
            }
          } else if (e.targetKind === 'player') {
            preyX = p.x;
            preyY = p.y;
            preyDist = dPlayer;
          }

          if (e.state === 'idle') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.stateTimer = 2 + Math.random() * 3;
              const ang = Math.random() * Math.PI * 2;
              e.targetX = e.x + Math.cos(ang) * 2.5;
              e.targetY = e.y + Math.sin(ang) * 2.5;
            }
            moveEnemyToward(world, e, e.targetX, e.targetY, e.speed * 0.35, dt);
          } else if (e.state === 'investigate') {
            e.stateTimer -= dt;
            moveEnemyToward(world, e, e.targetX, e.targetY, e.speed * 0.7, dt);
            if (e.stateTimer <= 0 || dist(e.x, e.y, e.targetX, e.targetY) < 0.5) {
              e.state = 'idle';
            }
          } else if (e.state === 'chase') {
            if (preyDist > 14 || e.targetKind === 'none') {
              e.state = 'idle';
              e.targetKind = 'none';
              syncEnemyComponent(store, e, p.x, p.y);
              continue;
            }

            if (e.archetype === 'mutante') {
              if (preyDist < 3.2) {
                moveEnemyToward(
                  world,
                  e,
                  e.x + (e.x - preyX),
                  e.y + (e.y - preyY),
                  e.speed * 0.9,
                  dt
                );
              } else if (preyDist <= 6.2 && activeAttackers < attackTokensMax) {
                e.state = 'windup';
                e.stateTimer = 0.65;
                activeAttackers++;
                if (dPlayer < 11) events.sfx.push('telegraph');
              } else {
                moveEnemyToward(world, e, preyX, preyY, e.speed, dt);
              }
            } else if (e.archetype === 'aberracion') {
              if (preyDist <= 5.2 && preyDist >= 1.6 && activeAttackers < attackTokensMax) {
                e.state = 'windup';
                e.stateTimer = 0.72;
                e.targetX = preyX;
                e.targetY = preyY;
                activeAttackers++;
                if (dPlayer < 11) events.sfx.push('telegraph');
              } else if (preyDist < 1.5 && activeAttackers < attackTokensMax) {
                e.state = 'windup';
                e.stateTimer = 0.45;
                activeAttackers++;
              } else {
                moveEnemyToward(world, e, preyX, preyY, e.speed * 0.95, dt);
              }
            } else if (e.archetype === 'acechador') {
              const dx = preyX - e.x;
              const dy = preyY - e.y;
              const flankX = preyX - dy * 0.45;
              const flankY = preyY + dx * 0.45;
              if (preyDist <= 1.4 && activeAttackers < attackTokensMax) {
                e.state = 'windup';
                e.stateTimer = 0.35;
                activeAttackers++;
              } else {
                moveEnemyToward(
                  world,
                  e,
                  preyDist > 2.6 ? flankX : preyX,
                  preyDist > 2.6 ? flankY : preyY,
                  e.speed,
                  dt
                );
              }
            } else {
              if (preyDist <= 1.35 && activeAttackers < attackTokensMax) {
                e.state = 'windup';
                e.stateTimer = 0.48;
                activeAttackers++;
                if (dPlayer < 11) events.sfx.push('telegraph');
              } else {
                moveEnemyToward(world, e, preyX, preyY, e.speed, dt);
              }
            }
          } else if (e.state === 'windup') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.state = 'attack';
              e.stateTimer = 0.2;
              if (e.archetype === 'mutante') {
                const ang = Math.atan2(preyY - e.y, preyX - e.x);
                events.spawnedProjectiles.push({
                  active: true,
                  x: e.x,
                  y: e.y,
                  vx: Math.cos(ang) * 7.5,
                  vy: Math.sin(ang) * 7.5,
                  fromPlayer: false,
                  damage: e.damage,
                  life: 1.1,
                  color: '#84cc16',
                });
              } else {
                if (e.archetype === 'aberracion') {
                  const dT = dist(e.x, e.y, e.targetX, e.targetY) || 1;
                  const cxA = e.x + ((e.targetX - e.x) / dT) * 2.4;
                  const cyA = e.y + ((e.targetY - e.y) / dT) * 2.4;
                  if (isWalkableAtExterior(world, cxA, cyA)) {
                    e.x = cxA;
                    e.y = cyA;
                  }
                }
                if (e.targetKind === 'npc' && preyNpc) {
                  if (dist(e.x, e.y, preyNpc.x, preyNpc.y) <= 1.8) {
                    damageNpc(world, preyNpc, e.damage, e.name, events);
                  }
                } else if (dist(e.x, e.y, p.x, p.y) <= 1.7) {
                  damagePlayer(world, e.damage, `Mordedura de ${e.name}`, events);
                }
              }
            }
          } else if (e.state === 'attack') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.state = 'recover';
              e.stateTimer = 0.55;
            }
          } else if (e.state === 'recover') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) e.state = 'chase';
          }

          syncEnemyComponent(store, e, p.x, p.y);
        }
      }
    }

    // NEAR NPCs (<= 24 tiles via 3x3 spatial chunks; active defense within 16 tiles)
    for (let cy = pcy - 1; cy <= pcy + 1; cy++) {
      for (let cx = pcx - 1; cx <= pcx + 1; cx++) {
        const nBucket = store.npcChunks.get(chunkKeyNum(cx, cy));
        if (!nBucket) continue;
        for (let j = 0; j < nBucket.length; j++) {
          const n = nBucket[j];
          if (!n.alive) continue;
          if (n.hitFlash > 0) n.hitFlash = Math.max(0, n.hitFlash - dt);
          n.attackCooldown = Math.max(0, n.attackCooldown - dt);
          n.attackAnimTimer = Math.max(0, n.attackAnimTimer - dt);
          if (n.attackAnimTimer <= 0) n.attackAnimKind = 'none';

          const dxP = n.x - p.x;
          const dyP = n.y - p.y;
          const d2P = dxP * dxP + dyP * dyP;
          if (d2P > 16 * 16) {
            if (d2P <= NEAR_LOD_RADIUS_SQ) syncNpcComponent(store, n, p.x, p.y);
            continue;
          }

          let nearestEnemy: EnemyEntity | null = null;
          let nearestDist = n.hasFirearm ? 7.2 : 2.5;
          const ncx = Math.floor(n.x) >> CHUNK_SHIFT;
          const ncy = Math.floor(n.y) >> CHUNK_SHIFT;
          for (let ecy = ncy - 1; ecy <= ncy + 1; ecy++) {
            for (let ecx = ncx - 1; ecx <= ncx + 1; ecx++) {
              const eBucket = store.enemyChunks.get(chunkKeyNum(ecx, ecy));
              if (!eBucket) continue;
              for (let k = 0; k < eBucket.length; k++) {
                const e = eBucket[k];
                if (e.state === 'dying') continue;
                const d = dist(n.x, n.y, e.x, e.y);
                if (d < nearestDist) {
                  nearestDist = d;
                  nearestEnemy = e;
                }
              }
            }
          }

          if (nearestEnemy) {
            n.activity = 'defendiendo';
            const dAim = Math.hypot(nearestEnemy.x - n.x, nearestEnemy.y - n.y) || 1;
            n.facingX = (nearestEnemy.x - n.x) / dAim;
            n.facingY = (nearestEnemy.y - n.y) / dAim;
            if (n.attackCooldown <= 0) {
              if (n.hasFirearm && n.ammo > 0) {
                n.ammo -= 1;
                n.attackCooldown = 0.72;
                n.attackAnimKind = 'ranged';
                n.attackAnimTimer = 0.22;
                const ang = Math.atan2(nearestEnemy.y - n.y, nearestEnemy.x - n.x);
                events.sfx.push('gunshot');
                emitSoundWave(world, n.x, n.y, 6.5, 'rgba(251, 191, 36, 0.55)');
                events.spawnedProjectiles.push({
                  active: true,
                  x: n.x,
                  y: n.y,
                  vx: Math.cos(ang) * 14,
                  vy: Math.sin(ang) * 14,
                  fromPlayer: false,
                  fromNpcId: n.id,
                  damage: n.combatDamage,
                  life: 0.65,
                  color: '#38bdf8',
                });
              } else if (nearestDist <= 1.8) {
                n.attackCooldown = 0.78;
                n.attackAnimKind = 'melee';
                n.attackAnimTimer = 0.26;
                const dx = (nearestEnemy.x - n.x) / (nearestDist || 1);
                const dy = (nearestEnemy.y - n.y) / (nearestDist || 1);
                applyDamageToEnemy(world, nearestEnemy, n.combatDamage, dx, dy, events);
              } else {
                const stepDir = n.hasFirearm ? -0.6 : 0.9;
                const tx = n.x + ((nearestEnemy.x - n.x) / (nearestDist || 1)) * stepDir;
                const ty = n.y + ((nearestEnemy.y - n.y) / (nearestDist || 1)) * stepDir;
                if (isWalkableAtExterior(world, tx, ty)) {
                  n.x = n.x + (tx - n.x) * dt * 1.8;
                  n.y = n.y + (ty - n.y) * dt * 1.8;
                  n.walkPhase += dt * 3;
                }
              }
            }
          } else {
            n.aiTimer -= dt;
            if (n.aiTimer <= 0) {
              n.aiTimer = 3.2 + Math.random() * 2.5;
              const ang = Math.random() * Math.PI * 2;
              const tx = n.homeX + Math.cos(ang) * 1.4;
              const ty = n.homeY + Math.sin(ang) * 1.4;
              if (isWalkableAtExterior(world, tx, ty)) {
                n.x = n.x + (tx - n.x) * 0.35;
                n.y = n.y + (ty - n.y) * 0.35;
                n.walkPhase += 1.4;
              }
            }
          }

          if (n.hostileToPlayer && dist(n.x, n.y, p.x, p.y) < 4.5 && n.attackCooldown <= 0) {
            n.attackCooldown = 1.2;
            damagePlayer(world, n.combatDamage * 0.7, `Abatido por ${n.name}`, events);
          }

          syncNpcComponent(store, n, p.x, p.y);
        }
      }
    }

    // BAND 2: MID (24..75 tiles) — Throttled every 0.6s, simple patrol without complex steering
    if (runMid) {
      const stepScale = Math.min(midDt, 0.25);
      for (let i = 0; i < world.enemies.length; i++) {
        const e = world.enemies[i];
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 <= NEAR_LOD_RADIUS_SQ || d2 > MID_LOD_RADIUS_SQ) continue;

        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - midDt);
        if (e.state === 'dying') {
          e.koTimer -= midDt;
          if (e.koTimer <= 0) store.pendingEnemyRemovals.push(e.id);
          else syncEnemyComponent(store, e, p.x, p.y);
          continue;
        }

        if (e.state === 'chase' || e.state === 'windup' || e.state === 'attack') {
          e.state = 'idle';
          e.targetKind = 'none';
        }
        e.stateTimer -= midDt;
        if (e.stateTimer <= 0) {
          e.stateTimer = 2.4 + Math.random() * 2.5;
          const ang = Math.random() * Math.PI * 2;
          e.targetX = e.x + Math.cos(ang) * 2.2;
          e.targetY = e.y + Math.sin(ang) * 2.2;
        }
        moveEnemyToward(world, e, e.targetX, e.targetY, e.speed * 0.35, stepScale);
        syncEnemyComponent(store, e, p.x, p.y);
      }

      for (let i = 0; i < world.npcs.length; i++) {
        const n = world.npcs[i];
        if (!n.alive) continue;
        const dx = n.x - p.x;
        const dy = n.y - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 <= 16 * 16 || d2 > MID_LOD_RADIUS_SQ) continue;

        if (n.hitFlash > 0) n.hitFlash = Math.max(0, n.hitFlash - midDt);
        n.attackCooldown = Math.max(0, n.attackCooldown - midDt);
        n.aiTimer -= midDt;
        if (n.aiTimer <= 0) {
          n.aiTimer = 3.0 + Math.random() * 2.5;
          const ang = Math.random() * Math.PI * 2;
          const tx = n.homeX + Math.cos(ang) * 1.4;
          const ty = n.homeY + Math.sin(ang) * 1.4;
          if (isWalkableAtExterior(world, tx, ty)) {
            n.x = n.x + (tx - n.x) * 0.35;
            n.y = n.y + (ty - n.y) * 0.35;
          }
        }
        syncNpcComponent(store, n, p.x, p.y);
      }
    }

    // BAND 3: FAR (> 75 tiles) — Throttled every 2.0s, pure mathematical drift (ZERO chunk generation!)
    if (runFar) {
      for (let i = 0; i < world.enemies.length; i++) {
        const e = world.enemies[i];
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 <= MID_LOD_RADIUS_SQ) continue;

        if (e.hitFlash > 0) e.hitFlash = 0;
        if (e.state === 'dying') {
          e.koTimer -= farDt;
          if (e.koTimer <= 0) store.pendingEnemyRemovals.push(e.id);
          else syncEnemyComponent(store, e, p.x, p.y);
          continue;
        }

        e.stateTimer -= farDt;
        if (e.stateTimer <= 0) {
          e.stateTimer = 4 + Math.random() * 4;
          const ang = Math.random() * Math.PI * 2;
          e.facingX = Math.cos(ang);
          e.facingY = Math.sin(ang);
        }
        // Lightweight math drift without exterior tile/chunk lookups
        const drift = Math.min(farDt, 1.5) * e.speed * 0.14;
        e.x += e.facingX * drift;
        e.y += e.facingY * drift;
        syncEnemyComponent(store, e, p.x, p.y);
      }

      for (let i = 0; i < world.npcs.length; i++) {
        const n = world.npcs[i];
        if (!n.alive) continue;
        const dx = n.x - p.x;
        const dy = n.y - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 <= MID_LOD_RADIUS_SQ) continue;

        if (n.hitFlash > 0) n.hitFlash = 0;
        n.attackCooldown = Math.max(0, n.attackCooldown - farDt);
        n.aiTimer -= farDt;
        if (n.aiTimer <= 0) {
          n.aiTimer = 4 + Math.random() * 3;
          const ang = Math.random() * Math.PI * 2;
          n.x = n.homeX + Math.cos(ang) * 1.1;
          n.y = n.homeY + Math.sin(ang) * 1.1;
        }
        syncNpcComponent(store, n, p.x, p.y);
      }
    }

    // O(1) swap-and-pop removal for enemies whose koTimer expired
    if (store.pendingEnemyRemovals.length > 0) {
      for (let r = 0; r < store.pendingEnemyRemovals.length; r++) {
        const remId = store.pendingEnemyRemovals[r];
        const remEnemy = store.enemyById.get(remId);
        if (remEnemy) {
          const tile = tileAt(world, remEnemy.x, remEnemy.y);
          if (tile) tile.corpseDensity = clamp(tile.corpseDensity + 20, 0, 100);
          const zone = getZoneAt(world, remEnemy.x, remEnemy.y);
          zone.corpseDensity = clamp(zone.corpseDensity + 3, 0, 100);
          unregisterEnemyFromStore(store, remId);
        }
        for (let idx = world.enemies.length - 1; idx >= 0; idx--) {
          if (world.enemies[idx].id === remId) {
            const last = world.enemies.pop()!;
            if (idx < world.enemies.length) world.enemies[idx] = last;
            break;
          }
        }
      }
      store.pendingEnemyRemovals.length = 0;
    }
  }

  // Survival ticks & World Time
  world.simTickAccumulator += dt;
  world.hourAccumulator += dt * 0.08;

  if (world.simTickAccumulator >= 1.0) {
    world.simTickAccumulator -= 1.0;
    const currentTile = tileAt(world, p.x, p.y);
    const currentZone = getZoneAt(world, p.x, p.y);

    verifyZoneRumors(world, currentZone.id);

    p.hunger = clamp(p.hunger + 0.12, 0, 100);
    p.thirst = clamp(p.thirst + (p.profession === 'militar' ? 0.2 : 0.16), 0, 100);

    if (p.bleeding) {
      p.hp -= 1.1;
      if (p.hp <= 0) killPlayer(world, 'Hemorragia sin tratar', events);
    }

    const perimeterRad = !p.currentInteriorId ? getPerimeterRadiation(p.x, p.y) : 0;
    const radExposure =
      Math.max(currentTile?.radiation ?? 0, perimeterRad) +
      (world.weather === 'niebla_toxica' ? 12 : 0);
    if (radExposure > 25 && !p.isImmune) {
      const resistMult =
        (p.traits.includes('resistente') ? 0.65 : 1) * (1 - stats.radResist);
      p.infection = clamp(p.infection + (0.35 + perimeterRad * 0.012) * resistMult, 0, 100);
    }

    if (perimeterRad >= 28) {
      const burn = (perimeterRad - 24) * 0.24 * (1 - stats.radResist * 0.55);
      p.hp -= burn;
      if (p.hp <= 0) {
        killPlayer(world, 'Envenenamiento por radiación del desierto exterior', events);
        return events;
      }
    }

    if (p.infection >= 100 && !p.isImmune) {
      killPlayer(world, 'Infección sistémica irreversible', events);
    } else if (p.hunger >= 98 || p.thirst >= 98) {
      p.hp -= 0.8;
      if (p.hp <= 0) killPlayer(world, 'Deshidratación e inanición', events);
    }

    if (p.traits.includes('cobarde') && !p.currentInteriorId) {
      let nearThreat = false;
      for (let cy = pcy - 1; cy <= pcy + 1 && !nearThreat; cy++) {
        for (let cx = pcx - 1; cx <= pcx + 1 && !nearThreat; cx++) {
          const bucket = store.enemyChunks.get(chunkKeyNum(cx, cy));
          if (!bucket) continue;
          for (let j = 0; j < bucket.length; j++) {
            const e = bucket[j];
            if (e.state !== 'dying' && dist(e.x, e.y, p.x, p.y) < 5) {
              nearThreat = true;
              break;
            }
          }
        }
      }
      if (nearThreat) p.morale = clamp(p.morale - 1.5, 0, 100);
    }

    currentZone.humanActivity = clamp(
      currentZone.humanActivity + (p.noiseLevel > 40 ? 0.5 : 0.05),
      0,
      100
    );
  }

  if (world.hourAccumulator >= 1.0) {
    world.hourAccumulator -= 1.0;
    advanceWorldHour(world);
  }

  return events;
}

function moveEnemyToward(
  world: WorldState,
  e: EnemyEntity,
  tx: number,
  ty: number,
  speed: number,
  dt: number
): void {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.08) return;
  const nx = dx / d;
  const ny = dy / d;
  e.facingX = nx;
  e.facingY = ny;
  const nextX = e.x + nx * speed * dt;
  const nextY = e.y + ny * speed * dt;
  if (isWalkableAtExterior(world, nextX, e.y)) e.x = nextX;
  if (isWalkableAtExterior(world, e.x, nextY)) e.y = nextY;
  e.walkPhase += speed * dt * 2.2;
}

export function applyDamageToEnemy(
  world: WorldState,
  e: EnemyEntity,
  damage: number,
  knockX: number,
  knockY: number,
  events: StepEvents
): void {
  e.hp -= damage;
  e.hitFlash = 0.08;
  events.sfx.push('hit');
  events.particleBursts.push({
    x: e.x,
    y: e.y,
    color: e.archetype === 'mutante' ? '#84cc16' : '#b91c1c',
    count: 10,
    speed: 3.5,
  });

  if (dist(e.x, e.y, world.player.x, world.player.y) <= 2.9) {
    world.player.bloodiness = clamp(world.player.bloodiness + 7, 0, 100);
    world.player.dirtiness = clamp(world.player.dirtiness + 3, 0, 100);
  }

  const kx = e.x + knockX * 0.35;
  const ky = e.y + knockY * 0.35;
  if (isWalkableAtExterior(world, kx, ky)) {
    e.x = kx;
    e.y = ky;
  }

  world.floatingTexts.push({
    x: e.x,
    y: e.y - 0.5,
    text: `-${Math.round(damage)}`,
    color: '#fca5a5',
    life: 0.7,
    maxLife: 0.7,
  });

  if (e.hp <= 0) {
    e.state = 'dying';
    e.koTimer = 0.35;
    world.player.kills += 1;
    world.endings.militar = clamp(world.endings.militar + 0.6, 0, 100);
    // Lazy loot generation only on death (never stored in live zombie instances)
    if (dist(e.x, e.y, world.player.x, world.player.y) <= 3.2) {
      const drops = rollLazyEnemyLoot(e.archetype);
      for (const drop of drops) {
        addInventoryItem(world.player.inventory, drop, drop.quantity);
        world.floatingTexts.push({
          x: e.x,
          y: e.y - 0.9,
          text: `+${drop.quantity} ${drop.name}`,
          color: '#fde68a',
          life: 1.0,
          maxLife: 1.0,
        });
      }
    }
  } else if (e.state === 'idle' || e.state === 'investigate') {
    e.state = 'chase';
  }
}

export function damageNpc(
  world: WorldState,
  npc: NpcEntity,
  damage: number,
  attackerLabel: string,
  events: StepEvents
): void {
  if (!npc.alive) return;
  npc.hp -= damage;
  npc.hitFlash = 0.1;
  npc.needs.security = clamp(npc.needs.security - 15, 0, 100);
  events.particleBursts.push({
    x: npc.x,
    y: npc.y,
    color: '#dc2626',
    count: 8,
    speed: 3,
  });
  world.floatingTexts.push({
    x: npc.x,
    y: npc.y - 0.5,
    text: `-${Math.round(damage)}`,
    color: '#fb923c',
    life: 0.7,
    maxLife: 0.7,
  });

  if (npc.hp <= 0) {
    npc.alive = false;
    npc.hp = 0;
    npc.activity = 'muerto';
    addChronicle(
      world,
      'regional',
      `${npc.name} cayó ante ${attackerLabel} en ${world.zones[npc.zoneId]?.name ?? npc.zoneId}.`
    );

    for (const fact of npc.knownFacts) {
      if (!world.player.knownFactIds.includes(fact.id)) {
        const alreadyLost = world.lostInformation.some((l) => l.id === fact.id);
        if (!alreadyLost) {
          world.lostInformation.unshift({
            id: fact.id,
            title: fact.title,
            reason: `Perdida tras la muerte de ${npc.name}.`,
            dayLost: world.day,
          });
        }
      }
    }
    if (npc.isImmune) {
      world.endings.colapso = clamp(world.endings.colapso + 4, 0, 100);
      addChronicle(
        world,
        'global',
        `Se perdió un portador inmunológico potencial (${npc.name}). El curso científico se retrasa.`
      );
    }
  }
}

function pickRandomLimbId(): BodyLimbId {
  const r = Math.random();
  if (r < 0.3) return 'torso';
  if (r < 0.48) return 'leftArm';
  if (r < 0.66) return 'rightArm';
  if (r < 0.8) return 'leftLeg';
  if (r < 0.94) return 'rightLeg';
  return 'head';
}

export function damagePlayer(
  world: WorldState,
  damage: number,
  cause: string,
  events: StepEvents
): void {
  const p = world.player;
  if (!p.alive) return;
  const stats = getPlayerCombatStats(p);
  const vehReduction = p.activeVehicleId ? 0.35 : 0;
  const finalDamage = Math.max(2, damage * (1 - stats.armorReduction) * (1 - vehReduction));

  p.hp = Math.max(0, p.hp - finalDamage);
  p.hitFlash = 0.1;
  p.bloodiness = clamp(p.bloodiness + 16, 0, 100);
  world.cameraTrauma = Math.min(1, world.cameraTrauma + 0.45);
  world.hitstopTimer = 0.04;
  events.sfx.push('hurt');
  events.particleBursts.push({
    x: p.x,
    y: p.y,
    color: '#dc2626',
    count: 14,
    speed: 4,
  });

  const hitLimbId = pickRandomLimbId();
  const limb = p.limbs?.[hitLimbId];
  if (limb) {
    limb.hp = clamp(limb.hp - finalDamage * 1.15, 0, limb.maxHp);
    limb.bandaged = false;
    if (Math.random() < 0.34 * (1 - stats.bleedResist)) {
      limb.bleeding = true;
      p.bleeding = true;
    }
    if (finalDamage >= 18 && (hitLimbId === 'leftLeg' || hitLimbId === 'rightLeg' || hitLimbId === 'leftArm' || hitLimbId === 'rightArm') && Math.random() < 0.25) {
      limb.fractured = true;
    }
    if (!p.isImmune && Math.random() < 0.32) {
      limb.infected = true;
    }
  } else if (Math.random() < 0.26 * (1 - stats.bleedResist)) {
    p.bleeding = true;
  }

  if (!p.isImmune && Math.random() < 0.34) {
    const mult =
      (p.traits.includes('resistente') ? 0.65 : 1) * (1 - stats.radResist * 0.5);
    p.infection = clamp(p.infection + 8 * mult, 0, 100);
  } else if (p.isImmune && !p.immunityDiscovered) {
    p.immunityDiscovered = true;
    addChronicle(
      world,
      'personal',
      `${p.name} recibió una mordedura sin desarrollar fiebre: ¡eres inmune a la cepa!`
    );
  }
  p.scentRadius = computePlayerScentRadius(world);

  world.floatingTexts.push({
    x: p.x,
    y: p.y - 0.6,
    text: limb ? `-${Math.round(finalDamage)} (${limb.label})` : `-${Math.round(finalDamage)}`,
    color: '#ef4444',
    life: 0.85,
    maxLife: 0.85,
  });

  if (p.hp <= 0) {
    killPlayer(world, cause, events);
  }
}

export function treatPlayerLimb(
  world: WorldState,
  limbId: BodyLimbId,
  method: 'bandage' | 'disinfect' | 'splint'
): { ok: boolean; message: string } {
  const p = world.player;
  const limb = p.limbs?.[limbId];
  if (!limb) return { ok: false, message: 'Extremidad no disponible.' };

  if (method === 'bandage') {
    if (!limb.bleeding && limb.hp >= limb.maxHp) {
      return { ok: false, message: `${limb.label} no necesita vendaje ahora.` };
    }
    if (!consumeInventoryItem(p.inventory, 'vendaje', 1)) {
      return { ok: false, message: 'Necesitas un Vendaje estéril.' };
    }
    limb.bleeding = false;
    limb.bandaged = true;
    limb.hp = clamp(limb.hp + 35, 0, limb.maxHp);
    p.hp = clamp(p.hp + 18, 0, p.maxHp);
    p.bleeding = Object.values(p.limbs).some((l) => l.bleeding);
    p.scentRadius = computePlayerScentRadius(world);
    return { ok: true, message: `${limb.label} vendado (+35 HP ext., hemorragia detenida).` };
  }

  if (method === 'disinfect') {
    if (!limb.infected && p.infection <= 0) {
      return { ok: false, message: `${limb.label} no presenta infección activa.` };
    }
    if (!consumeInventoryItem(p.inventory, 'antiviral', 1)) {
      return { ok: false, message: 'Necesitas Suero antiviral.' };
    }
    limb.infected = false;
    limb.hp = clamp(limb.hp + 16, 0, limb.maxHp);
    p.infection = clamp(p.infection - 35, 0, 100);
    p.hp = clamp(p.hp + 10, 0, p.maxHp);
    return { ok: true, message: `${limb.label} desinfectado (-35% carga viral).` };
  }

  if (!limb.fractured) {
    return { ok: false, message: `${limb.label} no tiene fractura.` };
  }
  const usedScrap = consumeInventoryItem(p.inventory, 'chatarra', 1);
  if (!usedScrap && !consumeInventoryItem(p.inventory, 'vendaje', 1)) {
    return { ok: false, message: 'Necesitas Chatarra o Vendaje estéril para entablillar.' };
  }
  limb.fractured = false;
  limb.hp = clamp(limb.hp + 15, 0, limb.maxHp);
  return { ok: true, message: `Férula aplicada en ${limb.label}. Movilidad/fuerza restaurada.` };
}

export function canWashNearWaterOrSink(world: WorldState): boolean {
  const p = world.player;
  if (p.currentInteriorId) {
    const interior = world.interiors[p.currentInteriorId];
    return Boolean(interior && (interior.generatorFixed || interior.style === 'hospital' || interior.style === 'suburban'));
  }
  const ix = Math.floor(p.x);
  const iy = Math.floor(p.y);
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (getExteriorTile(world, ix + dx, iy + dy).terrain === 'water') {
        return true;
      }
    }
  }
  return false;
}

export function washPlayer(world: WorldState): { ok: boolean; message: string } {
  const p = world.player;
  if (p.bloodiness <= 2 && p.dirtiness <= 5) {
    return { ok: false, message: 'Ya estás limpio; tu olor corporal es mínimo.' };
  }
  const freeWater = canWashNearWaterOrSink(world);
  if (!freeWater && !consumeInventoryItem(p.inventory, 'agua', 1)) {
    return {
      ok: false,
      message: 'Necesitas 1 Botella de agua (o acercarte al río / edificio con agua).',
    };
  }
  p.bloodiness = 0;
  p.dirtiness = 0;
  p.scentRadius = computePlayerScentRadius(world);
  return {
    ok: true,
    message: freeWater
      ? 'Te lavaste en la fuente cercana. Rastro de sangre y olor reducido.'
      : 'Usaste 1 Botella de agua para limpiarte sangre y suciedad.',
  };
}

export function classifyLegacy(world: WorldState, p: PlayerCharacter): LegacyClassification {
  const score = p.daysSurvived * 3 + p.knownClueIds.length * 8 + p.npcHelpedCount * 6;
  if (p.npcHarmedCount >= 2 || world.npcs.filter((n) => n.opinion <= -40).length >= 3) {
    return 'Villano histórico';
  }
  if (score >= 30 || world.settlements.some((s) => s.foundedBy === p.name)) {
    return 'Leyenda local';
  }
  if (score >= 10 || p.knownClueIds.length >= 1) {
    return 'Superviviente recordado';
  }
  return 'Desconocido';
}

export function killPlayer(
  world: WorldState,
  causeOfDeath: string,
  events: StepEvents
): void {
  const p = world.player;
  if (!p.alive) return;
  if (p.currentInteriorId) {
    exitBuilding(world);
  }
  p.activeVehicleId = null;
  p.alive = false;
  p.hp = 0;
  p.causeOfDeath = causeOfDeath;
  events.sfx.push('death');

  const zone = getZoneAt(world, p.x, p.y);
  const classification = classifyLegacy(world, p);
  const dropped = [
    ...p.inventory.map((i) => ({ ...i })),
    ...(Object.values(p.equipment).filter(Boolean) as InventoryItem[]),
  ];

  const legacy: LegacyRecord = {
    id: `leg_${world.legacies.length + 1}_${world.day}`,
    characterName: p.name,
    profession: p.profession,
    classification,
    daysSurvived: Math.max(1, p.daysSurvived + 1),
    discoveriesCount: p.knownClueIds.length + p.knownFactIds.length,
    relationshipsCount: world.npcs.filter((n) => Math.abs(n.opinion) >= 25).length,
    settlementsFounded: world.settlements.filter((s) => s.foundedBy === p.name).length,
    worldImpactSummary: `${classification} · ${p.kills} amenazas abatidas · ${p.knownClueIds.length} pistas en ${zone.name}.`,
    causeOfDeath,
    deathDay: world.day,
    deathX: Math.floor(p.x),
    deathY: Math.floor(p.y),
    zoneId: zone.id,
    diaryNote: `Diario final de ${p.name}: "${causeOfDeath}. Dejo mi equipo en ${zone.name}."`,
    droppedItems: dropped,
  };

  world.legacies.unshift(legacy);

  const gx = Math.floor(p.x);
  const gy = Math.floor(p.y);
  const legacyContainerId = `cnt_legacy_${legacy.id}`;
  mutateExteriorTile(world, gx, gy, {
    prop: 'legacy_grave',
    walkable: false,
    containerId: legacyContainerId,
  });
  world.containers.push({
    id: legacyContainerId,
    x: gx,
    y: gy,
    zoneId: zone.id,
    propType: 'legacy_grave',
    label: `Mochila y diario de ${p.name}`,
    looted: false,
    items: legacy.droppedItems,
  });

  addChronicle(
    world,
    'personal',
    `${p.name} (${classification}) murió en ${zone.name}: ${causeOfDeath}.`
  );
  world.endings.colapso = clamp(world.endings.colapso + 3, 0, 100);
}

export function computeWorldStage(world: WorldState): WorldStage {
  const maxEnding = Math.max(...Object.values(world.endings));
  if (maxEnding >= 75 || world.day >= 22) return 'legado';
  if (maxEnding >= 50 || world.day >= 14) return 'evolucion';
  if (world.settlements.length >= 2 || world.day >= 8) return 'reorganizacion';
  if (world.day >= 3 || world.player.knownClueIds.length >= 2) return 'adaptacion';
  return 'caos';
}

export function advanceWorldHour(world: WorldState): void {
  world.hour += 1;
  world.totalHoursElapsed += 1;
  if (world.hour >= 24) {
    world.hour -= 24;
    world.day += 1;
    if (world.player.alive) world.player.daysSurvived += 1;
    world.globalDifficulty = 1 + world.day * 0.08;
  }

  world.stage = computeWorldStage(world);

  world.weatherTimer -= 1;
  if (world.weatherTimer <= 0) {
    world.weatherTimer = 4 + Math.floor(Math.random() * 6);
    const pool: WeatherType[] = ['despejado', 'despejado', 'lluvia', 'niebla_toxica', 'tormenta'];
    world.weather = pool[Math.floor(Math.random() * pool.length)];
  }

  let avgInfection = 0;
  const allZones = Object.values(world.zones);
  for (const z of allZones) {
    const envPressure =
      z.corpseDensity * 0.018 +
      z.radiationLevel * 0.015 +
      z.humanActivity * 0.008 +
      (world.weather === 'niebla_toxica' ? 0.45 : world.weather === 'lluvia' ? 0.12 : 0);
    const containment =
      z.controlledBy === 'militares' ? 0.35 : z.controlledBy === 'cientificos' ? 0.25 : 0;
    z.infectionLevel = clamp(z.infectionLevel + (envPressure - containment) * 0.25, 0, 100);
    avgInfection += z.infectionLevel;
  }
  avgInfection /= allZones.length;

  for (const nest of world.nests) {
    if (!nest.active) continue;
    const z = world.zones[nest.zoneId];
    const growthRate = 3 + (z ? z.infectionLevel * 0.08 : 2);
    nest.growth += growthRate;
    if (nest.growth >= 100 && nest.level < 3) {
      nest.growth = 0;
      nest.level += 1;
      addChronicle(
        world,
        'regional',
        `El ${nest.name} ha mutado a Nivel ${nest.level}, generando nuevas amenazas.`
      );
      if (world.enemies.length < 185) {
        const spawnArch: EnemyArchetype = nest.level >= 2 ? 'acechador' : 'mutante';
        const nestEnemy = createEnemyFromCatalog(
          `enm_nest_${world.totalHoursElapsed}_${world.enemies.length}`,
          spawnArch,
          nest.x + 1.5,
          nest.y + 1.5,
          nest.zoneId
        );
        world.enemies.push(nestEnemy);
        registerEnemyInStore(world.entities, nestEnemy, world.player.x, world.player.y);
      }
    }
  }

  // Nivel 2: NPC needs & off-screen states
  if (world.totalHoursElapsed % 3 === 0) {
    for (const n of world.npcs) {
      if (!n.alive) continue;
      n.needs.hunger = clamp(n.needs.hunger + 4, 0, 100);
      n.needs.thirst = clamp(n.needs.thirst + 5, 0, 100);
      n.needs.fatigue = clamp(n.needs.fatigue + 4, 0, 100);
      if (n.needs.hunger > 70 || n.needs.thirst > 70) {
        n.needs.mental = clamp(n.needs.mental - 4, 0, 100);
      }
      if (n.tier !== 'comun') {
        const activities = ['investigando', 'viajando', 'comerciando', 'patrullando'] as const;
        n.activity = activities[(world.totalHoursElapsed + n.name.length) % activities.length];
      }
    }
  }

  // Nivel 3: Global world simulation, exterior caravans, refugees & settlement maintenance
  if (world.totalHoursElapsed % 4 === 0) {
    for (const s of world.settlements) {
      s.foodStock = Math.max(0, s.foodStock - Math.max(1, Math.floor(s.population * 0.14)));
      s.waterStock = Math.max(0, s.waterStock - Math.max(1, Math.floor(s.population * 0.16)));
      s.wallIntegrity = clamp(s.wallIntegrity - 2, 0, 100);
      s.powerLevel = clamp(s.powerLevel - 3, 0, 100);
      if (s.foodStock === 0 || s.waterStock === 0 || s.wallIntegrity < 25) {
        s.morale = clamp(s.morale - 6, 0, 100);
      }
      if (s.morale < 30 && s.population > 6) {
        s.population -= 1;
        addChronicle(
          world,
          'regional',
          `${s.name}: Un grupo descontento cuestionó el liderazgo y abandonó el asentamiento.`
        );
      }
      if (!s.activeDilemma) {
        s.activeDilemma =
          SETTLEMENT_DILEMMAS[(world.day + s.population) % SETTLEMENT_DILEMMAS.length];
      }
    }

    const roll = (world.totalHoursElapsed * 17 + world.day * 31) % 6;
    if (roll === 0) {
      world.endings.cientifico = clamp(world.endings.cientifico + 1.5, 0, 100);
      addChronicle(world, 'global', 'Científicos: Análisis de cepas regionales avanza (+1.5%).');
    } else if (roll === 1) {
      world.endings.comercial = clamp(world.endings.comercial + 1.5, 0, 100);
      const ruta9Veh = world.vehicles.find((v) => v.id === 'veh_coche_ruta9');
      if (ruta9Veh && getItemCount(ruta9Veh.trunkItems, 'agua') < 3) {
        addInventoryItem(ruta9Veh.trunkItems, ITEM_TEMPLATES.agua, 1);
      }
      addChronicle(world, 'regional', 'Exterior: Una caravana comercial arribó al cruce de la Ruta 9.');
    } else if (roll === 2) {
      world.endings.militar = clamp(world.endings.militar + 1.2, 0, 100);
      addChronicle(world, 'global', 'Militares: Patrulla del Bastión repelió una incursión en el perímetro.');
    } else if (roll === 3) {
      world.zones.ciudad.infectionLevel = clamp(world.zones.ciudad.infectionLevel + 2.2, 0, 100);
      addChronicle(world, 'regional', 'Distrito Central: La concentración de cadáveres acelera la actividad de hordas.');
    } else if (roll === 4) {
      addChronicle(world, 'regional', 'Asentamientos: Muros y generadores requieren mantenimiento continuo.');
    } else {
      world.endings.colapso = clamp(
        world.endings.colapso + (avgInfection > 45 ? 1.8 : 0.7),
        0,
        100
      );
      const stableSet = world.settlements.find((s) => s.morale >= 50 && s.foodStock >= 10 && s.population < 50);
      if (stableSet) {
        stableSet.population += 1;
      }
      addChronicle(world, 'global', 'Exterior: Llegan refugiados huyendo de ciudades vecinas caídas.');
    }
  }

  // NPC autonomous base claiming & physical fortification on real world buildings
  if (world.totalHoursElapsed % 6 === 0) {
    tickNpcAutonomousBases(world);
  }

  // Dynamic random survivor encounters
  if (world.totalHoursElapsed % 5 === 0) {
    tickDynamicNpcEncounters(world);
  }

  for (const id of Object.keys(world.endings) as EndingId[]) {
    if (world.endings[id] >= 100 && !world.reachedEndings.includes(id)) {
      world.reachedEndings.push(id);
      addChronicle(
        world,
        'global',
        `HITO MUNDIAL ALCANZADO: El estado "${id.toUpperCase()}" se ha consolidado en la región.`
      );
    }
  }
}

export interface NearbyInteractable {
  kind: 'npc' | 'container' | 'door' | 'vehicle' | 'generator';
  id: string;
  label: string;
  x: number;
  y: number;
  distance: number;
}

export function findNearestInteractable(world: WorldState): NearbyInteractable | null {
  const p = world.player;

  if (p.activeVehicleId) {
    return {
      kind: 'vehicle',
      id: p.activeVehicleId,
      label: 'Bajar del vehículo',
      x: p.x,
      y: p.y,
      distance: 0,
    };
  }

  let best: NearbyInteractable | null = null;
  let bestDist = 2.35;

  if (p.currentInteriorId) {
    const interior = world.interiors[p.currentInteriorId];
    if (!interior) return null;

    const dExit = dist(p.x, p.y, interior.exitX + 0.5, interior.exitY + 0.5);
    if (dExit < bestDist) {
      bestDist = dExit;
      best = {
        kind: 'door',
        id: '__EXIT__',
        label: 'Salir al exterior',
        x: interior.exitX + 0.5,
        y: interior.exitY + 0.5,
        distance: dExit,
      };
    }

    if (interior.hasGenerator && !interior.generatorFixed) {
      const genTile = interior.tiles.find((t) => t.prop === 'generator');
      if (genTile) {
        const dGen = dist(p.x, p.y, genTile.x + 0.5, genTile.y + 0.5);
        if (dGen < bestDist) {
          bestDist = dGen;
          best = {
            kind: 'generator',
            id: interior.id,
            label: 'Reparar generador interior',
            x: genTile.x + 0.5,
            y: genTile.y + 0.5,
            distance: dGen,
          };
        }
      }
    }

    for (const c of interior.containers) {
      const d = dist(p.x, p.y, c.x + 0.5, c.y + 0.5);
      if (d < bestDist && (!c.looted || c.clueId)) {
        bestDist = d;
        best = {
          kind: 'container',
          id: c.id,
          label: c.looted ? `Revisar ${c.label}` : `Registrar ${c.label}`,
          x: c.x + 0.5,
          y: c.y + 0.5,
          distance: d,
        };
      }
    }
    return best;
  }

  for (const n of world.npcs) {
    if (!n.alive) continue;
    const d = dist(p.x, p.y, n.x, n.y);
    if (d < bestDist) {
      bestDist = d;
      best = {
        kind: 'npc',
        id: n.id,
        label: `Hablar con ${n.name}`,
        x: n.x,
        y: n.y,
        distance: d,
      };
    }
  }

  for (const interior of Object.values(world.interiors)) {
    const d = dist(p.x, p.y, interior.exteriorDoorX + 0.5, interior.exteriorDoorY + 0.5);
    if (d < bestDist) {
      bestDist = d;
      best = {
        kind: 'door',
        id: interior.id,
        label: `Entrar a ${interior.name}`,
        x: interior.exteriorDoorX + 0.5,
        y: interior.exteriorDoorY + 0.5,
        distance: d,
      };
    }
  }

  for (const v of world.vehicles) {
    const d = dist(p.x, p.y, v.x, v.y);
    if (d < bestDist) {
      bestDist = d;
      best = {
        kind: 'vehicle',
        id: v.id,
        label: `Subir a ${v.name}`,
        x: v.x,
        y: v.y,
        distance: d,
      };
    }
  }

  for (const c of world.containers) {
    const d = dist(p.x, p.y, c.x + 0.5, c.y + 0.5);
    if (d < bestDist && (!c.looted || c.clueId)) {
      bestDist = d;
      best = {
        kind: 'container',
        id: c.id,
        label: c.looted ? `Revisar ${c.label}` : `Registrar ${c.label}`,
        x: c.x + 0.5,
        y: c.y + 0.5,
        distance: d,
      };
    }
  }

  return best;
}

export function findContainerById(
  world: WorldState,
  containerId: string
): WorldContainer | null {
  const ext = world.containers.find((cnt) => cnt.id === containerId);
  if (ext) return ext;
  if (world.player.currentInteriorId) {
    const interior = world.interiors[world.player.currentInteriorId];
    return interior?.containers.find((cnt) => cnt.id === containerId) ?? null;
  }
  return null;
}

export function stepContainerSearch(
  world: WorldState,
  containerId: string,
  dt: number
): {
  container: WorldContainer | null;
  newlyRevealed: InventoryItem[];
  discoveredClueTitle?: string;
  completed: boolean;
} {
  const c = findContainerById(world, containerId);
  if (!c) {
    return { container: null, newlyRevealed: [], completed: false };
  }

  if (c.searched || (c.searchProgress ?? 0) >= 1) {
    c.searchProgress = 1;
    c.searched = true;
    c.revealedCount = c.items.length;
    return { container: c, newlyRevealed: [], completed: true };
  }

  const p = world.player;
  const stats = getPlayerCombatStats(p);
  const speedMult =
    (p.traits.includes('observador') ? 1.35 : 1) * (1 + stats.lootBonus * 0.5);
  const baseDuration = 1.45 + Math.min(1.4, c.items.length * 0.28);
  const prevRevealed = c.revealedCount ?? 0;

  c.searchProgress = clamp((c.searchProgress ?? 0) + (dt * speedMult) / baseDuration, 0, 1);
  const nextRevealed =
    c.searchProgress >= 1
      ? c.items.length
      : Math.floor(c.searchProgress * c.items.length);
  c.revealedCount = nextRevealed;

  const newlyRevealed =
    nextRevealed > prevRevealed ? c.items.slice(prevRevealed, nextRevealed) : [];

  let discoveredClueTitle: string | undefined;
  const completed = c.searchProgress >= 1;
  if (completed) {
    c.searched = true;
    if (c.clueId && !p.knownClueIds.includes(c.clueId)) {
      const clue = world.cluesCatalog[c.clueId];
      if (clue) {
        clue.discoveredDay = world.day;
        clue.discoveredBy = p.name;
        p.knownClueIds.push(clue.id);
        discoveredClueTitle = clue.title;
        if (clue.unlocksEnding && clue.endingBoost) {
          world.endings[clue.unlocksEnding] = clamp(
            world.endings[clue.unlocksEnding] + clue.endingBoost,
            0,
            100
          );
        }
        addChronicle(
          world,
          'personal',
          `${p.name} descubrió "${clue.title}" al registrar ${c.label}.`
        );
        world.floatingTexts.push({
          x: c.x + 0.5,
          y: c.y,
          text: `Pista: ${clue.title}`,
          color: '#fbbf24',
          life: 1.8,
          maxLife: 1.8,
        });
      }
    }
    if (c.items.length === 0) {
      c.looted = true;
      const tile = tileAt(world, c.x, c.y);
      if (tile) tile.looted = true;
    }
  }

  return { container: c, newlyRevealed, discoveredClueTitle, completed };
}

export function takeItemFromContainer(
  world: WorldState,
  containerId: string,
  itemId: string
): { taken: InventoryItem | null; message: string } {
  const c = findContainerById(world, containerId);
  if (!c) return { taken: null, message: 'Contenedor no encontrado.' };
  const revealedLimit = c.searched ? c.items.length : c.revealedCount ?? 0;
  const idx = c.items.findIndex((it, i) => i < revealedLimit && it.id === itemId);
  if (idx === -1) return { taken: null, message: 'Aún no encontraste ese objeto.' };

  const [item] = c.items.splice(idx, 1);
  if (!c.searched && (c.revealedCount ?? 0) > 0) {
    c.revealedCount = Math.max(0, (c.revealedCount ?? 0) - 1);
  }

  const stats = getPlayerCombatStats(world.player);
  const stackable =
    item.category === 'consumible' ||
    item.category === 'medico' ||
    item.category === 'municion' ||
    item.category === 'material';
  const bonusQty =
    stats.lootBonus > 0 && stackable
      ? Math.max(1, Math.round(item.quantity * stats.lootBonus))
      : 0;
  const totalQty = item.quantity + bonusQty;
  addInventoryItem(world.player.inventory, item, totalQty);

  if (c.searched && c.items.length === 0) {
    c.looted = true;
    const tile = tileAt(world, c.x, c.y);
    if (tile) tile.looted = true;
  }

  return {
    taken: { ...item, quantity: totalQty },
    message: `Tomaste ${item.name} ×${totalQty}.`,
  };
}

export function takeAllFromContainer(
  world: WorldState,
  containerId: string
): { items: InventoryItem[]; message: string } {
  const c = findContainerById(world, containerId);
  if (!c) return { items: [], message: 'Contenedor no encontrado.' };
  const limit = c.searched ? c.items.length : c.revealedCount ?? 0;
  if (limit <= 0) return { items: [], message: 'Nada descubierto todavía.' };

  const picked: InventoryItem[] = [];
  const toTake = c.items.splice(0, limit);
  c.revealedCount = Math.max(0, (c.revealedCount ?? 0) - toTake.length);
  const stats = getPlayerCombatStats(world.player);

  for (const it of toTake) {
    const stackable =
      it.category === 'consumible' ||
      it.category === 'medico' ||
      it.category === 'municion' ||
      it.category === 'material';
    const bonusQty =
      stats.lootBonus > 0 && stackable
        ? Math.max(1, Math.round(it.quantity * stats.lootBonus))
        : 0;
    const totalQty = it.quantity + bonusQty;
    addInventoryItem(world.player.inventory, it, totalQty);
    picked.push({ ...it, quantity: totalQty });
  }

  if (c.searched && c.items.length === 0) {
    c.looted = true;
    const tile = tileAt(world, c.x, c.y);
    if (tile) tile.looted = true;
  }

  return {
    items: picked,
    message:
      picked.length > 0
        ? `Recogido: ${picked.map((i) => `${i.name} ×${i.quantity}`).join(', ')}`
        : 'Contenedor vacío.',
  };
}

export function lootContainer(
  world: WorldState,
  containerId: string
): { items: InventoryItem[]; clueTitle?: string } {
  const stepRes = stepContainerSearch(world, containerId, 10);
  const takeRes = takeAllFromContainer(world, containerId);
  return {
    items: takeRes.items,
    clueTitle: stepRes.discoveredClueTitle,
  };
}

export function repairInteriorGenerator(world: WorldState, interiorId: string): string {
  const interior = world.interiors[interiorId];
  if (!interior || !interior.hasGenerator) return 'No hay generador aquí.';
  if (interior.generatorFixed) return 'El generador ya funciona.';
  const stats = getPlayerCombatStats(world.player);
  const isTech =
    world.player.profession === 'electricista' ||
    world.player.profession === 'mecanico' ||
    stats.repairBonus >= 0.3;
  if (!isTech && !consumeInventoryItem(world.player.inventory, 'chatarra', 1)) {
    return 'Necesitas 1 de Chatarra (o ser Mecánico/Electricista) para repararlo.';
  }
  interior.generatorFixed = true;
  world.endings.comunitario = clamp(world.endings.comunitario + 5, 0, 100);
  addChronicle(
    world,
    'personal',
    `${world.player.name} reactivó el generador de ${interior.name}.`
  );
  return `Generador de ${interior.name} reactivado (+5 Estado Comunitario).`;
}

export function useItemFromInventory(world: WorldState, itemId: string): string | null {
  const p = world.player;
  const item = p.inventory.find((i) => i.id === itemId);
  if (!item) return null;

  if (item.equipStats) {
    return equipInventoryItem(world, itemId);
  }

  if (!consumeInventoryItem(p.inventory, itemId, 1)) return null;

  if (itemId === 'racion') {
    p.hunger = clamp(p.hunger - 40, 0, 100);
    p.morale = clamp(p.morale + 10, 0, 100);
    return 'Ración consumida (-40 Hambre).';
  }
  if (itemId === 'agua') {
    p.thirst = clamp(p.thirst - 45, 0, 100);
    p.stamina = clamp(p.stamina + 15, 0, 100);
    return 'Agua bebida (-45 Sed).';
  }
  if (itemId === 'vendaje') {
    if (p.limbs) {
      const targetLimb =
        Object.values(p.limbs).find((l) => l.bleeding) ??
        Object.values(p.limbs).sort((a, b) => a.hp - b.hp)[0];
      if (targetLimb) {
        targetLimb.bleeding = false;
        targetLimb.bandaged = true;
        targetLimb.hp = clamp(targetLimb.hp + 35, 0, targetLimb.maxHp);
      }
      p.bleeding = Object.values(p.limbs).some((l) => l.bleeding);
    } else {
      p.bleeding = false;
    }
    p.hp = clamp(p.hp + 24, 0, p.maxHp);
    p.scentRadius = computePlayerScentRadius(world);
    return 'Herida vendada (+24 Salud, hemorragia detenida).';
  }
  if (itemId === 'antiviral') {
    if (p.limbs) {
      for (const l of Object.values(p.limbs)) {
        l.infected = false;
      }
    }
    p.infection = clamp(p.infection - 35, 0, 100);
    p.hp = clamp(p.hp + 10, 0, p.maxHp);
    return 'Suero aplicado (-35% Infección).';
  }
  return null;
}

export function getReputationLabel(opinion: number): string {
  if (opinion >= 60) return 'Aliado leal';
  if (opinion >= 25) return 'Confianza';
  if (opinion >= -10) return 'Neutral';
  if (opinion >= -45) return 'Receloso';
  return 'Hostil';
}

export function getSpecialDialogueOptions(
  world: WorldState,
  _npc: NpcEntity
): SpecialDialogueOption[] {
  const p = world.player;
  const opts: SpecialDialogueOption[] = [];

  if (p.profession === 'medico' || p.profession === 'cientifico') {
    opts.push({
      id: 'spec_med_scan',
      tag: p.profession === 'medico' ? '[Médico]' : '[Científico]',
      label: 'Examinar signos clínicos y resistencia viral',
      description: 'Evalúa si el contacto oculta síntomas o inmunidad natural.',
    });
  }
  if (p.profession === 'mecanico' || p.profession === 'electricista') {
    opts.push({
      id: 'spec_tech_help',
      tag: p.profession === 'mecanico' ? '[Mecánico]' : '[Electricista]',
      label: 'Ofrecer calibración de equipo o radio',
      description: 'Mejora la opinión personal (+18) y aporta al orden técnico.',
    });
  }
  if (p.profession === 'policia' || p.profession === 'militar') {
    opts.push({
      id: 'spec_tactical',
      tag: p.profession === 'policia' ? '[Policía]' : '[Militar]',
      label: 'Coordinar defensa perimetral contra hordas',
      description: 'Refuerza seguridad del NPC y mejora el orden regional.',
    });
  }
  if (p.profession === 'agricultor' || p.profession === 'cocinero') {
    opts.push({
      id: 'spec_provisions',
      tag: p.profession === 'agricultor' ? '[Agricultor]' : '[Cocinero]',
      label: 'Compartir técnicas de conservación y racionamiento',
      description: 'Alivia el hambre del contacto y refuerza la red comunitaria.',
    });
  }
  if (p.traits.includes('carismatico')) {
    opts.push({
      id: 'spec_charisma',
      tag: '[Carismático]',
      label: 'Convencer de revelar su verdadero temor y objetivo',
      description: 'Gana confianza personal rápidamente (+20 Reputación).',
    });
  }
  if (p.traits.includes('observador')) {
    opts.push({
      id: 'spec_observe',
      tag: '[Observador]',
      label: 'Analizar gestos, heridas y contradicciones',
      description: 'Detecta si oculta algo importante sin alertar al contacto.',
    });
  }
  if (p.traits.includes('fuerte')) {
    opts.push({
      id: 'spec_strong',
      tag: '[Fuerte]',
      label: 'Imponer presencia o cargar equipo pesado',
      description: 'Demuestra firmeza física para disuadir saqueadores o proteger civiles.',
    });
  }
  if (p.traits.includes('sigiloso')) {
    opts.push({
      id: 'spec_stealth',
      tag: '[Sigiloso]',
      label: 'Enseñar rutas silenciosas para esquivar hordas',
      description: 'Aumenta la seguridad del contacto (+18) y la confianza (+14).',
    });
  }

  return opts;
}

export function executeSpecialDialogueOption(
  world: WorldState,
  npcId: string,
  optionId: string
): string {
  const npc = world.npcs.find((n) => n.id === npcId);
  if (!npc || !npc.alive) return 'Contacto no disponible.';

  if (optionId === 'spec_med_scan') {
    if (npc.isImmune) {
      npc.immunityKnown = true;
      npc.opinion = clamp(npc.opinion + 10, -100, 100);
      world.endings.evolutivo = clamp(world.endings.evolutivo + 6, 0, 100);
      addChronicle(
        world,
        'personal',
        `Diagnóstico clínico: ${npc.name} posee inmunidad asintomática real.`
      );
      return `Examen médico completado: ¡${npc.name} presenta anticuerpos inmunes sin haberlo sabido!`;
    }
    npc.hp = clamp(npc.hp + 12, 0, npc.maxHp);
    npc.opinion = clamp(npc.opinion + 15, -100, 100);
    world.player.npcHelpedCount += 1;
    return `Atendiste heridas menores de ${npc.name} (+15 Reputación). No muestra inmunidad natural.`;
  }

  if (optionId === 'spec_tech_help') {
    npc.opinion = clamp(npc.opinion + 18, -100, 100);
    world.player.npcHelpedCount += 1;
    npc.trustMemory = 'Revisaste su equipo de radio y herramientas.';
    return `Calibraste el equipo de ${npc.name} (+18 Reputación personal).`;
  }

  if (optionId === 'spec_charisma') {
    npc.opinion = clamp(npc.opinion + 20, -100, 100);
    npc.needs.mental = clamp(npc.needs.mental + 12, 0, 100);
    npc.trustMemory = 'Le inspiraste confianza genuina al conversar.';
    return `${npc.name} baja la guardia contigo (+20 Reputación personal).`;
  }

  if (optionId === 'spec_tactical') {
    npc.needs.security = clamp(npc.needs.security + 25, 0, 100);
    npc.opinion = clamp(npc.opinion + 14, -100, 100);
    world.endings.militar = clamp(world.endings.militar + 4, 0, 100);
    return `Trazaron puntos de tiro y cobertura juntos (+14 Reputación · +Seguridad).`;
  }

  if (optionId === 'spec_provisions') {
    npc.needs.hunger = clamp(npc.needs.hunger - 18, 0, 100);
    npc.needs.mental = clamp(npc.needs.mental + 10, 0, 100);
    npc.opinion = clamp(npc.opinion + 16, -100, 100);
    world.player.npcHelpedCount += 1;
    world.endings.comunitario = clamp(world.endings.comunitario + 4, 0, 100);
    return `Compartiste métodos de racionamiento y cocina con ${npc.name} (+16 Reputación · +Estado Comunitario).`;
  }

  if (optionId === 'spec_observe') {
    if (npc.isImmune && !npc.immunityKnown) {
      npc.immunityKnown = true;
      return `Notas cicatrices antiguas de mordedura ya sanadas sin fiebre: ¡${npc.name} oculta inmunidad real!`;
    }
    npc.opinion = clamp(npc.opinion + 8, -100, 100);
    return `Observaste a ${npc.name}: su mayor preocupación sigue siendo "${npc.fear}".`;
  }

  if (optionId === 'spec_strong') {
    if (npc.faction === 'saqueadores') {
      npc.opinion = clamp(npc.opinion + 12, -100, 100);
      npc.trustMemory = 'Te respeta por no dejarte intimidar.';
      return `Tu firmeza física hace que ${npc.name} modere el tono (+12 Reputación).`;
    }
    npc.needs.security = clamp(npc.needs.security + 16, 0, 100);
    npc.opinion = clamp(npc.opinion + 12, -100, 100);
    return `Ayudaste a ${npc.name} a reforzar cargas y cobertura (+12 Reputación).`;
  }

  if (optionId === 'spec_stealth') {
    npc.needs.security = clamp(npc.needs.security + 18, 0, 100);
    npc.opinion = clamp(npc.opinion + 14, -100, 100);
    return `Indicaste senderos silenciosos a ${npc.name} (+14 Reputación · +Seguridad).`;
  }

  return 'Conversación actualizada.';
}

export function askNpcForRumor(world: WorldState, npcId: string): RumorEntry | null {
  const npc = world.npcs.find((n) => n.id === npcId);
  if (!npc || !npc.alive) return null;

  const unheard = RUMORS_POOL.filter(
    (r) => !world.player.rumors.some((pr) => pr.id === r.id)
  );
  if (unheard.length === 0) return null;

  const picked = unheard[(world.day + npc.name.length) % unheard.length];
  const entry: RumorEntry = {
    id: picked.id,
    text: picked.text,
    sourceName: npc.name,
    zoneId: picked.zoneId,
    truth: picked.truth,
    verified: false,
    verificationOutcome: picked.verificationOutcome,
    dayHeard: world.day,
  };
  world.player.rumors.unshift(entry);
  addChronicle(world, 'personal', `Rumor oído de ${npc.name}: "${picked.text}"`);
  return entry;
}

export function verifyZoneRumors(world: WorldState, zoneId: ZoneId): void {
  for (const r of world.player.rumors) {
    if (!r.verified && r.zoneId === zoneId) {
      r.verified = true;
      addChronicle(
        world,
        'personal',
        `Rumor verificado en ${world.zones[zoneId]?.name}: ${r.verificationOutcome}`
      );
    }
  }
}

export function shareKnowledgeWithNpc(
  world: WorldState,
  npcId: string
): { learnedFact?: KnowledgeFact; message: string } {
  const npc = world.npcs.find((n) => n.id === npcId);
  if (!npc || !npc.alive) return { message: 'El contacto no está disponible.' };
  const p = world.player;

  const charismaBonus = p.traits.includes('carismatico') ? 10 : 0;
  const unknownFact = npc.knownFacts.find((f) => !p.knownFactIds.includes(f.id));
  if (!unknownFact) {
    return { message: `${npc.name} ya compartió todo lo que sabía contigo.` };
  }

  if (npc.opinion < 5 && p.knownClueIds.length === 0) {
    return {
      message: `${npc.name} desconfía demasiado. Necesitas aportar una pista, ayuda o suministros primero.`,
    };
  }

  p.knownFactIds.push(unknownFact.id);
  npc.opinion = clamp(npc.opinion + 12 + charismaBonus, -100, 100);
  npc.trustMemory = `Intercambiaron información clave (${unknownFact.title}).`;

  if (unknownFact.category === 'laboratorio') {
    world.endings.cientifico = clamp(world.endings.cientifico + 6, 0, 100);
  } else if (unknownFact.category === 'ruta') {
    world.endings.comercial = clamp(world.endings.comercial + 6, 0, 100);
  } else if (unknownFact.category === 'inmune') {
    world.endings.evolutivo = clamp(world.endings.evolutivo + 6, 0, 100);
  }

  addChronicle(world, 'personal', `${npc.name} reveló "${unknownFact.title}" a ${p.name}.`);
  return {
    learnedFact: unknownFact,
    message: `Has aprendido: ${unknownFact.title} — ${unknownFact.detail}`,
  };
}

export function giveItemToNpc(
  world: WorldState,
  npcId: string,
  itemId: string
): string {
  const npc = world.npcs.find((n) => n.id === npcId);
  if (!npc || !npc.alive) return 'NPC no disponible.';
  const p = world.player;
  if (!consumeInventoryItem(p.inventory, itemId, 1)) {
    return 'No tienes ese objeto en tu mochila.';
  }

  const isDesired = npc.wantsItemId === itemId;
  const gain = (isDesired ? 28 : 12) + (p.traits.includes('carismatico') ? 8 : 0);
  npc.opinion = clamp(npc.opinion + gain, -100, 100);
  npc.hostileToPlayer = npc.opinion <= -60;
  p.npcHelpedCount += 1;
  npc.trustMemory = isDesired
    ? `Recibió exactamente lo que necesitaba (${itemId}).`
    : `Agradece el gesto de compartir suministros.`;

  if (isDesired && npc.offerItemId && ITEM_TEMPLATES[npc.offerItemId]) {
    addInventoryItem(p.inventory, ITEM_TEMPLATES[npc.offerItemId], 1);
    if (npc.faction === 'cientificos') {
      world.endings.cientifico = clamp(world.endings.cientifico + 10, 0, 100);
    } else if (npc.faction === 'militares') {
      world.endings.militar = clamp(world.endings.militar + 8, 0, 100);
    } else if (npc.faction === 'comerciantes') {
      world.endings.comercial = clamp(world.endings.comercial + 8, 0, 100);
    }
    addChronicle(
      world,
      'personal',
      `Intercambio exitoso con ${npc.name}: obtuviste ${ITEM_TEMPLATES[npc.offerItemId].name}.`
    );
    return `${npc.name} acepta el trato (+${gain} Reputación) y te entrega ${ITEM_TEMPLATES[npc.offerItemId].name}.`;
  }

  return `${npc.name} agradece tu aporte (+${gain} Reputación personal).`;
}

export function getSettlementTierLabel(population: number): string {
  if (population >= 50) return 'Asentamiento';
  if (population >= 20) return 'Comunidad';
  return 'Refugio';
}

export function getNpcGreetingAndReaction(world: WorldState, npc: NpcEntity): string {
  const p = world.player;
  const parts: string[] = [];
  if (npc.opinion >= 45) {
    parts.push(`Me alegra volver a verte con vida, ${p.name}.`);
  } else if (npc.opinion <= -25) {
    parts.push('No des un paso más de la cuenta. No confío en ti.');
  } else {
    parts.push(npc.dialogueLine);
  }

  if (p.bleeding || p.bloodiness >= 45) {
    parts.push(
      npc.alignment === 'altruista'
        ? 'Estás empapado en sangre. Lávate o véndate rápido antes de que los errantes sigan tu rastro.'
        : 'Vienes cubierto de sangre... o acabas de salir de una pelea o estás atrayendo a toda la manzana.'
    );
  } else if (p.dirtiness >= 65) {
    parts.push('Hueles a polvo y carroña desde lejos; los infectados perciben ese olor antes de verte.');
  }
  return parts.join(' ');
}

export function executeRpgDialogueTopic(
  world: WorldState,
  npcId: string,
  topicId: 'who' | 'region' | 'persuade' | 'intimidate' | 'medical_aid'
): { npcReply: string; outcomeNote?: string } {
  const npc = world.npcs.find((n) => n.id === npcId);
  if (!npc || !npc.alive) return { npcReply: 'El contacto ya no responde.' };
  const p = world.player;
  const zone = world.zones[npc.zoneId];

  if (topicId === 'who') {
    return {
      npcReply: `Soy ${npc.name}, ${npc.role}. ${npc.personality}. Mi meta ahora mismo es ${npc.goal.toLowerCase()}, aunque te confieso que temo ${npc.fear.toLowerCase()}.`,
    };
  }

  if (topicId === 'region') {
    const inf = Math.round(zone?.infectionLevel ?? 0);
    const stageDesc =
      world.stage === 'caos'
        ? 'Todo sigue colapsando a cada hora.'
        : world.stage === 'adaptacion'
          ? 'Ya empiezan a levantarse refugios en los viejos edificios.'
          : 'Las facciones ya se disputan cada cruce y recurso.';
    return {
      npcReply: `Estamos en ${zone?.name ?? 'este sector'} (Infección ${inf}%). ${stageDesc} Últimamente me dedico a seguir ${npc.activity}.`,
    };
  }

  if (topicId === 'persuade') {
    const hasCharisma = p.traits.includes('carismatico');
    const success = hasCharisma || npc.opinion >= 15;
    if (success) {
      const bonus = hasCharisma ? 18 : 10;
      npc.opinion = clamp(npc.opinion + bonus, -100, 100);
      npc.needs.mental = clamp(npc.needs.mental + 8, 0, 100);
      npc.trustMemory = 'Lograste persuadirlo con tacto y palabras claras.';
      return {
        npcReply:
          'Tienes razón... en tiempos así no sirve de nada encerrarse en la desconfianza. Cuenta conmigo si necesitas cubrirte la espalda.',
        outcomeNote: `[Persuasión exitosa · +${bonus} Reputación]`,
      };
    }
    npc.opinion = clamp(npc.opinion - 4, -100, 100);
    return {
      npcReply: 'Palabras bonitas no llenan la cantimplora. Demuéstralo con hechos primero.',
      outcomeNote: '[Persuasión fallida · -4 Reputación]',
    };
  }

  if (topicId === 'intimidate') {
    const intimidating =
      p.traits.includes('fuerte') ||
      p.profession === 'militar' ||
      p.profession === 'policia' ||
      Boolean(p.equipment.ranged);
    if (intimidating && npc.faction !== 'militares') {
      npc.opinion = clamp(npc.opinion - 12, -100, 100);
      npc.needs.security = clamp(npc.needs.security - 10, 0, 100);
      npc.trustMemory = 'Lo presionaste mostrando fuerza.';
      const gift =
        npc.offerItemId && ITEM_TEMPLATES[npc.offerItemId]
          ? ITEM_TEMPLATES[npc.offerItemId]
          : ITEM_TEMPLATES.agua;
      addInventoryItem(p.inventory, gift, 1);
      return {
        npcReply: `Baja el arma... toma este ${gift.name} y déjame en paz.`,
        outcomeNote: `[Intimidación exitosa · +1 ${gift.name} · -12 Reputación]`,
      };
    }
    npc.opinion = clamp(npc.opinion - 22, -100, 100);
    npc.hostileToPlayer = npc.opinion <= -60;
    return {
      npcReply: '¿Crees que me asustas? He sobrevivido a cosas peores que tú.',
      outcomeNote: '[Intimidación rechazada · -22 Reputación]',
    };
  }

  if (npc.hp >= npc.maxHp) {
    return {
      npcReply: 'Estoy entero por ahora, pero gracias por preguntar.',
    };
  }
  if (!consumeInventoryItem(p.inventory, 'vendaje', 1)) {
    return {
      npcReply: 'Agradezco el gesto, pero no cargas vendajes encima.',
    };
  }
  npc.hp = clamp(npc.hp + 28, 0, npc.maxHp);
  npc.opinion = clamp(npc.opinion + 24, -100, 100);
  p.npcHelpedCount += 1;
  npc.trustMemory = 'Curaste sus heridas cuando lo necesitaba.';
  return {
    npcReply: 'Eso detiene el dolor... no olvidaré que gastaste un vendaje en mí.',
    outcomeNote: '[Auxilio médico · +24 Reputación · +28 HP al NPC]',
  };
}

export function tickDynamicNpcEncounters(world: WorldState): void {
  const p = world.player;
  // Prune far dead procedural NPCs so memory stays lean
  for (let i = world.npcs.length - 1; i >= 0; i--) {
    const n = world.npcs[i];
    if (n.isProcedural && !n.alive && dist(n.x, n.y, p.x, p.y) > 75) {
      world.entities.npcById.delete(n.id);
      world.entities.transforms.delete(n.id);
      world.entities.health.delete(n.id);
      world.entities.npcBrains.delete(n.id);
      world.entities.npcNeeds.delete(n.id);
      world.entities.npcSocial.delete(n.id);
      world.npcs.splice(i, 1);
    }
  }

  let aliveProceduralCount = 0;
  for (let i = 0; i < world.npcs.length; i++) {
    if (world.npcs[i].isProcedural && world.npcs[i].alive) aliveProceduralCount++;
  }
  if (aliveProceduralCount >= 12) return;

  const rng = mulberry32(
    world.seed + world.totalHoursElapsed * 131 + world.npcs.length * 41
  );
  const zPick = ZONE_DEFINITIONS[Math.floor(rng() * (ZONE_DEFINITIONS.length - 1))];
  for (let attempt = 0; attempt < 8; attempt++) {
    const ang = rng() * Math.PI * 2;
    const rad = 18 + rng() * Math.max(24, zPick.radius * 0.75);
    const nx = Math.floor(zPick.x + Math.cos(ang) * rad) + 0.5;
    const ny = Math.floor(zPick.y + Math.sin(ang) * rad) + 0.5;
    if (dist(nx, ny, p.x, p.y) < 16) continue;
    const t = getExteriorTile(world, Math.floor(nx), Math.floor(ny));
    if (!t.walkable) continue;

    const spawned = createProceduralNpc(
      `npc_dyn_${world.totalHoursElapsed}_${world.npcs.length}`,
      { x: nx, y: ny, zoneId: zPick.id, rng }
    );
    world.npcs.push(spawned);
    registerNpcInStore(world.entities, spawned, p.x, p.y);
    addChronicle(
      world,
      'regional',
      `Encuentro en ${zPick.name}: ${spawned.name} (${spawned.role}) merodea el sector.`
    );
    break;
  }
}

export function tickNpcAutonomousBases(world: WorldState): void {
  const claimedIds = new Set(
    world.settlements.map((s) => s.claimedBuildingId).filter(Boolean) as string[]
  );
  const claimableBlueprints = BUILDING_BLUEPRINTS.filter(
    (bp) => bp.claimableCategory && !claimedIds.has(bp.id)
  );

  // Claim an empty real-world building (gasolinera, almacén, comisaría, hangar, armería, capilla)
  if (claimableBlueprints.length > 0 && world.settlements.length < 7) {
    const factionOrder: FactionId[] = [
      'comerciantes',
      'militares',
      'supervivientes',
      'religiosos',
      'cientificos',
    ];
    const faction =
      factionOrder[(world.settlements.length + world.day) % factionOrder.length];

    const preferred = claimableBlueprints.find((bp) => {
      if (faction === 'comerciantes') {
        return bp.claimableCategory === 'gasolinera' || bp.claimableCategory === 'hangar';
      }
      if (faction === 'militares') {
        return bp.claimableCategory === 'comisaria' || bp.claimableCategory === 'armeria';
      }
      if (faction === 'religiosos') {
        return bp.claimableCategory === 'capilla';
      }
      return bp.claimableCategory === 'almacen' || bp.claimableCategory === 'granja';
    });
    const bp = preferred ?? claimableBlueprints[0];
    const founderNpc =
      world.npcs.find((n) => n.alive && n.faction === faction) ??
      world.npcs.find((n) => n.alive);
    const baseNames: Record<FactionId, string> = {
      comerciantes: 'Puesto Comercial',
      militares: 'Destacamento',
      supervivientes: 'Refugio Vecinal',
      religiosos: 'Santuario',
      cientificos: 'Puesto de Campo',
      saqueadores: 'Bastión',
    };

    const newBase: Settlement = {
      id: `set_npc_${bp.id}_${world.totalHoursElapsed}`,
      name: `${baseNames[faction]} · ${bp.name}`,
      zoneId: bp.zoneId,
      x: bp.exteriorDoorX,
      y: bp.exteriorDoorY + 1,
      foundedBy: founderNpc ? founderNpc.name : 'Supervivientes locales',
      claimedBuildingId: bp.id,
      claimedBuildingName: bp.name,
      claimedFaction: faction,
      fortificationLevel: 1,
      population: 8,
      foodStock: 20,
      waterStock: 20,
      powerLevel: bp.hasGenerator ? 72 : 45,
      wallIntegrity: 76,
      defense: 18,
      morale: 66,
      activeDilemma:
        SETTLEMENT_DILEMMAS[world.settlements.length % SETTLEMENT_DILEMMAS.length],
    };
    world.settlements.push(newBase);
    fortifyBuildingPerimeter(world, bp.id, 1, faction);
    addChronicle(
      world,
      'regional',
      `${newBase.foundedBy} ocupó ${bp.name} y levantó barricadas y hoguera inicial.`
    );
  }

  // Upgrade physical fortifications on existing claimed buildings
  for (const s of world.settlements) {
    if (!s.claimedBuildingId) continue;
    const currentLvl = s.fortificationLevel ?? 0;
    if (currentLvl < 4 && s.wallIntegrity >= 42 && s.morale >= 42) {
      const nextLvl = currentLvl + 1;
      s.fortificationLevel = nextLvl;
      s.defense = clamp(s.defense + 6, 0, 100);
      fortifyBuildingPerimeter(world, s.claimedBuildingId, nextLvl, s.claimedFaction);
      const stageDesc =
        nextLvl === 2
          ? 'vallado perimetral'
          : nextLvl === 3
            ? 'huertos defensivos y cerca trasera'
            : 'antena de radio y control armado';
      addChronicle(
        world,
        'regional',
        `${s.name} amplió su base física en ${s.claimedBuildingName ?? 'el sector'} con ${stageDesc} (Nv.${nextLvl}).`
      );
    }
  }
}

export function foundOrSupportSettlement(
  world: WorldState,
  customName: string
): { ok: boolean; message: string } {
  const p = world.player;
  const zone = getZoneAt(world, p.x, p.y);
  const existing = world.settlements.find((s) => s.zoneId === zone.id);

  if (existing) {
    if (!consumeInventoryItem(p.inventory, 'chatarra', 1)) {
      return { ok: false, message: 'Necesitas al menos 1 de Chatarra para reparar muros y generador.' };
    }
    existing.wallIntegrity = clamp(existing.wallIntegrity + 20, 0, 100);
    existing.powerLevel = clamp(existing.powerLevel + 18, 0, 100);
    existing.defense = clamp(existing.defense + 8, 0, 100);
    existing.morale = clamp(existing.morale + 6, 0, 100);
    let fortNote = '';
    if (existing.claimedBuildingId && (existing.fortificationLevel ?? 0) < 4 && existing.wallIntegrity >= 80) {
      existing.fortificationLevel = (existing.fortificationLevel ?? 0) + 1;
      fortifyBuildingPerimeter(
        world,
        existing.claimedBuildingId,
        existing.fortificationLevel,
        existing.claimedFaction
      );
      fortNote = ` Fortificación física Nv.${existing.fortificationLevel}/4.`;
    }
    world.endings.comunitario = clamp(world.endings.comunitario + 5, 0, 100);
    return {
      ok: true,
      message: `Mantenimiento en ${existing.name}: +20 Muros, +18 Energía, +8 Defensa.${fortNote}`,
    };
  }

  if (getItemCount(p.inventory, 'chatarra') < 2) {
    return { ok: false, message: 'Necesitas 2 de Chatarra para levantar un refugio comunitario.' };
  }

  consumeInventoryItem(p.inventory, 'chatarra', 2);
  const claimedIds = new Set(
    world.settlements.map((s) => s.claimedBuildingId).filter(Boolean) as string[]
  );
  const nearbyClaimable = BUILDING_BLUEPRINTS.find(
    (bp) =>
      bp.claimableCategory &&
      !claimedIds.has(bp.id) &&
      dist(p.x, p.y, bp.exteriorDoorX, bp.exteriorDoorY) < 42
  );

  const newSettlement: Settlement = {
    id: `set_${world.settlements.length + 1}_${world.day}`,
    name: customName.trim() || `Refugio ${zone.name}`,
    zoneId: zone.id,
    x: nearbyClaimable ? nearbyClaimable.exteriorDoorX : Math.floor(p.x),
    y: nearbyClaimable ? nearbyClaimable.exteriorDoorY + 1 : Math.floor(p.y),
    foundedBy: p.name,
    claimedBuildingId: nearbyClaimable?.id,
    claimedBuildingName: nearbyClaimable?.name,
    claimedFaction: 'supervivientes',
    fortificationLevel: nearbyClaimable ? 1 : 0,
    population: 5,
    foodStock: 14,
    waterStock: 14,
    powerLevel: 50,
    wallIntegrity: 70,
    defense: 14,
    morale: 62,
    activeDilemma: SETTLEMENT_DILEMMAS[world.settlements.length % SETTLEMENT_DILEMMAS.length],
  };
  world.settlements.push(newSettlement);
  if (nearbyClaimable) {
    fortifyBuildingPerimeter(world, nearbyClaimable.id, 1, 'supervivientes');
  }
  world.endings.comunitario = clamp(world.endings.comunitario + 10, 0, 100);
  addChronicle(
    world,
    'regional',
    nearbyClaimable
      ? `${p.name} fortificó ${nearbyClaimable.name} como "${newSettlement.name}".`
      : `${p.name} fundó el refugio "${newSettlement.name}" en ${zone.name} (5 habitantes).`
  );

  return {
    ok: true,
    message: nearbyClaimable
      ? `Base "${newSettlement.name}" fortificada sobre ${nearbyClaimable.name}.`
      : `Refugio "${newSettlement.name}" fundado.`,
  };
}

export function resolveSettlementDilemma(
  world: WorldState,
  settlementId: string,
  optionId: string
): string {
  const s = world.settlements.find((st) => st.id === settlementId);
  if (!s || !s.activeDilemma) return 'No hay dilema activo.';
  const opt = s.activeDilemma.options.find((o) => o.id === optionId);
  if (!opt) return 'Opción inválida.';

  s.population = clamp(s.population + opt.populationDelta, 5, 100);
  s.foodStock = Math.max(0, s.foodStock + opt.foodDelta);
  s.waterStock = Math.max(0, s.waterStock + (opt.waterDelta ?? 0));
  s.defense = clamp(s.defense + opt.defenseDelta, 0, 100);
  s.morale = clamp(s.morale + opt.moraleDelta, 0, 100);

  if (opt.noiseSpike > 0) {
    emitSoundWave(world, s.x, s.y, opt.noiseSpike * 0.25, 'rgba(212, 163, 74, 0.7)');
  }
  if (opt.endingBoost) {
    world.endings[opt.endingBoost.id] = clamp(
      world.endings[opt.endingBoost.id] + opt.endingBoost.amount,
      0,
      100
    );
  }

  addChronicle(world, 'regional', `${s.name}: Se decidió "${opt.label}". (${opt.effectText})`);
  s.activeDilemma = undefined;
  return `Decisión aplicada en ${s.name}: ${opt.effectText}`;
}

export function reincarnateIntoWorld(
  world: WorldState,
  config: CharacterCreationConfig
): void {
  const rng = mulberry32(world.seed + world.day * 97 + world.legacies.length * 31);
  const startLoc =
    START_LOCATIONS.find((l) => l.id === config.startZone) ?? START_LOCATIONS[0];

  clearExteriorAreaWalkable(world, startLoc.spawnX, startLoc.spawnY, 2);
  world.player = createPlayer(config, startLoc.spawnX, startLoc.spawnY, rng);
  world.activeDialogueNpcId = null;
  world.activeContainerId = null;

  for (const n of world.npcs) {
    n.opinion = Math.round(n.opinion * 0.4);
  }

  addChronicle(
    world,
    'personal',
    `Un nuevo superviviente, ${world.player.name}, entra en ${startLoc.name}. Hereda un mundo transformado.`
  );
}
