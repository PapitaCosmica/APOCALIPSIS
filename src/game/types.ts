export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type ProfessionId =
  | 'estudiante'
  | 'mecanico'
  | 'medico'
  | 'policia'
  | 'agricultor'
  | 'cocinero'
  | 'militar'
  | 'cientifico'
  | 'electricista';

export type TraitId =
  | 'fuerte'
  | 'observador'
  | 'resistente'
  | 'sigiloso'
  | 'carismatico'
  | 'asmatico'
  | 'cobarde'
  | 'adicto'
  | 'miope';

export type ZoneId =
  | 'ciudad'
  | 'pueblo'
  | 'hospital'
  | 'gasolinera'
  | 'aeropuerto'
  | 'rural'
  | 'militar'
  | 'laboratorio_a'
  | 'laboratorio_b'
  | 'presa'
  | 'nido'
  | 'bosque';

export type FactionId =
  | 'cientificos'
  | 'militares'
  | 'comerciantes'
  | 'saqueadores'
  | 'religiosos'
  | 'supervivientes';

export type NpcTier = 'comun' | 'importante' | 'legendario';

export type MoralAlignment = 'altruista' | 'pragmatico' | 'egoista' | 'cruel';

export type NpcActivity =
  | 'patrullando'
  | 'investigando'
  | 'viajando'
  | 'comerciando'
  | 'recolectando'
  | 'oculto'
  | 'herido'
  | 'defendiendo'
  | 'muerto';

export type EnemyArchetype = 'errante' | 'mutante' | 'aberracion' | 'acechador';

export type ClueType =
  | 'diario'
  | 'mapa'
  | 'nota'
  | 'fotografia'
  | 'grabacion'
  | 'rumor'
  | 'testimonio'
  | 'llave';

export type EndingId =
  | 'cientifico'
  | 'militar'
  | 'comercial'
  | 'comunitario'
  | 'evolutivo'
  | 'colapso';

export type WorldStage =
  | 'caos'
  | 'adaptacion'
  | 'reorganizacion'
  | 'evolucion'
  | 'legado';

export type WeatherType = 'despejado' | 'lluvia' | 'niebla_toxica' | 'tormenta';

export type TileTerrain =
  | 'grass'
  | 'asphalt'
  | 'road'
  | 'runway'
  | 'sidewalk'
  | 'dirt'
  | 'desert'
  | 'concrete'
  | 'water'
  | 'bridge'
  | 'lab_floor'
  | 'rubble'
  | 'radiation'
  | 'crop'
  | 'wood_floor'
  | 'tile_floor';

export type BuildingStyle =
  | 'suburban'
  | 'brick'
  | 'hospital'
  | 'military'
  | 'barn'
  | 'lab'
  | 'gas'
  | 'police'
  | 'gunstore'
  | 'airport'
  | 'warehouse';

export type PropType =
  | 'none'
  | 'bldg_suburban'
  | 'bldg_brick'
  | 'bldg_hospital'
  | 'bldg_military'
  | 'bldg_barn'
  | 'bldg_lab'
  | 'bldg_gas'
  | 'bldg_police'
  | 'bldg_gunstore'
  | 'bldg_airport'
  | 'bldg_warehouse'
  | 'bldg_roof'
  | 'house'
  | 'hospital_wall'
  | 'bunker'
  | 'lab_dome'
  | 'gas_pump'
  | 'shooting_target'
  | 'gun_rack'
  | 'tree'
  | 'pine'
  | 'cactus'
  | 'car_wreck'
  | 'crate'
  | 'campfire'
  | 'barricade'
  | 'fence'
  | 'antenna'
  | 'corpse'
  | 'nest_pod'
  | 'legacy_grave'
  | 'door'
  | 'wall'
  | 'bed'
  | 'table'
  | 'sofa'
  | 'fridge'
  | 'counter'
  | 'bookshelf'
  | 'desk'
  | 'med_cabinet'
  | 'locker'
  | 'generator';

export interface TileData {
  x: number;
  y: number;
  terrain: TileTerrain;
  zoneId: ZoneId;
  prop: PropType;
  walkable: boolean;
  radiation: number; // 0..100
  corpseDensity: number; // 0..100
  looted: boolean;
  containerId?: string;
  doorBuildingId?: string;
  buildingStyle?: BuildingStyle;
}

export interface TileMutation {
  terrain?: TileTerrain;
  prop?: PropType;
  walkable?: boolean;
  looted?: boolean;
  containerId?: string;
}

export type ItemCategory =
  | 'consumible'
  | 'medico'
  | 'arma_melee'
  | 'arma_fuego'
  | 'proteccion'
  | 'equipo'
  | 'herramienta'
  | 'accesorio'
  | 'municion'
  | 'material'
  | 'clave';

