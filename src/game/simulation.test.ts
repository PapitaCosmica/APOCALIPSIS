import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDING_BLUEPRINTS,
  CHUNK_SHIFT,
  ENEMY_ARCHETYPE_CATALOG,
  NPC_PROFILE_CATALOG,
  advanceWorldHour,
  applyDamageToEnemy,
  askNpcForRumor,
  chunkKeyNum,
  computePlayerScentRadius,
  computeTraitBalance,
  createProceduralNpc,
  createStepEvents,
  createWorld,
  damageNpc,
  damagePlayer,
  deserializeWorld,
  enterBuilding,
  enterOrExitVehicle,
  equipInventoryItem,
  executeRpgDialogueTopic,
  executeSpecialDialogueOption,
  exitBuilding,
  foundOrSupportSettlement,
  getNpcGreetingAndReaction,
  getPerimeterRadiation,
  getPlayerCombatStats,
  getPlayerLimbModifiers,
  getSpecialDialogueOptions,
  giveItemToNpc,
  isWalkableAt,
  lootContainer,
  reincarnateIntoWorld,
  repairOrRefuelVehicle,
  resolveSettlementDilemma,
  rollLazyEnemyLoot,
  serializeWorld,
  shareKnowledgeWithNpc,
  stepContainerSearch,
  stepWorld,
  storeInVehicleTrunk,
  takeAllFromContainer,
  takeFromVehicleTrunk,
  takeItemFromContainer,
  tickDynamicNpcEncounters,
  tickNpcAutonomousBases,
  treatPlayerLimb,
  unequipSlot,
  washPlayer,
  type CharacterCreationConfig,
} from './simulation';
import { ITEM_TEMPLATES, registerItemTemplate } from './data';
import { getExteriorTile } from './worldGen';

const defaultConfig: CharacterCreationConfig = {
  name: 'Lucía',
  profession: 'medico',
  traits: ['fuerte', 'observador', 'asmatico', 'cobarde'],
  startZone: 'pueblo',
};

test('4000x4000 compact county map streams 16x16 chunks, has zero outdoor crates, and places airport, gunstores, and shooting ranges', () => {
  const world = createWorld(defaultConfig, 20261210);
  assert.equal(world.mapWidth, 4000);
  assert.equal(world.mapHeight, 4000);
  assert.equal(isWalkableAt(world, world.player.x, world.player.y), true);

  // Zero scattered outdoor ground crates!
  assert.equal(world.containers.length, 0);

  // Sample town centers, highways, countryside, and outer desert for zero outdoor crates
  for (let y = 1710; y <= 2030; y += 5) {
    for (let x = 1710; x <= 2290; x += 20) {
      assert.notEqual(getExteriorTile(world, x, y).prop, 'crate');
    }
  }

  // Enterable multi-tile buildings (including police, gunstores, airport terminal/hangar, warehouses, gas stations)
  const interiorList = Object.values(world.interiors);
  assert.equal(interiorList.length, BUILDING_BLUEPRINTS.length);
  assert.ok(interiorList.length >= 19);
  for (const b of interiorList) {
    assert.ok(b.footprintW >= 6 && b.footprintH >= 5);
    assert.equal(
      b.tiles.some((t) => t.prop === 'crate'),
      false
    );
  }
  assert.ok(world.interiors.int_aeropuerto_terminal);
  assert.ok(world.interiors.int_aeropuerto_hangar);
  assert.ok(world.interiors.int_ciudad_armeria);
  assert.ok(world.interiors.int_armeria_frontera);
  assert.ok(world.interiors.int_ciudad_comisaria);
  assert.ok(world.interiors.int_pueblo_comisaria);

  // Airport runway & shooting range targets
  assert.equal(getExteriorTile(world, 2260, 1980).terrain, 'runway');
  assert.equal(getExteriorTile(world, 2036, 1994).prop, 'shooting_target');
  assert.equal(getExteriorTile(world, 2282, 1732).prop, 'shooting_target');

  // Deterministic bridges over Río Negro along the 3 vertical highways (1740, 2000, 2260)
  for (const hx of [1740, 2000, 2260]) {
    const bridgeY = Math.round(2150 + Math.sin(hx * 0.012) * 10);
    assert.equal(getExteriorTile(world, hx, bridgeY).terrain, 'bridge');
  }
});

