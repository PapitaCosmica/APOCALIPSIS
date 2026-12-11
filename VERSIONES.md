# APOCALIPSIS — Registro de Versiones, Arquitectura y Propuestas de Diseño

Documento vivo para no perder el hilo de los cambios aplicados, errores corregidos, plan de optimización y mecánicas para profundizar la densidad del mundo.

---

## Historial de Versiones

### v0.1 — Núcleo Sandbox y Supervivencia Base
**Estado:** Completada  
**Qué se construyó:**
- Perspectiva isométrica en Canvas2D con cámara fluida y sprites pixel art generados proceduralmente.
- Creación de superviviente al estilo *Project Zomboid*: 9 profesiones, rasgos positivos y negativos con balance de puntos y zonas de inicio.
- Bucle principal de supervivencia: salud, hambre, sed, energía, sangrado, infección, sigilo (`[C]`), ruido acústico (`soundRings`) y combate cuerpo a cuerpo / a distancia (`[Q]`).
- Sistema de conocimiento e historia emergente: pistas (`diario`, `mapa`, `nota`, `fotografía`, `grabación`, `testimonio`, `llave`) agrupadas en hilos narrativos.
- Consecuencias permanentes: muerte real del personaje, creación de tumba con su inventario, clasificación de legado y reencarnación con un nuevo superviviente en el **mismo mundo persistente**.

---

### v0.2 — Interiores Reales, Equipamiento, Vehículos y Defensa NPC
**Estado:** Completada  
**Qué se añadió y cambió:**
- **Edificios con interiores separados:** Al pulsar `[E]` en una puerta, el jugador entra a un mapa interior dedicado con múltiples habitaciones, muebles saqueables (escritorios, neveras, botiquines, estanterías, taquillas) y generadores reparables.
- **Eliminación de cofres regados en el campo:** Se retiraron los `crate` sueltos del suelo exterior; el botín vive dentro de edificios reales y maleteros de vehículos.
- **Equipamiento del superviviente:** Ranuras `melee`, `ranged`, `armor` y `utility` que modifican daño, alcance, mitigación física, resistencia a radiación y aspecto del sprite.
- **Zombis vs. NPCs:** Los infectados detectan y atacan tanto al jugador como a los NPCs; los NPCs patrullan, se defienden con armas de fuego o cuerpo a cuerpo, huyen o contraatacan, y si mueren registran **Información Perdida**.
- **Vehículos con maletero interactivo:** Bicicleta, moto, coche y camión con combustible, estado mecánico, consumo al conducir y almacenamiento bidireccional en maletero.
- **Simulación macro por etapas (GDD v0.2):** Progresión de etapas (`Caos → Adaptación → Reorganización → Evolución → Legado`), rumores verdaderos/parciales/falsos verificables al visitar zonas y dilemas de asentamientos.

---

### v0.3 — Mega-Mapa 10,000 × 10,000 por Chunks, Infraestructura y Páramo Exterior
**Estado:** Completada (Versión Actual)  
**Qué se añadió y cambió:**
- **Streaming determinista por chunks (`32 × 32`, caché LRU de 72 chunks):** El mapa pasó de `256 × 256` en memoria fija a `10,000 × 10,000` (centrado en `5000, 5000`) usando generación determinista por semilla + tabla dispersa `tileMutations` para cambios permanentes.
- **Geografía regional por pueblos y paradores intermedios:**
  - Red de autopistas `3 × 3` (`x/y = 4400, 5000, 5600`) con bonificación `1.55×` de velocidad para vehículos sobre asfalto/pista.
  - Río Negro (`y ≈ 5350`) cruzado por 3 puentes en las autopistas verticales.
  - Zonas principales y entre pueblos: **Ciudad · Distrito Central**, **Hospital San Mateo**, **Base Bastión Norte**, **Pueblo Valle Verde**, **Estación Ruta 9**, **Aeropuerto Ala Rota**, **Granja El Sauce**, **Presa del Valle**, **Laboratorio A y B**, **Nido del Pantano**, además de paradores intermedios (gasolinera Km 3, almacén del río, armería de carretera y cabaña forestal).
- **Arquitectura nueva y edificios especializados:**
  - **Aeropuerto Ala Rota:** Pista de aterrizaje (`runway`), torre/terminal de control y hangar de carga.
  - **Campos de Tiro:** Civil (*El Polígono*) y militar, con carriles de hormigón, barricadas y sprites de dianas (`shooting_target`).
  - **Armerías, Comisarías, Gasolineras y Almacenes:** Nuevas paletas arquitectónicas, escopeta (`escopeta`) y estantes de armas (`gun_rack`).