export type EquipmentSlot =
  | 'melee'
  | 'ranged'
  | 'armor'
  | 'utility'
  | 'tool'
  | 'accessory';

export type AmmoKind = '9mm' | 'escopeta' | 'rifle' | 'flecha' | 'generico';

export type ItemRarity = 'comun' | 'poco_comun' | 'raro' | 'militar';

export interface EquipmentStats {
  slot: EquipmentSlot;
  damageBonus?: number;
  rangeBonus?: number;
  attackCooldown?: number;
  projectileSpeed?: number;
  pellets?: number;
  spread?: number;
  ammoType?: AmmoKind;
  armor?: number;
  radResist?: number;
  bleedResist?: number;
  visionBonus?: number;
  noiseDelta?: number;
  speedBonus?: number;
  staminaCostMult?: number;
  repairBonus?: number;
  lootBonus?: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: ItemCategory;
  quantity: number;
  description: string;
  value: number;
  rarity?: ItemRarity;
  weight?: number;
  tags?: string[];
  durability?: number;
  maxDurability?: number;
  equipStats?: EquipmentStats;
}

export interface PlayerEquipment {
  melee: InventoryItem | null;
  ranged: InventoryItem | null;
  armor: InventoryItem | null;
  utility: InventoryItem | null;
  tool: InventoryItem | null;
  accessory: InventoryItem | null;
}

export interface Clue {
  id: string;
  title: string;
  type: ClueType;
  zoneId: ZoneId;
  storyThreadId: string;
  summary: string;
  discoveredDay: number;
  discoveredBy: string;
  unlocksEnding?: EndingId;
  endingBoost?: number;
  connectsToClueId?: string;
}

export interface KnowledgeFact {
  id: string;
  title: string;
  detail: string;
  zoneId?: ZoneId;
  category: 'ruta' | 'laboratorio' | 'inmune' | 'faccion' | 'legado';
  value: number;
  sharedBy?: string;
}

export type RumorTruth = 'verdadero' | 'parcial' | 'falso';

export interface RumorEntry {
  id: string;
  text: string;
  sourceName: string;
  zoneId: ZoneId;
  truth: RumorTruth;
  verified: boolean;
  verificationOutcome: string;
  dayHeard: number;
}

export interface LostInformationEntry {
  id: string;
  title: string;
  reason: string;
  dayLost: number;
}

export interface ProfessionDef {
  id: ProfessionId;
  name: string;
  description: string;
  bonusHp: number;
  bonusStamina: number;
  meleeBonus: number;
  rangedBonus: number;
  stealthBonus: number;
  scienceSkill: number;
  startingItems: InventoryItem[];
  startingEquipment?: Partial<Record<EquipmentSlot, string>>;
  startingKnowledge?: KnowledgeFact;
}

export interface TraitDef {
  id: TraitId;
  name: string;
  kind: 'positivo' | 'negativo';
  cost: number;
  description: string;
}

export interface StartLocationDef {
  id: ZoneId;
  name: string;
  subtitle: string;
  dangerLabel: string;
  spawnX: number;
  spawnY: number;
}

export type BodyLimbId =
  | 'head'
  | 'torso'
  | 'leftArm'
  | 'rightArm'
  | 'leftLeg'
  | 'rightLeg';

export interface LimbState {
  id: BodyLimbId;
  label: string;
  hp: number; // 0..100
  maxHp: number;
  bleeding: boolean;
  fractured: boolean;
  infected: boolean;
  bandaged: boolean;
}

export type PlayerBodyLimbs = Record<BodyLimbId, LimbState>;

export interface PlayerCharacter {
  id: string;
  name: string;
  profession: ProfessionId;
  traits: TraitId[];
  isImmune: boolean;
  immunityDiscovered: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  limbs: PlayerBodyLimbs;
  dirtiness: number; // 0..100
  bloodiness: number; // 0..100
  scentRadius: number;
  hunger: number; // 0..100
  thirst: number; // 0..100
  stamina: number; // 0..100
  infection: number; // 0..100
  bleeding: boolean;
  morale: number; // 0..100
  crouching: boolean;
  weaponMode: 'melee' | 'ranged';
  attackCooldown: number;
  attackAnimTimer: number;
  attackAnimDuration: number;
  attackAnimKind: 'none' | 'melee' | 'ranged';
  hitFlash: number;
  walkPhase: number;
  noiseLevel: number;
  equipment: PlayerEquipment;
  inventory: InventoryItem[];
  knownClueIds: string[];
  knownFactIds: string[];
  rumors: RumorEntry[];
  activeVehicleId: string | null;
  currentInteriorId: string | null;
  exteriorReturnX: number;
  exteriorReturnY: number;
  daysSurvived: number;
  kills: number;
  npcHelpedCount: number;
  npcHarmedCount: number;
  alive: boolean;
  causeOfDeath?: string;
}