test('entering multi-room building interiors switches active map and supports furniture looting', () => {
  const world = createWorld(defaultConfig, 42);
  const entered = enterBuilding(world, 'int_pueblo_vance');
  assert.equal(entered, true);
  assert.equal(world.player.currentInteriorId, 'int_pueblo_vance');
  assert.equal(isWalkableAt(world, world.player.x, world.player.y), true);

  const indoorContainer = world.interiors.int_pueblo_vance.containers[0];
  assert.equal(indoorContainer.propType, 'desk');
  const res = lootContainer(world, indoorContainer.id);
  assert.ok(res.clueTitle);
  assert.ok(world.player.knownClueIds.includes('clue_foto_familia'));

  const exited = exitBuilding(world);
  assert.equal(exited, true);
  assert.equal(world.player.currentInteriorId, null);
});

test('compact serializeWorld and deserializeWorld roundtrip reconstructs 4000x4000 world and mutations under 200KB', () => {
  const world = createWorld(defaultConfig, 20261210);
  enterBuilding(world, 'int_pueblo_vance');
  lootContainer(world, world.interiors.int_pueblo_vance.containers[0].id);
  exitBuilding(world);
  tickNpcAutonomousBases(world);

  const json = serializeWorld(world);
  assert.ok(json.length < 200_000, `Expected compact JSON, got ${json.length} bytes`);

  const restored = deserializeWorld(json);
  assert.ok(restored);
  assert.equal(restored!.mapWidth, 4000);
  assert.equal(restored!.mapHeight, 4000);
  assert.equal(restored!.interiors.int_pueblo_vance.containers[0].looted, true);
  assert.ok(restored!.player.knownClueIds.includes('clue_foto_familia'));
  assert.ok(Object.keys(restored!.tileMutations).length > 0);
});

test('survivor equipment modifies melee/ranged damage and armor mitigation', () => {
  const world = createWorld(
    {
      name: 'Tomás',
      profession: 'policia',
      traits: [],
      startZone: 'pueblo',
    },
    11
  );
  const baseStats = getPlayerCombatStats(world.player);
  assert.ok(baseStats.armorReduction > 0.3);

  unequipSlot(world, 'armor');
  const unarmoredStats = getPlayerCombatStats(world.player);
  assert.equal(unarmoredStats.armorReduction, 0);

  const msg = equipInventoryItem(world, 'chaleco_tactico');
  assert.ok(msg?.includes('Equipado'));
  assert.ok(getPlayerCombatStats(world.player).armorReduction > 0.3);
});

test('vehicles support driving, refueling, and interactive trunk take/store', () => {
  const world = createWorld(
    {
      name: 'Elena',
      profession: 'mecanico',
      traits: [],
      startZone: 'gasolinera',
    },
    33
  );
  const veh = world.vehicles.find((v) => v.id === 'veh_coche_ruta9')!;
  const trunkMsg = takeFromVehicleTrunk(world, veh.id, 'agua', 1);
  assert.ok(trunkMsg?.includes('maletero'));

  const storeMsg = storeInVehicleTrunk(world, veh.id, 'chatarra', 1);
  assert.ok(storeMsg?.includes('Guardaste'));

  const msgEnter = enterOrExitVehicle(world, veh.id);
  assert.ok(msgEnter?.includes('Conduciendo'));
  assert.equal(world.player.activeVehicleId, veh.id);

  const prevX = world.player.x;
  stepWorld(
    world,
    {
      moveX: 1,
      moveY: 0,
      sprint: false,
      crouch: false,
      attackJustPressed: false,
      toggleWeaponJustPressed: false,
    },
    0.05
  );
  assert.ok(world.player.x > prevX);

  const msgExit = enterOrExitVehicle(world);
  assert.ok(msgExit?.includes('Bajaste'));
  assert.equal(world.player.activeVehicleId, null);

  const prevFuel = veh.fuel;
  repairOrRefuelVehicle(world, veh.id);
  assert.ok(veh.fuel > prevFuel);
});