- **Bases autónomas de NPCs sobre edificios reales:** Cada varias horas, las facciones reclaman edificios vacíos (`gasolinera`, `almacén`, `comisaría`, `granja`, `hangar`, `armería`, `capilla`) y construyen físicamente en el mapa hogueras, barricadas, cercas perimetrales, cultivos y antenas de radio (Niveles 1 a 4).
- **Mundo sin bordes con desierto radiactivo letal:** Sin muros invisibles. Al alejarse del valle central (`radio > 2400 → 3700 → 4650`), la vegetación cede paso a arena (`desert`), cactus y charcos radiactivos, con advertencia Geiger y daño directo letal incluso para supervivientes inmunes.

**Arreglos realizados en esta versión:**
- Sustitución de la matriz plana `tiles[]` por `getExteriorTile()` y persistencia compacta `SerializedWorldV4` (`< 200 KB`).
- Corrección de etiquetas concéntricas en el mapa `10,000 × 10,000` del Cuaderno (`Valle Central · Zona Verde`, `Zona Árida · Radiación Creciente`, `Desierto Exterior · Radiación Letal`).
- Actualización de todas las pruebas unitarias para validar los chunks, el aeropuerto, los campos de tiro, la fortificación NPC y la radiación exterior letal.

---

### v0.4 — Migración a Composición (ECS / DOD), LOD por Distancia, Cero-GC y Fluidez 30 FPS
**Estado actual:** **Pasos 1, 2, 3 y 4 completados** · Próxima mejora opcional: **Paso 5 (`TypedArrays` + Web Worker si se superan miles de entidades simultáneas)**

**Dónde nos quedamos exactamente (Memoria de Proyecto):**
- **Paso 1 (`src/game/data.ts`) — COMPLETADO:**
  - Creados los catálogos estáticos **Flyweight (`const`)**: `ENEMY_ARCHETYPE_CATALOG`, `NPC_PROFILE_CATALOG` y `createItemStack()`.
  - Añadido `rollLazyEnemyLoot()` para generar botín de forma **lazy** solo al morir un infectado, sin guardar inventarios en cada entidad viva.
- **Paso 2 (`src/game/types.ts` + enlace en `src/game/simulation.ts`) — COMPLETADO:**
  - Creados los componentes planos por composición (cero herencia): `EntityTransformComponent`, `EntityHealthComponent`, `EnemyBrainComponent`, `NpcBrainComponent`, `NpcSocialComponent`, `EntityLodTier` (`'near' | 'mid' | 'far'`) y `WorldEntitiesStore`.
  - Sincronización bidireccional desde los catálogos Flyweight en `createWorld`, `advanceWorldHour` y `deserializeWorld`.
- **Paso 3 (`src/game/worldGen.ts` + `src/game/simulation.ts`) — COMPLETADO:**
  - **Caché de chunks sin basura ni LRU *thrashing*:** Claves numéricas enteras `chunkKeyNum(cx, cy)` en `chunkCache` y `CHUNK_BUILDING_INDEX`, más una caché rápida de último chunk visitado para leer cientos de tiles por frame sin crear strings ni mutar el `Map`.
  - **Partición espacial (`32×32`) reutilizable sin `[]` nuevos:** `enemyChunks` y `npcChunks` reutilizan sus arreglos (`length = 0` solo en claves activas); combate cuerpo a cuerpo, defensa NPC, proyectiles y detección consultan únicamente los `3×3` chunks vecinos.
  - **LOD real en 3 bandas:** `'near'` (`≤ 24` tiles) a tiempo real cada frame; `'mid'` (`24–75` tiles) cada `0.6s`; `'far'` (`> 75` tiles) cada `2.0s` con avance matemático puro sin generar chunks fuera de cámara.
  - **Cero-GC en `stepWorld()`:** Reutilización de `StepEvents`, eliminación O(1) por *swap-and-pop* en `soundRings`, `floatingTexts` y enemigos abatidos.
- **Paso 4 (`src/game/renderer.ts` + `src/App.tsx`) — COMPLETADO:**
  - **Render sin *closures*:** Sustitución de `drawItems[]` por un pool plano pre-alojado `RENDER_POOL` (`RenderEntry[]`) ordenado in-place con *quicksort* sin asignar objetos ni funciones por frame.
  - **Caché de medidas de texto y gradientes:** `getCachedTextWidth()` y gradientes radiales reutilizados por tamaño de pantalla con `globalAlpha`, más proyección isométrica *inline* y *culling* espacial de NPCs/enemigos por chunks visibles.
  - **Ritmo estable a 30 FPS y autoguardado sin tirones (`src/App.tsx`):** Bucle fijado a `30 FPS` estables (`1000 / 30 ms`), límite limpio de DPR (`≤ 1.25`) para Canvas2D pixel art, cálculo cacheado de `nearestInteractable` cada `200 ms` fuera del render, y autoguardado cada `14s` diferido con `requestIdleCallback` solo cuando el jugador no está caminando.