export interface NpcNeeds {
  hunger: number;
  thirst: number;
  fatigue: number;
  security: number;
  mental: number;
}

export interface NpcEntity {
  id: string;
  name: string;
  faction: FactionId;
  tier: NpcTier;
  role: string;
  alignment: MoralAlignment;
  isImmune: boolean;
  immunityKnown: boolean;
  personality: string;
  fear: string;
  goal: string;
  zoneId: ZoneId;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  hp: number;
  maxHp: number;
  needs: NpcNeeds;
  combatDamage: number;
  hasFirearm: boolean;
  ammo: number;
  attackCooldown: number;
  opinion: number; // -100..100 individual opinion
  trustMemory: string;
  activity: NpcActivity;
  knownFacts: KnowledgeFact[];
  offerItemId?: string;
  wantsItemId?: string;
  hitFlash: number;
  walkPhase: number;
  facingX: number;
  facingY: number;
  attackAnimTimer: number;
  attackAnimKind: 'none' | 'melee' | 'ranged';
  aiTimer: number;
  hostileToPlayer: boolean;
  isProcedural?: boolean;
  alive: boolean;
  dialogueLine: string;
}

export interface EnemyLootEntry {
  itemId: string;
  chance: number;
  minQty: number;
  maxQty: number;
}

export interface EnemyArchetypeDef {
  archetype: EnemyArchetype;
  name: string;
  maxHp: number;
  speed: number;
  damage: number;
  detectRadius: number;
  ranged: boolean;
  lootPool: EnemyLootEntry[];
}

export interface NpcProfileDef {
  id: string;
  name: string;
  faction: FactionId;
  tier: NpcTier;
  role: string;
  alignment: MoralAlignment;
  isImmune: boolean;
  personality: string;
  fear: string;
  goal: string;
  maxHp: number;
  combatDamage: number;
  hasFirearm: boolean;
  startingAmmo: number;
  defaultDialogueLine: string;
  offerItemId?: string;
  wantsItemId?: string;
  startingFactIds: string[];
}

export type EntityLodTier = 'near' | 'mid' | 'far';

export interface EntityTransformComponent {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  zoneId: ZoneId;
  walkPhase: number;
}

export interface EntityHealthComponent {
  hp: number;
  maxHp: number;
  hitFlash: number;
  alive: boolean;
}

export interface EnemyBrainComponent {
  archetype: EnemyArchetype;
  state: 'idle' | 'investigate' | 'chase' | 'windup' | 'attack' | 'recover' | 'dying';
  stateTimer: number;
  alertness: number;
  targetX: number;
  targetY: number;
  targetKind: 'none' | 'player' | 'npc';
  targetEntityId?: string;
  koTimer: number;
  lodTier: EntityLodTier;
  aiTimer: number;
}

export interface NpcBrainComponent {
  profileId: string;
  homeX: number;
  homeY: number;
  activity: NpcActivity;
  aiTimer: number;
  attackCooldown: number;
  ammo: number;
  hostileToPlayer: boolean;
  lodTier: EntityLodTier;
}

export interface NpcSocialComponent {
  opinion: number;
  immunityKnown: boolean;
  trustMemory: string;
  knownFactIds: string[];
  dialogueLine: string;
}

export interface WorldEntitiesStore {
  transforms: Map<string, EntityTransformComponent>;
  health: Map<string, EntityHealthComponent>;
  enemyBrains: Map<string, EnemyBrainComponent>;
  npcBrains: Map<string, NpcBrainComponent>;
  npcNeeds: Map<string, NpcNeeds>;
  npcSocial: Map<string, NpcSocialComponent>;
  npcById: Map<string, NpcEntity>;
  enemyById: Map<string, EnemyEntity>;
  enemyChunks: Map<number, EnemyEntity[]>;
  npcChunks: Map<number, NpcEntity[]>;
  activeEnemyChunkKeys: number[];
  activeNpcChunkKeys: number[];
  pendingEnemyRemovals: string[];
  midLodTimer: number;
  farLodTimer: number;
}

export interface EnemyEntity {
  id: string;
  archetype: EnemyArchetype;
  name: string;
  zoneId: ZoneId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  alertness: number;
  targetX: number;
  targetY: number;
  targetKind: 'none' | 'player' | 'npc';
  targetEntityId?: string;
  state: 'idle' | 'investigate' | 'chase' | 'windup' | 'attack' | 'recover' | 'dying';
  stateTimer: number;
  hitFlash: number;
  walkPhase: number;
  koTimer: number;
  facingX: number;
  facingY: number;
}

export type VehicleKind = 'bicicleta' | 'moto' | 'coche' | 'camion';