test('zombies target nearby NPCs, NPCs fight back, and NPC death records lost information', () => {
  const world = createWorld(defaultConfig, 77);
  for (let i = 0; i < 20; i++) {
    stepWorld(
      world,
      {
        moveX: 0,
        moveY: 0,
        sprint: false,
        crouch: false,
        attackJustPressed: false,
        toggleWeaponJustPressed: false,
      },
      0.05
    );
  }
  assert.equal(world.npcs.every((n) => n.alive), true);

  const npc = world.npcs.find((n) => n.id === 'npc_elena')!;
  world.player.x = npc.x - 5;
  world.player.y = npc.y;
  const zombie = world.enemies[0];
  zombie.x = npc.x + 1.0;
  zombie.y = npc.y;
  zombie.state = 'idle';

  const events = stepWorld(
    world,
    {
      moveX: 0,
      moveY: 0,
      sprint: false,
      crouch: false,
      attackJustPressed: false,
      toggleWeaponJustPressed: false,
    },
    0.05
  );
  assert.ok(
    zombie.targetKind === 'npc' ||
      npc.activity === 'defendiendo' ||
      events.spawnedProjectiles.some((pr) => pr.fromNpcId === npc.id)
  );

  damageNpc(world, npc, 999, 'Infectado Errante', events);
  assert.equal(npc.alive, false);
  assert.ok(world.lostInformation.length >= 1);
});

test('special skill dialogue options cover professions and traits cleanly', () => {
  const world = createWorld(
    {
      name: 'Tomás',
      profession: 'agricultor',
      traits: ['observador', 'fuerte', 'asmatico'],
      startZone: 'rural',
    },
    88
  );
  const mateo = world.npcs.find((n) => n.id === 'npc_mateo')!;
  const opts = getSpecialDialogueOptions(world, mateo);
  assert.ok(opts.some((o) => o.tag === '[Agricultor]'));
  assert.ok(opts.some((o) => o.tag === '[Observador]'));
  assert.ok(opts.some((o) => o.tag === '[Fuerte]'));

  const obsMsg = executeSpecialDialogueOption(world, mateo.id, 'spec_observe');
  assert.ok(obsMsg.includes('inmunidad'));
  assert.equal(mateo.immunityKnown, true);

  const provMsg = executeSpecialDialogueOption(world, mateo.id, 'spec_provisions');
  assert.ok(provMsg.includes('Reputación'));

  const rumor = askNpcForRumor(world, mateo.id);
  assert.ok(rumor);
  assert.equal(world.player.rumors.length, 1);
});

test('world stages, settlement deterioration, and legacy classification update dynamically', () => {
  const world = createWorld(defaultConfig, 55);
  assert.equal(world.stage, 'caos');

  for (let i = 0; i < 80; i++) {
    advanceWorldHour(world);
  }
  assert.notEqual(world.stage, 'caos');

  const events = stepWorld(
    world,
    {
      moveX: 0,
      moveY: 0,
      sprint: false,
      crouch: false,
      attackJustPressed: false,
      toggleWeaponJustPressed: false,
    },
    0.016
  );
  damagePlayer(world, 999, 'Horda en Valle Verde', events);
  assert.equal(world.player.alive, false);
  assert.ok(world.legacies[0].classification.length > 0);
  // Legacy grave placed cleanly as the only exterior container type
  assert.equal(world.containers.length, 1);

  reincarnateIntoWorld(world, {
    name: 'Elena II',
    profession: 'estudiante',
    traits: ['sigiloso'],
    startZone: 'rural',
  });
  assert.equal(world.player.alive, true);
  assert.equal(world.legacies.length, 1);
});