**Siguiente punto si se quiere seguir optimizando en el futuro (`Paso 5`):**
1. Mover la simulación de `stepWorld()` a un **Web Worker** con buffers `Float32Array` compartidos si se escala por encima de ~2,000 entidades activas simultáneas.

---

### v0.5 — Condado Compacto 4,000 × 4,000, Chunks Horneados 16×16 y Catálogo Extensible (6 Ranuras)
**Estado:** Completada

**Qué se optimizó y preparó:**
- **Eliminación de tirones al recorrer el mapa (`src/game/renderer.ts` + `src/game/worldGen.ts`):**
  - Chunks reducidos de `32×32` a **`16×16`** (`CHUNK_SHIFT = 4`, caché de `144` chunks) y eliminación de cálculos `Math.hypot` en el bucle por tile mediante `radiusSq` precalculado.
  - **Suelo horneado por chunk (`BakedChunk` en `WeakMap`):** Cada chunk `16×16` se dibuja una sola vez en un lienzo offscreen `1024×520` y en cada frame se copia con una sola llamada `ctx.drawImage()`, re-horneándose únicamente cuando cambia `getChunkRevision(chunk)` tras una mutación real.
  - Render fijado a **`dpr = 1`** para pixel art nítido sin sobrecosto de rasterización y `GameHUD` envuelto en `React.memo`.
- **Mapa compacto `4,000 × 4,000` (`src/game/data.ts`, `worldGen.ts`, `simulation.ts`, `NotebookModal.tsx`):**
  - Todos los pueblos, autopistas `3×3` (`1740, 2000, 2260`), Río Negro con sus 3 puentes (`y ≈ 2150`), aeropuerto, campos de tiro, comisarías, armerías, paradores y laboratorios reubicados a distancias más ágiles entre zonas (~260 tiles entre ciudades), manteniendo el páramo desértico exterior sin muros invisibles y radiación letal al alejarse (`920 → 1420 → 1820`).
- **Base modular preparada para expandir armas, equipo, accesorios y herramientas (`src/game/types.ts`, `data.ts`, `simulation.ts`, `NotebookModal.tsx`):**
  - Ranuras ampliadas de 4 a **6**: `melee`, `ranged`, `armor`, `utility`, **`tool` (Herramienta)** y **`accessory` (Accesorio)**.
  - Sub-catálogos modulares en `data.ts` (`CONSUMABLE_TEMPLATES`, `MELEE_WEAPON_TEMPLATES`, `RANGED_WEAPON_TEMPLATES`, `ARMOR_TEMPLATES`, `UTILITY_AND_TOOL_TEMPLATES`, `ACCESSORY_TEMPLATES`, `MATERIAL_AND_KEY_TEMPLATES`) + helper `registerItemTemplate()` y `getItemCatalogByCategory()`.
  - Nuevas estadísticas activas integradas en combate y supervivencia: `speedBonus`, `staminaCostMult`, `bleedResist`, `repairBonus`, `lootBonus`, `attackCooldown`, `projectileSpeed`, `pellets` (disparo múltiple de escopeta con perdigones reales) y `spread`.
  - Nuevos objetos iniciales integrados en el mundo y profesiones: `kit_herramientas`, `botas_tacticas` y `brujula_tactica`.

---

### v0.6 — Inmersión Corporal, Rastreo Multisensorial, Encuentros Aleatorios, Diálogos RPG y Registro Progresivo
**Estado actual:** Completada (Versión Actual)

**Qué se añadió y mejoró:**
- **Menú de Salud Anatómica (`[H]` · `src/components/HealthModal.tsx`):**
  - Silueta interactiva de **6 extremidades** (`Cabeza`, `Torso`, `Brazo Izq.`, `Brazo Der.`, `Pierna Izq.`, `Pierna Der.`) con salud independiente, estados (`Sangrando`, `Fracturada`, `Infectada`, `Vendada`) y penalizaciones reales en velocidad, fuerza cuerpo a cuerpo, cadencia y dispersión.
  - Tratamientos específicos por zona (**Vendar**, **Desinfectar**, **Entablillar** con chatarra/venda) y **Lavado corporal** junto al río, interior con agua o usando una botella de agua.