export interface VehicleEntity {
  id: string;
  kind: VehicleKind;
  name: string;
  zoneId: ZoneId;
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  maxSpeed: number;
  fuel: number; // 0..100 (bicicleta does not consume fuel)
  condition: number; // 0..100
  noiseRadius: number;
  trunkItems: InventoryItem[];
}

export interface BuildingInterior {
  id: string;
  name: string;
  zoneId: ZoneId;
  style: BuildingStyle;
  footprintX: number;
  footprintY: number;
  footprintW: number;
  footprintH: number;
  exteriorDoorX: number;
  exteriorDoorY: number;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  exitX: number;
  exitY: number;
  tiles: TileData[];
  containers: WorldContainer[];
  hasGenerator: boolean;
  generatorFixed: boolean;
  secretNote?: string;
}

export interface WorldContainer {
  id: string;
  x: number;
  y: number;
  zoneId: ZoneId;
  interiorId?: string;
  propType?: PropType;
  label: string;
  looted: boolean;
  searchProgress?: number; // 0..1
  searched?: boolean;
  revealedCount?: number;
  items: InventoryItem[];
  clueId?: string;
}

export interface SettlementDilemma {
  id: string;
  speakerName: string;
  speakerRole: string;
  prompt: string;
  options: {
    id: string;
    label: string;
    effectText: string;
    populationDelta: number;
    foodDelta: number;
    waterDelta?: number;
    defenseDelta: number;
    moraleDelta: number;
    noiseSpike: number;
    endingBoost?: { id: EndingId; amount: number };
  }[];
}

export interface Settlement {
  id: string;
  name: string;
  zoneId: ZoneId;
  x: number;
  y: number;
  foundedBy: string;
  claimedBuildingId?: string;
  claimedBuildingName?: string;
  claimedFaction?: FactionId;
  fortificationLevel?: number; // 0..4 real barricades/fences/campfires built on map
  population: number; // 5..100
  foodStock: number;
  waterStock: number;
  powerLevel: number; // 0..100 generator
  wallIntegrity: number; // 0..100 deteriorates over time
  defense: number;
  morale: number;
  activeDilemma?: SettlementDilemma;
}

export interface NestEntity {
  id: string;
  zoneId: ZoneId;
  name: string;
  x: number;
  y: number;
  level: number; // 1..3
  growth: number; // 0..100
  active: boolean;
}

export type LegacyClassification =
  | 'Desconocido'
  | 'Superviviente recordado'
  | 'Leyenda local'
  | 'Villano histórico';

export interface LegacyRecord {
  id: string;
  characterName: string;
  profession: ProfessionId;
  classification: LegacyClassification;
  daysSurvived: number;
  discoveriesCount: number;
  relationshipsCount: number;
  settlementsFounded: number;
  worldImpactSummary: string;
  causeOfDeath: string;
  deathDay: number;
  deathX: number;
  deathY: number;
  zoneId: ZoneId;
  diaryNote: string;
  droppedItems: InventoryItem[];
}

export interface ZoneState {
  id: ZoneId;
  name: string;
  centerX: number;
  centerY: number;
  radius: number;
  infectionLevel: number; // 0..100
  radiationLevel: number; // 0..100
  corpseDensity: number; // 0..100
  humanActivity: number; // 0..100
  controlledBy?: FactionId;
  description: string;
}

export interface WorldChronicleEntry {
  id: string;
  day: number;
  hour: number;
  tier: 'personal' | 'regional' | 'global';
  text: string;
}

export interface SoundRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface Projectile {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  fromNpcId?: string;
  damage: number;
  life: number;
  color: string;
}

export interface WorldState {
  seed: number;
  mapWidth: number;
  mapHeight: number;
  day: number;
  hour: number;
  totalHoursElapsed: number;
  stage: WorldStage;
  weather: WeatherType;
  weatherTimer: number;
  globalDifficulty: number;
  tileMutations: Record<string, TileMutation>;
  chunkCache: Map<number, TileData[]>;
  interiors: Record<string, BuildingInterior>;
  zones: Record<ZoneId, ZoneState>;
  player: PlayerCharacter;
  entities: WorldEntitiesStore;
  npcs: NpcEntity[];
  enemies: EnemyEntity[];
  vehicles: VehicleEntity[];
  nests: NestEntity[];
  containers: WorldContainer[];
  cluesCatalog: Record<string, Clue>;
  factsCatalog: Record<string, KnowledgeFact>;
  lostInformation: LostInformationEntry[];
  settlements: Settlement[];
  legacies: LegacyRecord[];
  chronicle: WorldChronicleEntry[];
  endings: Record<EndingId, number>;
  reachedEndings: EndingId[];
  simTickAccumulator: number;
  hourAccumulator: number;
  hitstopTimer: number;
  cameraTrauma: number;
  soundRings: SoundRing[];
  floatingTexts: FloatingText[];
  activeDialogueNpcId: string | null;
  activeContainerId: string | null;
}