test('trait point balance and settlement dilemma still pass', () => {
  assert.equal(computeTraitBalance(['fuerte', 'asmatico']), 1);
  const world = createWorld(
    {
      name: 'Carlos',
      profession: 'mecanico',
      traits: [],
      startZone: 'gasolinera',
    },
    55
  );
  const res = foundOrSupportSettlement(world, 'Puesto Ruta 9');
  assert.equal(res.ok, true);

  const s = world.settlements[0];
  assert.ok(s.activeDilemma);
  const msg = resolveSettlementDilemma(world, s.id, s.activeDilemma!.options[0].id);
  assert.ok(msg.includes(s.name));

  const elena = world.npcs.find((n) => n.id === 'npc_elena')!;
  const kRes = shareKnowledgeWithNpc(world, elena.id);
  assert.ok(kRes.learnedFact);
  const gRes = giveItemToNpc(world, elena.id, 'agua');
  assert.ok(gRes.includes('Reputación'));
});

test('NPCs autonomously claim real buildings and construct physical perimeter fortifications', () => {
  const world = createWorld(defaultConfig, 909);
  const initialCount = world.settlements.length;
  const sauce = world.settlements.find((s) => s.id === 'set_sauce')!;
  assert.equal(sauce.claimedBuildingId, 'int_rural_granero');
  assert.ok((sauce.fortificationLevel ?? 0) >= 1);

  tickNpcAutonomousBases(world);
  assert.equal(world.settlements.length, initialCount + 1);
  const claimedBase = world.settlements[world.settlements.length - 1];
  assert.ok(claimedBase.claimedBuildingId);

  const bp = BUILDING_BLUEPRINTS.find((b) => b.id === claimedBase.claimedBuildingId)!;
  // Physical campfire placed right outside the claimed building entrance
  const campTile = getExteriorTile(world, bp.exteriorDoorX + 2, bp.exteriorDoorY + 2);
  assert.equal(campTile.prop, 'campfire');
  assert.ok(Object.keys(world.tileMutations).length > 0);
});

test('boundless outer desert has zero hard wall clamp and inflicts lethal escalating radiation', () => {
  const world = createWorld(
    {
      name: 'Nora',
      profession: 'militar',
      traits: ['resistente'],
      startZone: 'aeropuerto',
    },
    101
  );

  // Boundless access beyond nominal 0..4000 coordinates (off the arterial highway strip)
  assert.equal(getPerimeterRadiation(2000, 2000), 0);
  const beyondNegative = getExteriorTile(world, -20, 2025);
  const beyondPositive = getExteriorTile(world, 4050, 2025);
  assert.ok(beyondNegative.terrain === 'desert' || beyondNegative.terrain === 'radiation');
  assert.ok(beyondPositive.terrain === 'desert' || beyondPositive.terrain === 'radiation');
  assert.ok(getPerimeterRadiation(3900, 2025) >= 80);

  // Even a survivor with biological immunity dies to lethal outer-desert radiation
  world.player.isImmune = true;
  world.player.x = 3900;
  world.player.y = 2025;
  world.player.hp = 12;

  let diedInDesert = false;
  for (let i = 0; i < 60; i++) {
    stepWorld(
      world,
      {
        moveX: 0,
        moveY: 0,
        sprint: false,
        crouch: false,
        attackJustPressed: false,
        toggleWeaponJustPressed: false,
      },
      0.5
    );
    if (!world.player.alive) {
      diedInDesert = true;
      break;
    }
  }
  assert.equal(diedInDesert, true);
  assert.equal(world.legacies[0].causeOfDeath, 'Envenenamiento por radiación del desierto exterior');
});