- **Animaciones de Combate y Telemetría Visual (`src/game/renderer.ts`):**
  - Estocadas y arcos de tajo direccionales cuerpo a cuerpo, retroceso + fogonazo de disparo para jugador y NPCs, preparación (`windup`), zarpazo y marcas `?` (rastreando olor/sonido) / `!` (persecución) en infectados.
- **Rastreo Zombi por Olor, Sangre, Suciedad y Sonido (`src/game/simulation.ts`):**
  - El radio de olor (`scentRadius`) escala con `bloodiness`, `dirtiness` y hemorragias activas, atrayendo infectados incluso estando agachado; la lluvia y tormenta enmascaran parte del olor y lavan gradualmente al personaje.
- **Supervivientes Aleatorios y Diálogos estilo Elder Scrolls / Fallout (`src/components/DialoguePanel.tsx`):**
  - Generación inicial y periódica de NPCs errantes procedurales (`createProceduralNpc`, `tickDynamicNpcEncounters`), retrato por facción, historial de conversación, reacciones dinámicas si vienes sucio o ensangrentado, y árbol interactivo con temas (`Quién eres`, `La zona`, `[Persuasión]`/`[Carisma]`, `[Intimidación]`, `[Auxilio médico]`, rumores, conocimiento y trueque).
- **Registro Progresivo de Contenedores (`src/components/ContainerSearchModal.tsx`):**
  - Al pulsar `[E]` sobre muebles/contenedores ya no entrega todo al instante: muestra barra de búsqueda en tiempo real que revela los objetos y pistas uno a uno, con opción de **Tomar**, **Tomar todo** o **Cancelar** conservando el progreso parcial.

---

## Nota Técnica sobre Lenguaje y Rendimiento en Web
Dado que el juego corre directamente en el navegador (`React + Canvas2D`), el navegador solo ejecuta **JavaScript/TypeScript** y **WebAssembly (Wasm)**.
- **Recomendación práctica inmediata:** Mantener **TypeScript** migrando el simulador a un diseño **Data-Oriented (DOD) con `TypedArrays` (`Float32Array`, `Uint8Array`, `Int32Array`)** y ejecutar el `stepWorld()` dentro de un **Web Worker**. Esto evita pausas de Garbage Collector y aprovecha la compilación JIT de V8 sin romper la UI actual ni reescribir el proyecto.
- **Si el juego escala a miles de entidades activas simultáneas:** Se puede portar únicamente el núcleo matemático de `simulation` a **Rust compilado a WebAssembly (`wasm32`)** o **AssemblyScript**, dejando React + Canvas2D leyendo directamente las coordenadas desde memoria lineal compartida.

---

## Sugerencias para Hacer Más Denso el Juego (Alineado al GDD)

1. **Caravanas y Patrullas Reales en las Autopistas `3 × 3`:**
   - Aprovechar las carreteras asfaltadas y puentes existentes para mover convoyes físicos entre asentamientos (camiones/motos escoltados por 2–3 NPCs). Si el jugador o una horda los intercepta, cambia el suministro real del asentamiento de destino.
2. **Puertas Atrancables, Ventanas y Visión en Interiores:**
   - Añadir tablones/barricadas interiores (`[E]` sobre ventanas o puertas con martillo/chatarra) y conos de visión en interiores para que entrar a una comisaría o casa oscura con linterna tenga tensión táctica real (los zombis pueden golpear puertas desde fuera).
3. **Economía Física por Necesidad (No Dinero Genérico):**
   - Cada base reclama recursos concretos según el edificio que ocupa: una **gasolinera** produce/acumula combustible si su generador funciona; una **granja** produce raciones; una **armería/comisaría** intercambia munición por medicina o agua potable.
4. **Rastro Físico de NPCs y Supervivientes Muertos:**
   - Cuando un NPC muere en combate lejos del jugador, dejar su cuerpo persistente con una **nota de bolsillo o placa identificativa** y su equipo real (en lugar de perder solo texto en el registro). Encontrar el cadáver de un comerciante desaparecido semanas después cierra historias emergentes de forma orgánica.
5. **Clima Táctico y Deterioro de Equipo:**
   - Que la `lluvia` reduzca el radio de ruido de pasos/disparos (`×0.65`) y enmascare el rastro, mientras que la `niebla_toxica` degrade filtros NBQ o acelere el desgaste de vehículos y generadores sin mantenimiento.
6. **Radio Portátil y Frecuencias Descubribles:**
   - Usar `bateria_radio` y las `antena` construidas en bases de Nivel 4 para sintonizar mensajes reales de otros sectores del mapa `10,000 × 10,000` (peticiones de auxilio que caducan si nadie va, avisos de hordas migratorias o coordenadas de paradores).