test('Flyweight catalogs and WorldEntitiesStore composition maps stay synced through stepWorld, death, and load', () => {
  const world = createWorld(defaultConfig, 2026);
  assert.equal(Object.keys(NPC_PROFILE_CATALOG).length, 10);
  assert.equal(ENEMY_ARCHETYPE_CATALOG.aberracion.maxHp, 112);

  // Composition maps match every NPC and Enemy
  assert.equal(world.entities.npcById.size, world.npcs.length);
  assert.equal(world.entities.enemyById.size, world.enemies.length);
  assert.equal(
    world.entities.transforms.size,
    world.npcs.length + world.enemies.length
  );

  // Lazy loot only generates when requested (zero inventory on live zombies)
  const drops = rollLazyEnemyLoot('aberracion', () => 0.1);
  assert.ok(drops.length >= 1);

  // Kill a nearby enemy and step past koTimer -> unregistered cleanly from composition Maps
  const victim = world.enemies[0];
  victim.x = world.player.x + 2;
  victim.y = world.player.y;
  const victimId = victim.id;
  const ev = { sfx: [], particleBursts: [], spawnedProjectiles: [] };
  applyDamageToEnemy(world, victim, 999, 0, 0, ev);
  for (let i = 0; i < 12; i++) {
    stepWorld(
      world,
      {
        moveX: 0,
        moveY: 0,
        sprint: false,
        crouch: false,
        attackJustPressed: false,
        toggleWeaponJustPressed: false,
      },
      0.05
    );
  }
  assert.equal(world.entities.enemyById.has(victimId), false);
  assert.equal(world.entities.enemyBrains.has(victimId), false);
  assert.equal(world.entities.transforms.has(victimId), false);

  // Serialization roundtrip rebuilds WorldEntitiesStore cleanly
  const restored = deserializeWorld(serializeWorld(world))!;
  assert.equal(restored.entities.npcById.size, restored.npcs.length);
  assert.equal(restored.entities.enemyById.size, restored.enemies.length);
  assert.ok(restored.entities.npcSocial.get('npc_elena'));
});

test('3-band LOD throttles mid/far entities without generating far chunks and reuses StepEvents buffer', () => {
  assert.notEqual(chunkKeyNum(-1, -1), chunkKeyNum(0, 0));
  const world = createWorld(defaultConfig, 31415);
  const idleInput = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    crouch: false,
    attackJustPressed: false,
    toggleWeaponJustPressed: false,
  };

  // Clear chunk cache and place a far enemy in an unvisited sector (3600, 3600)
  world.chunkCache.clear();
  const farEnemy = world.enemies[0];
  farEnemy.x = 3600.5;
  farEnemy.y = 3600.5;
  farEnemy.facingX = 1;
  farEnemy.facingY = 0;
  farEnemy.state = 'idle';
  farEnemy.stateTimer = 10;

  const midEnemy = world.enemies[1];
  midEnemy.x = world.player.x + 40;
  midEnemy.y = world.player.y;
  midEnemy.state = 'idle';
  midEnemy.stateTimer = 0.05;

  const pooledEvents = createStepEvents();
  const firstRet = stepWorld(world, idleInput, 0.05, pooledEvents);
  assert.equal(firstRet, pooledEvents);

  // Mid enemy should stay paused until 0.6s and far enemy until 2.0s
  assert.equal(farEnemy.x, 3600.5);
  const farCx = Math.floor(3600.5) >> CHUNK_SHIFT;
  const farCy = Math.floor(3600.5) >> CHUNK_SHIFT;
  const farChunkKey = chunkKeyNum(farCx, farCy);
  assert.equal(world.chunkCache.has(farChunkKey), false);

  // Step to 0.65s -> mid enemy updates without waking far enemy
  for (let i = 0; i < 12; i++) {
    stepWorld(world, idleInput, 0.05, pooledEvents);
  }
  assert.equal(world.entities.enemyBrains.get(midEnemy.id)?.lodTier, 'mid');
  assert.equal(farEnemy.x, 3600.5);

  // Step past 2.0s -> far enemy drifts mathematically with ZERO chunk generation
  for (let i = 0; i < 30; i++) {
    stepWorld(world, idleInput, 0.05, pooledEvents);
  }
  assert.notEqual(farEnemy.x, 3600.5);
  assert.equal(world.entities.enemyBrains.get(farEnemy.id)?.lodTier, 'far');
  assert.equal(world.chunkCache.has(farChunkKey), false);
});

test('6-slot extensible equipment supports tools, accessories, multi-pellet shotgun, dynamic registration, and legacy save compatibility', () => {
  const world = createWorld(
    {
      name: 'Marco',
      profession: 'mecanico',
      traits: [],
      startZone: 'pueblo',
    },
    1234
  );

  // Mechanic starts with kit_herramientas in tool slot (+35% repairBonus, +2 melee damage)
  assert.equal(world.player.equipment.tool?.id, 'kit_herramientas');
  const baseStats = getPlayerCombatStats(world.player);
  assert.ok(baseStats.repairBonus >= 0.35);

  // Equip accessory (botas_tacticas) and shotgun (escopeta)
  world.player.inventory.push(
    { ...ITEM_TEMPLATES.botas_tacticas, quantity: 1 },
    { ...ITEM_TEMPLATES.escopeta, quantity: 1 },
    { ...ITEM_TEMPLATES.municion, quantity: 4 }
  );
  equipInventoryItem(world, 'botas_tacticas');
  equipInventoryItem(world, 'escopeta');

  const gearedStats = getPlayerCombatStats(world.player);
  assert.ok(gearedStats.speedBonus >= 0.12);
  assert.ok(gearedStats.staminaCostMult < 0.85);
  assert.equal(gearedStats.pellets, 3);
  assert.ok(gearedStats.bleedResist >= 0.25);

  // Shotgun fires 3 pellets in a single shot
  world.player.weaponMode = 'ranged';
  world.player.attackCooldown = 0;
  const ev = stepWorld(
    world,
    {
      moveX: 0,
      moveY: 0,
      sprint: false,
      crouch: false,
      attackJustPressed: true,
      toggleWeaponJustPressed: false,
    },
    0.016
  );
  assert.equal(ev.spawnedProjectiles.length, 3);

  // Dynamic item template registration for future weapons/accessories
  registerItemTemplate({
    id: 'palanca_acero_test',
    name: 'Palanca reforzada',
    category: 'herramienta',
    rarity: 'poco_comun',
    weight: 2.2,
    description: 'Herramienta de prueba para futuras expansiones.',
    value: 35,
    equipStats: { slot: 'tool', damageBonus: 9, repairBonus: 0.15 },
  });
  world.player.inventory.push({ ...ITEM_TEMPLATES.palanca_acero_test, quantity: 1 });
  equipInventoryItem(world, 'palanca_acero_test');
  assert.equal(world.player.equipment.tool?.id, 'palanca_acero_test');

  // Legacy 4-slot save JSON normalizes cleanly to 6 slots
  const legacyPayload = JSON.parse(serializeWorld(world));
  delete legacyPayload.player.equipment.tool;
  delete legacyPayload.player.equipment.accessory;
  const restored = deserializeWorld(JSON.stringify(legacyPayload))!;
  assert.equal(restored.player.equipment.tool, null);
  assert.equal(restored.player.equipment.accessory, null);
});

test('anatomical limbs suffer injuries, apply gameplay penalties, and respond to targeted medical treatment & washing', () => {
  const world = createWorld(defaultConfig, 777);
  const p = world.player;
  p.inventory.push(
    { ...ITEM_TEMPLATES.vendaje, quantity: 2 },
    { ...ITEM_TEMPLATES.antiviral, quantity: 1 },
    { ...ITEM_TEMPLATES.chatarra, quantity: 1 },
    { ...ITEM_TEMPLATES.agua, quantity: 2 }
  );

  // Fracture leg and bleed arm
  p.limbs.leftLeg.hp = 20;
  p.limbs.leftLeg.fractured = true;
  p.limbs.rightArm.hp = 35;
  p.limbs.rightArm.bleeding = true;
  p.limbs.rightArm.infected = true;
  p.bleeding = true;
  p.bloodiness = 70;
  p.dirtiness = 60;

  const mods = getPlayerLimbModifiers(p);
  assert.ok(mods.moveMult < 0.85);
  assert.ok(mods.meleeMult < 0.95);
  assert.ok(mods.cooldownMult > 1.04);

  // Treat arm bleeding & infection, splint leg, then wash
  const bandRes = treatPlayerLimb(world, 'rightArm', 'bandage');
  assert.equal(bandRes.ok, true);
  assert.equal(p.limbs.rightArm.bleeding, false);

  const disRes = treatPlayerLimb(world, 'rightArm', 'disinfect');
  assert.equal(disRes.ok, true);
  assert.equal(p.limbs.rightArm.infected, false);

  const splintRes = treatPlayerLimb(world, 'leftLeg', 'splint');
  assert.equal(splintRes.ok, true);
  assert.equal(p.limbs.leftLeg.fractured, false);

  const washRes = washPlayer(world);
  assert.equal(washRes.ok, true);
  assert.equal(p.bloodiness, 0);
  assert.equal(p.dirtiness, 0);
});

test('multi-sensory zombie tracking detects bloody/dirty player by scent and is masked by rain', () => {
  const world = createWorld(defaultConfig, 555);
  const p = world.player;
  world.hour = 12;
  world.weather = 'despejado';
  p.crouching = true;
  p.bloodiness = 0;
  p.dirtiness = 0;
  const cleanScent = computePlayerScentRadius(world);

  p.bloodiness = 85;
  p.dirtiness = 80;
  p.limbs.torso.bleeding = true;
  p.bleeding = true;
  const bloodyScent = computePlayerScentRadius(world);
  assert.ok(bloodyScent > cleanScent + 6);

  world.weather = 'lluvia';
  const rainScent = computePlayerScentRadius(world);
  assert.ok(rainScent < bloodyScent);

  // Place zombie outside stealth sight range (~6 tiles) but inside scent radius (~12+ tiles)
  world.weather = 'despejado';
  const z = world.enemies[0];
  z.x = p.x + 8.5;
  z.y = p.y;
  z.state = 'idle';
  z.alertness = 0;

  stepWorld(
    world,
    {
      moveX: 0,
      moveY: 0,
      sprint: false,
      crouch: true,
      attackJustPressed: false,
      toggleWeaponJustPressed: false,
    },
    0.1
  );
  assert.ok((z.state as string) === 'investigate' || (z.state as string) === 'chase');
  assert.ok(z.alertness > 0);
});

test('procedural random NPC encounters spawn cleanly and support RPG dialogue topics & blood reaction', () => {
  const world = createWorld(defaultConfig, 404);
  const procedural = world.npcs.filter((n) => n.isProcedural);
  assert.ok(procedural.length >= 4);

  const before = world.npcs.length;
  tickDynamicNpcEncounters(world);
  assert.equal(world.npcs.length, before + 1);

  const customProc = createProceduralNpc('npc_test_proc', {
    x: world.player.x + 1,
    y: world.player.y,
    zoneId: 'pueblo',
    rng: () => 0.42,
  });
  world.npcs.push(customProc);

  world.player.bloodiness = 70;
  const greeting = getNpcGreetingAndReaction(world, customProc);
  assert.ok(greeting.toLowerCase().includes('sangre'));

  const whoRes = executeRpgDialogueTopic(world, customProc.id, 'who');
  assert.ok(whoRes.npcReply.includes(customProc.name));

  world.player.traits.push('carismatico');
  const persRes = executeRpgDialogueTopic(world, customProc.id, 'persuade');
  assert.ok(persRes.outcomeNote?.includes('exitosa'));
});

test('progressive container searching reveals items sequentially and unlocks clues on completion', () => {
  const world = createWorld(defaultConfig, 2027);
  enterBuilding(world, 'int_pueblo_vance');
  const container = world.interiors.int_pueblo_vance.containers[0];
  assert.ok(container.items.length >= 1);

  const partial = stepContainerSearch(world, container.id, 0.35);
  assert.equal(partial.completed, false);
  assert.ok((container.searchProgress ?? 0) > 0 && (container.searchProgress ?? 0) < 1);

  let done = false;
  for (let i = 0; i < 15 && !done; i++) {
    const step = stepContainerSearch(world, container.id, 0.3);
    done = step.completed;
  }
  assert.equal(done, true);
  assert.equal(container.searched, true);
  assert.ok(world.player.knownClueIds.includes('clue_foto_familia'));

  const firstItemId = container.items[0].id;
  const single = takeItemFromContainer(world, container.id, firstItemId);
  assert.ok(single.taken);

  const rest = takeAllFromContainer(world, container.id);
  assert.ok(Array.isArray(rest.items));
  assert.equal(container.items.length, 0);
  assert.equal(container.looted, true);
});

