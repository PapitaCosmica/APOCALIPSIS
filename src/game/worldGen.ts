import {
  DESERT_RAD_RADIUS,
  DESERT_START_RADIUS,
  ITEM_TEMPLATES,
  LETHAL_EDGE_RADIUS,
  MAP_CENTER,
  START_LOCATIONS,
  ZONE_DEFINITIONS,
} from './data';
import type {
  BuildingInterior,
  BuildingStyle,
  FactionId,
  InventoryItem,
  PropType,
  TileData,
  TileMutation,
  TileTerrain,
  WorldContainer,
  WorldState,
  ZoneId,
} from './types';

export const CHUNK_SIZE = 16;
export const CHUNK_SHIFT = 4;
export const MAX_CACHED_CHUNKS = 144;

export interface InteriorContainerSpec {
  x: number;
  y: number;
  propType: PropType;
  label: string;
  items: InventoryItem[];
  clueId?: string;
}

export type InteriorLayoutKind =
  | 'house'
  | 'hospital'
  | 'police'
  | 'gunstore'
  | 'airport'
  | 'warehouse'
  | 'store'
  | 'military'
  | 'barn'
  | 'lab';

export interface InteriorBlueprint {
  id: string;
  name: string;
  zoneId: ZoneId;
  style: BuildingStyle;
  claimableCategory?: 'gasolinera' | 'almacen' | 'comisaria' | 'granja' | 'hangar' | 'armeria' | 'capilla';
  footprintX: number;
  footprintY: number;
  footprintW: number;
  footprintH: number;
  exteriorDoorX: number;
  exteriorDoorY: number;
  width: number;
  height: number;
  primaryFloor: TileTerrain;
  secondaryFloor: TileTerrain;
  layoutKind: InteriorLayoutKind;
  hasGenerator: boolean;
  secretNote?: string;
  containers: InteriorContainerSpec[];
}

export const BUILDING_BLUEPRINTS: InteriorBlueprint[] = [
  // ================= PUEBLO VALLE VERDE (1740, 2000) =================
  {
    id: 'int_pueblo_vance',
    name: 'Casa de la familia Vance',
    zoneId: 'pueblo',
    style: 'suburban',
    footprintX: 1728,
    footprintY: 1994,
    footprintW: 7,
    footprintH: 5,
    exteriorDoorX: 1731,
    exteriorDoorY: 1998,
    width: 14,
    height: 12,
    primaryFloor: 'wood_floor',
    secondaryFloor: 'tile_floor',
    layoutKind: 'house',
    hasGenerator: false,
    secretNote: 'Un escritorio ocultaba fotografías del Dr. Vance y su hija Sofía.',
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'desk',
        label: 'Escritorio del Dr. Vance',
        items: [
          { ...ITEM_TEMPLATES.chaqueta_cuero, quantity: 1 },
          { ...ITEM_TEMPLATES.vendaje, quantity: 1 },
        ],
        clueId: 'clue_foto_familia',
      },
      {
        x: 11,
        y: 2,
        propType: 'fridge',
        label: 'Nevera de cocina',
        items: [
          { ...ITEM_TEMPLATES.racion, quantity: 2 },
          { ...ITEM_TEMPLATES.agua, quantity: 2 },
        ],
      },
      {
        x: 4,
        y: 9,
        propType: 'bookshelf',
        label: 'Estantería del salón',
        items: [{ ...ITEM_TEMPLATES.linterna, quantity: 1 }],
      },
    ],
  },
  {
    id: 'int_pueblo_miller',
    name: 'Casa Miller',
    zoneId: 'pueblo',
    style: 'suburban',
    footprintX: 1745,
    footprintY: 1994,
    footprintW: 7,
    footprintH: 5,
    exteriorDoorX: 1748,
    exteriorDoorY: 1998,
    width: 14,
    height: 12,
    primaryFloor: 'wood_floor',
    secondaryFloor: 'tile_floor',
    layoutKind: 'house',
    hasGenerator: false,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'desk',
        label: 'Mesa de entrada Miller',
        items: [
          { ...ITEM_TEMPLATES.tuberia, quantity: 1 },
          { ...ITEM_TEMPLATES.chatarra, quantity: 2 },
        ],
        clueId: 'clue_diario_miller',
      },
      {
        x: 11,
        y: 2,
        propType: 'fridge',
        label: 'Despensa fría Miller',
        items: [
          { ...ITEM_TEMPLATES.racion, quantity: 1 },
          { ...ITEM_TEMPLATES.agua, quantity: 2 },
        ],
      },
      {
        x: 11,
        y: 9,
        propType: 'locker',
        label: 'Armario del garaje',
        items: [
          { ...ITEM_TEMPLATES.combustible, quantity: 1 },
          { ...ITEM_TEMPLATES.kit_herramientas, quantity: 1 },
        ],
      },
    ],
  },
  {
    id: 'int_pueblo_capilla',
    name: 'Capilla del Valle',
    zoneId: 'pueblo',
    style: 'brick',
    claimableCategory: 'capilla',
    footprintX: 1728,
    footprintY: 2006,
    footprintW: 8,
    footprintH: 6,
    exteriorDoorX: 1732,
    exteriorDoorY: 2011,
    width: 14,
    height: 12,
    primaryFloor: 'wood_floor',
    secondaryFloor: 'tile_floor',
    layoutKind: 'store',
    hasGenerator: false,
    containers: [
      {
        x: 11,
        y: 2,
        propType: 'med_cabinet',
        label: 'Botiquín de caridad',
        items: [
          { ...ITEM_TEMPLATES.vendaje, quantity: 2 },
          { ...ITEM_TEMPLATES.agua, quantity: 2 },
        ],
      },
      {
        x: 2,
        y: 2,
        propType: 'bookshelf',
        label: 'Archivo parroquial',
        items: [{ ...ITEM_TEMPLATES.racion, quantity: 1 }],
      },
    ],
  },
  {
    id: 'int_pueblo_comisaria',
    name: 'Comisaría Rural Valle Verde',
    zoneId: 'pueblo',
    style: 'police',
    claimableCategory: 'comisaria',
    footprintX: 1746,
    footprintY: 2006,
    footprintW: 8,
    footprintH: 6,
    exteriorDoorX: 1750,
    exteriorDoorY: 2011,
    width: 14,
    height: 12,
    primaryFloor: 'tile_floor',
    secondaryFloor: 'concrete',
    layoutKind: 'police',
    hasGenerator: true,
    containers: [
      {
        x: 11,
        y: 2,
        propType: 'gun_rack',
        label: 'Armero del puesto rural',
        items: [
          { ...ITEM_TEMPLATES.pistola_9mm, quantity: 1 },
          { ...ITEM_TEMPLATES.municion, quantity: 8 },
        ],
      },
      {
        x: 2,
        y: 2,
        propType: 'desk',
        label: 'Escritorio de guardia',
        items: [
          { ...ITEM_TEMPLATES.linterna, quantity: 1 },
          { ...ITEM_TEMPLATES.vendaje, quantity: 1 },
          { ...ITEM_TEMPLATES.botas_tacticas, quantity: 1 },
        ],
      },
    ],
  },
  {
    id: 'int_pueblo_almacen',
    name: 'Almacén Municipal Valle Verde',
    zoneId: 'pueblo',
    style: 'warehouse',
    claimableCategory: 'almacen',
    footprintX: 1760,
    footprintY: 1994,
    footprintW: 9,
    footprintH: 6,
    exteriorDoorX: 1764,
    exteriorDoorY: 1999,
    width: 16,
    height: 14,
    primaryFloor: 'concrete',
    secondaryFloor: 'concrete',
    layoutKind: 'warehouse',
    hasGenerator: false,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'locker',
        label: 'Estantería de herramientas',
        items: [
          { ...ITEM_TEMPLATES.chatarra, quantity: 4 },
          { ...ITEM_TEMPLATES.tuberia, quantity: 1 },
          { ...ITEM_TEMPLATES.kit_herramientas, quantity: 1 },
        ],
      },
      {
        x: 13,
        y: 2,
        propType: 'counter',
        label: 'Palés de provisiones',
        items: [
          { ...ITEM_TEMPLATES.racion, quantity: 2 },
          { ...ITEM_TEMPLATES.combustible, quantity: 1 },
        ],
      },
    ],
  },

  // ================= CIUDAD · DISTRITO CENTRAL (1740, 1740) =================
  {
    id: 'int_ciudad_farmacia',
    name: 'Farmacia y Mercado Central',
    zoneId: 'ciudad',
    style: 'brick',
    footprintX: 1726,
    footprintY: 1730,
    footprintW: 9,
    footprintH: 6,
    exteriorDoorX: 1730,
    exteriorDoorY: 1735,
    width: 16,
    height: 14,
    primaryFloor: 'tile_floor',
    secondaryFloor: 'tile_floor',
    layoutKind: 'store',
    hasGenerator: false,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'med_cabinet',
        label: 'Vitrina farmacéutica',
        items: [
          { ...ITEM_TEMPLATES.antiviral, quantity: 1 },
          { ...ITEM_TEMPLATES.vendaje, quantity: 3 },
        ],
      },
      {
        x: 13,
        y: 2,
        propType: 'counter',
        label: 'Mostrador de caja',
        items: [
          { ...ITEM_TEMPLATES.agua, quantity: 2 },
          { ...ITEM_TEMPLATES.racion, quantity: 2 },
        ],
        clueId: 'clue_rumor_ciudad',
      },
    ],
  },
  {
    id: 'int_ciudad_comisaria',
    name: 'Comisaría Distrito Central',
    zoneId: 'ciudad',
    style: 'police',
    claimableCategory: 'comisaria',
    footprintX: 1746,
    footprintY: 1729,
    footprintW: 11,
    footprintH: 7,
    exteriorDoorX: 1751,
    exteriorDoorY: 1735,
    width: 16,
    height: 14,
    primaryFloor: 'tile_floor',
    secondaryFloor: 'concrete',
    layoutKind: 'police',
    hasGenerator: true,
    containers: [
      {
        x: 13,
        y: 2,
        propType: 'gun_rack',
        label: 'Armero policial central',
        items: [
          { ...ITEM_TEMPLATES.pistola_9mm, quantity: 1 },
          { ...ITEM_TEMPLATES.rifle_tactico, quantity: 1 },
          { ...ITEM_TEMPLATES.municion, quantity: 12 },
          { ...ITEM_TEMPLATES.chaleco_tactico, quantity: 1 },
        ],
      },
      {
        x: 2,
        y: 3,
        propType: 'desk',
        label: 'Escritorio del sargento',
        items: [
          { ...ITEM_TEMPLATES.linterna, quantity: 1 },
          { ...ITEM_TEMPLATES.botas_tacticas, quantity: 1 },
        ],
        clueId: 'clue_parte_comisaria',
      },
    ],
  },
  {
    id: 'int_ciudad_armeria',
    name: 'Armería Calibre 12',
    zoneId: 'ciudad',
    style: 'gunstore',
    claimableCategory: 'armeria',
    footprintX: 1726,
    footprintY: 1748,
    footprintW: 9,
    footprintH: 6,
    exteriorDoorX: 1730,
    exteriorDoorY: 1753,
    width: 16,
    height: 14,
    primaryFloor: 'wood_floor',
    secondaryFloor: 'concrete',
    layoutKind: 'gunstore',
    hasGenerator: false,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'gun_rack',
        label: 'Vitrina de rifles y escopetas',
        items: [
          { ...ITEM_TEMPLATES.escopeta, quantity: 1 },
          { ...ITEM_TEMPLATES.pistola_9mm, quantity: 1 },
          { ...ITEM_TEMPLATES.municion, quantity: 14 },
        ],
      },
      {
        x: 13,
        y: 2,
        propType: 'counter',
        label: 'Mostrador de la armería',
        items: [
          { ...ITEM_TEMPLATES.chaleco_tactico, quantity: 1 },
          { ...ITEM_TEMPLATES.municion, quantity: 6 },
        ],
        clueId: 'clue_armeria_calibre12',
      },
    ],
  },
  {
    id: 'int_ciudad_almacen',
    name: 'Almacén Logístico Urbano',
    zoneId: 'ciudad',
    style: 'warehouse',
    claimableCategory: 'almacen',
    footprintX: 1746,
    footprintY: 1748,
    footprintW: 11,
    footprintH: 7,
    exteriorDoorX: 1751,
    exteriorDoorY: 1754,
    width: 16,
    height: 14,
    primaryFloor: 'concrete',
    secondaryFloor: 'concrete',
    layoutKind: 'warehouse',
    hasGenerator: true,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'locker',
        label: 'Contenedor de repuestos',
        items: [
          { ...ITEM_TEMPLATES.chatarra, quantity: 5 },
          { ...ITEM_TEMPLATES.combustible, quantity: 2 },
          { ...ITEM_TEMPLATES.kit_herramientas, quantity: 1 },
        ],
      },
      {
        x: 13,
        y: 2,
        propType: 'counter',
        label: 'Estantería de carga',
        items: [
          { ...ITEM_TEMPLATES.racion, quantity: 3 },
          { ...ITEM_TEMPLATES.machete, quantity: 1 },
        ],
      },
    ],
  },
  {
    id: 'int_ciudad_gasolinera',
    name: 'Gasolinera Avenida Norte',
    zoneId: 'ciudad',
    style: 'gas',
    claimableCategory: 'gasolinera',
    footprintX: 1704,
    footprintY: 1730,
    footprintW: 8,
    footprintH: 5,
    exteriorDoorX: 1708,
    exteriorDoorY: 1734,
    width: 14,
    height: 12,
    primaryFloor: 'tile_floor',
    secondaryFloor: 'concrete',
    layoutKind: 'store',
    hasGenerator: true,
    containers: [
      {
        x: 11,
        y: 2,
        propType: 'fridge',
        label: 'Nevera de tienda urbana',
        items: [
          { ...ITEM_TEMPLATES.agua, quantity: 2 },
          { ...ITEM_TEMPLATES.racion, quantity: 2 },
        ],
      },
      {
        x: 2,
        y: 2,
        propType: 'locker',
        label: 'Depósito de bidones',
        items: [{ ...ITEM_TEMPLATES.combustible, quantity: 2 }],
      },
    ],
  },

  // ================= HOSPITAL SAN MATEO (2000, 1740) =================
  {
    id: 'int_hospital_sur',
    name: 'Hospital San Mateo · Ala Sur',
    zoneId: 'hospital',
    style: 'hospital',
    footprintX: 1994,
    footprintY: 1728,
    footprintW: 12,
    footprintH: 8,
    exteriorDoorX: 2000,
    exteriorDoorY: 1735,
    width: 16,
    height: 14,
    primaryFloor: 'tile_floor',
    secondaryFloor: 'lab_floor',
    layoutKind: 'hospital',
    hasGenerator: true,
    secretNote: 'El generador de respaldo conserva los sueros refrigerados.',
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'med_cabinet',
        label: 'Archivo clínico y farmacia',
        items: [
          { ...ITEM_TEMPLATES.antiviral, quantity: 2 },
          { ...ITEM_TEMPLATES.vendaje, quantity: 3 },
        ],
        clueId: 'clue_diario_hospital',
      },
      {
        x: 13,
        y: 2,
        propType: 'fridge',
        label: 'Cámara fría de triaje',
        items: [
          { ...ITEM_TEMPLATES.antiviral, quantity: 1 },
          { ...ITEM_TEMPLATES.agua, quantity: 2 },
        ],
      },
    ],
  },
  {
    id: 'int_hospital_almacen',
    name: 'Almacén Médico San Mateo',
    zoneId: 'hospital',
    style: 'warehouse',
    claimableCategory: 'almacen',
    footprintX: 2012,
    footprintY: 1730,
    footprintW: 8,
    footprintH: 6,
    exteriorDoorX: 2016,
    exteriorDoorY: 1735,
    width: 14,
    height: 12,
    primaryFloor: 'concrete',
    secondaryFloor: 'tile_floor',
    layoutKind: 'warehouse',
    hasGenerator: false,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'med_cabinet',
        label: 'Cajas de vendajes y sueros',
        items: [
          { ...ITEM_TEMPLATES.vendaje, quantity: 4 },
          { ...ITEM_TEMPLATES.antiviral, quantity: 1 },
        ],
      },
      {
        x: 11,
        y: 2,
        propType: 'locker',
        label: 'Generadores portátiles',
        items: [
          { ...ITEM_TEMPLATES.chatarra, quantity: 3 },
          { ...ITEM_TEMPLATES.combustible, quantity: 1 },
        ],
      },
    ],
  },

  // ================= BASE BASTIÓN NORTE & CAMPO DE TIRO MILITAR (2260, 1740) =================
  {
    id: 'int_militar_bunker',
    name: 'Búnker de Mando Bastión Norte',
    zoneId: 'militar',
    style: 'military',
    footprintX: 2252,
    footprintY: 1728,
    footprintW: 10,
    footprintH: 7,
    exteriorDoorX: 2257,
    exteriorDoorY: 1734,
    width: 16,
    height: 14,
    primaryFloor: 'concrete',
    secondaryFloor: 'concrete',
    layoutKind: 'military',
    hasGenerator: true,
    containers: [
      {
        x: 13,
        y: 2,
        propType: 'gun_rack',
        label: 'Armero blindado norte',
        items: [
          { ...ITEM_TEMPLATES.pistola_9mm, quantity: 1 },
          { ...ITEM_TEMPLATES.chaleco_tactico, quantity: 1 },
          { ...ITEM_TEMPLATES.municion, quantity: 12 },
          { ...ITEM_TEMPLATES.bateria_radio, quantity: 1 },
        ],
      },
      {
        x: 2,
        y: 2,
        propType: 'desk',
        label: 'Mesa de operaciones',
        items: [
          { ...ITEM_TEMPLATES.racion, quantity: 2 },
          { ...ITEM_TEMPLATES.brujula_tactica, quantity: 1 },
        ],
        clueId: 'clue_nota_bastion',
      },
    ],
  },
  {
    id: 'int_militar_tiro',
    name: 'Caseta Campo de Tiro Militar',
    zoneId: 'militar',
    style: 'gunstore',
    footprintX: 2268,
    footprintY: 1726,
    footprintW: 7,
    footprintH: 5,
    exteriorDoorX: 2271,
    exteriorDoorY: 1730,
    width: 14,
    height: 12,
    primaryFloor: 'concrete',
    secondaryFloor: 'concrete',
    layoutKind: 'gunstore',
    hasGenerator: false,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'gun_rack',
        label: 'Rack del polígono táctico',
        items: [
          { ...ITEM_TEMPLATES.rifle_tactico, quantity: 1 },
          { ...ITEM_TEMPLATES.municion, quantity: 14 },
        ],
      },
      {
        x: 11,
        y: 2,
        propType: 'locker',
        label: 'Taquilla de munición y chalecos',
        items: [
          { ...ITEM_TEMPLATES.chaleco_tactico, quantity: 1 },
          { ...ITEM_TEMPLATES.chatarra, quantity: 2 },
          { ...ITEM_TEMPLATES.botas_tacticas, quantity: 1 },
        ],
      },
    ],
  },

  // ================= ESTACIÓN RUTA 9 & CAMPO DE TIRO EL POLÍGONO (2000, 2000) =================
  {
    id: 'int_gasolinera_tienda',
    name: 'Estación y Tienda Ruta 9',
    zoneId: 'gasolinera',
    style: 'gas',
    claimableCategory: 'gasolinera',
    footprintX: 1988,
    footprintY: 1988,
    footprintW: 9,
    footprintH: 5,
    exteriorDoorX: 1992,
    exteriorDoorY: 1992,
    width: 14,
    height: 12,
    primaryFloor: 'tile_floor',
    secondaryFloor: 'concrete',
    layoutKind: 'store',
    hasGenerator: true,
    containers: [
      {
        x: 11,
        y: 2,
        propType: 'counter',
        label: 'Mostrador de Ruta 9',
        items: [
          { ...ITEM_TEMPLATES.agua, quantity: 2 },
          { ...ITEM_TEMPLATES.racion, quantity: 1 },
          { ...ITEM_TEMPLATES.tuberia, quantity: 1 },
        ],
        clueId: 'clue_mapa_ruta9',
      },
      {
        x: 2,
        y: 2,
        propType: 'locker',
        label: 'Almacén de surtidores',
        items: [
          { ...ITEM_TEMPLATES.combustible, quantity: 2 },
          { ...ITEM_TEMPLATES.chatarra, quantity: 3 },
        ],
      },
    ],
  },
  {
    id: 'int_ruta9_almacen',
    name: 'Almacén de Carga Km 0',
    zoneId: 'gasolinera',
    style: 'warehouse',
    claimableCategory: 'almacen',
    footprintX: 2004,
    footprintY: 1988,
    footprintW: 9,
    footprintH: 5,
    exteriorDoorX: 2008,
    exteriorDoorY: 1992,
    width: 14,
    height: 12,
    primaryFloor: 'concrete',
    secondaryFloor: 'concrete',
    layoutKind: 'warehouse',
    hasGenerator: false,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'locker',
        label: 'Estantería de neumáticos y piezas',
        items: [
          { ...ITEM_TEMPLATES.chatarra, quantity: 4 },
          { ...ITEM_TEMPLATES.combustible, quantity: 2 },
          { ...ITEM_TEMPLATES.kit_herramientas, quantity: 1 },
        ],
      },
      {
        x: 11,
        y: 2,
        propType: 'fridge',
        label: 'Cámara de ruta',
        items: [
          { ...ITEM_TEMPLATES.racion, quantity: 2 },
          { ...ITEM_TEMPLATES.agua, quantity: 2 },
        ],
      },
    ],
  },
  {
    id: 'int_ruta9_poligono',
    name: 'Campo de Tiro El Polígono',
    zoneId: 'gasolinera',
    style: 'gunstore',
    claimableCategory: 'armeria',
    footprintX: 2022,
    footprintY: 1988,
    footprintW: 8,
    footprintH: 5,
    exteriorDoorX: 2026,
    exteriorDoorY: 1992,
    width: 14,
    height: 12,
    primaryFloor: 'concrete',
    secondaryFloor: 'wood_floor',
    layoutKind: 'gunstore',
    hasGenerator: false,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'gun_rack',
        label: 'Armero del Club de Tiro',
        items: [
          { ...ITEM_TEMPLATES.pistola_9mm, quantity: 1 },
          { ...ITEM_TEMPLATES.escopeta, quantity: 1 },
          { ...ITEM_TEMPLATES.municion, quantity: 12 },
        ],
      },
      {
        x: 11,
        y: 2,
        propType: 'counter',
        label: 'Caja de blancos y cartuchos',
        items: [
          { ...ITEM_TEMPLATES.municion, quantity: 8 },
          { ...ITEM_TEMPLATES.chaqueta_cuero, quantity: 1 },
        ],
      },
    ],
  },

  // ================= AEROPUERTO REGIONAL ALA ROTA (2260, 2000) =================
  {
    id: 'int_aeropuerto_terminal',
    name: 'Terminal y Torre Ala Rota',
    zoneId: 'aeropuerto',
    style: 'airport',
    footprintX: 2244,
    footprintY: 1992,
    footprintW: 12,
    footprintH: 7,
    exteriorDoorX: 2250,
    exteriorDoorY: 1998,
    width: 16,
    height: 14,
    primaryFloor: 'tile_floor',
    secondaryFloor: 'concrete',
    layoutKind: 'airport',
    hasGenerator: true,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'desk',
        label: 'Consola de torre de control',
        items: [
          { ...ITEM_TEMPLATES.bateria_radio, quantity: 1 },
          { ...ITEM_TEMPLATES.linterna, quantity: 1 },
          { ...ITEM_TEMPLATES.brujula_tactica, quantity: 1 },
        ],
        clueId: 'clue_torre_aeropuerto',
      },
      {
        x: 13,
        y: 2,
        propType: 'counter',
        label: 'Control de equipaje y seguridad',
        items: [
          { ...ITEM_TEMPLATES.pistola_9mm, quantity: 1 },
          { ...ITEM_TEMPLATES.agua, quantity: 2 },
          { ...ITEM_TEMPLATES.racion, quantity: 2 },
        ],
      },
    ],
  },
  {
    id: 'int_aeropuerto_hangar',
    name: 'Hangar de Carga Sur',
    zoneId: 'aeropuerto',
    style: 'warehouse',
    claimableCategory: 'hangar',
    footprintX: 2266,
    footprintY: 1992,
    footprintW: 12,
    footprintH: 7,
    exteriorDoorX: 2272,
    exteriorDoorY: 1998,
    width: 16,
    height: 14,
    primaryFloor: 'concrete',
    secondaryFloor: 'concrete',
    layoutKind: 'warehouse',
    hasGenerator: true,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'locker',
        label: 'Contenedor de combustible aéreo',
        items: [
          { ...ITEM_TEMPLATES.combustible, quantity: 3 },
          { ...ITEM_TEMPLATES.chatarra, quantity: 5 },
          { ...ITEM_TEMPLATES.kit_herramientas, quantity: 1 },
        ],
      },
      {
        x: 13,
        y: 2,
        propType: 'gun_rack',
        label: 'Caja de escolta aeroportuaria',
        items: [
          { ...ITEM_TEMPLATES.rifle_tactico, quantity: 1 },
          { ...ITEM_TEMPLATES.municion, quantity: 10 },
          { ...ITEM_TEMPLATES.traje_nbq, quantity: 1 },
        ],
      },
    ],
  },

  // ================= GRANJA EL SAUCE (1740, 2260) =================
  {
    id: 'int_rural_granero',
    name: 'Granja y Granero El Sauce',
    zoneId: 'rural',
    style: 'barn',
    claimableCategory: 'granja',
    footprintX: 1728,
    footprintY: 2246,
    footprintW: 9,
    footprintH: 6,
    exteriorDoorX: 1732,
    exteriorDoorY: 2251,
    width: 14,
    height: 12,
    primaryFloor: 'wood_floor',
    secondaryFloor: 'dirt',
    layoutKind: 'barn',
    hasGenerator: false,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'locker',
        label: 'Banco de herramientas agrícolas',
        items: [
          { ...ITEM_TEMPLATES.machete, quantity: 1 },
          { ...ITEM_TEMPLATES.chatarra, quantity: 4 },
          { ...ITEM_TEMPLATES.combustible, quantity: 1 },
          { ...ITEM_TEMPLATES.kit_herramientas, quantity: 1 },
        ],
      },
      {
        x: 11,
        y: 2,
        propType: 'fridge',
        label: 'Despensa de la granja',
        items: [
          { ...ITEM_TEMPLATES.racion, quantity: 3 },
          { ...ITEM_TEMPLATES.agua, quantity: 2 },
        ],
      },
    ],
  },

  // ================= PRESA DEL VALLE & LABORATORIOS =================
  {
    id: 'int_presa_control',
    name: 'Central Hidráulica Presa del Valle',
    zoneId: 'presa',
    style: 'military',
    footprintX: 1988,
    footprintY: 2136,
    footprintW: 8,
    footprintH: 6,
    exteriorDoorX: 1992,
    exteriorDoorY: 2141,
    width: 14,
    height: 12,
    primaryFloor: 'concrete',
    secondaryFloor: 'tile_floor',
    layoutKind: 'military',
    hasGenerator: true,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'desk',
        label: 'Consola de turbinas',
        items: [
          { ...ITEM_TEMPLATES.chatarra, quantity: 4 },
          { ...ITEM_TEMPLATES.bateria_radio, quantity: 1 },
        ],
        clueId: 'clue_testimonio_presa',
      },
      {
        x: 11,
        y: 2,
        propType: 'locker',
        label: 'Casillero de ingenieros',
        items: [
          { ...ITEM_TEMPLATES.agua, quantity: 3 },
          { ...ITEM_TEMPLATES.linterna, quantity: 1 },
        ],
      },
    ],
  },
  {
    id: 'int_lab_a',
    name: 'Laboratorio A · Secuenciación',
    zoneId: 'laboratorio_a',
    style: 'lab',
    footprintX: 2252,
    footprintY: 2138,
    footprintW: 10,
    footprintH: 6,
    exteriorDoorX: 2257,
    exteriorDoorY: 2143,
    width: 16,
    height: 14,
    primaryFloor: 'lab_floor',
    secondaryFloor: 'tile_floor',
    layoutKind: 'lab',
    hasGenerator: true,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'desk',
        label: 'Terminal de secuenciación A',
        items: [
          { ...ITEM_TEMPLATES.traje_nbq, quantity: 1 },
          { ...ITEM_TEMPLATES.llave_lab, quantity: 1 },
        ],
        clueId: 'clue_grabacion_lab_a',
      },
      {
        x: 13,
        y: 2,
        propType: 'med_cabinet',
        label: 'Cabina de antivirales',
        items: [{ ...ITEM_TEMPLATES.antiviral, quantity: 2 }],
      },
    ],
  },
  {
    id: 'int_lab_b',
    name: 'Laboratorio B · Reactor',
    zoneId: 'laboratorio_b',
    style: 'lab',
    footprintX: 2252,
    footprintY: 2298,
    footprintW: 10,
    footprintH: 6,
    exteriorDoorX: 2257,
    exteriorDoorY: 2303,
    width: 16,
    height: 14,
    primaryFloor: 'lab_floor',
    secondaryFloor: 'radiation',
    layoutKind: 'lab',
    hasGenerator: true,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'fridge',
        label: 'Cámara criogénica B',
        items: [
          { ...ITEM_TEMPLATES.muestra_sangre, quantity: 1 },
          { ...ITEM_TEMPLATES.antiviral, quantity: 2 },
        ],
        clueId: 'clue_llave_b',
      },
      {
        x: 13,
        y: 2,
        propType: 'locker',
        label: 'Taquilla de descontaminación',
        items: [{ ...ITEM_TEMPLATES.traje_nbq, quantity: 1 }],
      },
    ],
  },

  // ================= PARADORES Y HITOS ENTRE PUEBLOS =================
  {
    id: 'int_parador_norte',
    name: 'Gasolinera Parador Norte Km 3',
    zoneId: 'bosque',
    style: 'gas',
    claimableCategory: 'gasolinera',
    footprintX: 1865,
    footprintY: 1728,
    footprintW: 8,
    footprintH: 5,
    exteriorDoorX: 1869,
    exteriorDoorY: 1732,
    width: 14,
    height: 12,
    primaryFloor: 'tile_floor',
    secondaryFloor: 'concrete',
    layoutKind: 'store',
    hasGenerator: true,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'locker',
        label: 'Depósito del parador',
        items: [
          { ...ITEM_TEMPLATES.combustible, quantity: 2 },
          { ...ITEM_TEMPLATES.chatarra, quantity: 2 },
        ],
      },
      {
        x: 11,
        y: 2,
        propType: 'fridge',
        label: 'Refrigerador de carretera',
        items: [
          { ...ITEM_TEMPLATES.agua, quantity: 2 },
          { ...ITEM_TEMPLATES.racion, quantity: 1 },
        ],
      },
    ],
  },
  {
    id: 'int_almacen_rio',
    name: 'Almacén Logístico del Río',
    zoneId: 'bosque',
    style: 'warehouse',
    claimableCategory: 'almacen',
    footprintX: 1865,
    footprintY: 1988,
    footprintW: 9,
    footprintH: 6,
    exteriorDoorX: 1869,
    exteriorDoorY: 1993,
    width: 16,
    height: 14,
    primaryFloor: 'concrete',
    secondaryFloor: 'concrete',
    layoutKind: 'warehouse',
    hasGenerator: false,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'locker',
        label: 'Estante de repuestos logísticos',
        items: [
          { ...ITEM_TEMPLATES.chatarra, quantity: 4 },
          { ...ITEM_TEMPLATES.combustible, quantity: 1 },
        ],
      },
      {
        x: 13,
        y: 2,
        propType: 'counter',
        label: 'Cajas de alimentos sellados',
        items: [
          { ...ITEM_TEMPLATES.racion, quantity: 2 },
          { ...ITEM_TEMPLATES.vendaje, quantity: 2 },
        ],
      },
    ],
  },
  {
    id: 'int_armeria_frontera',
    name: 'Armería de Carretera Frontera',
    zoneId: 'bosque',
    style: 'gunstore',
    claimableCategory: 'armeria',
    footprintX: 2125,
    footprintY: 1988,
    footprintW: 8,
    footprintH: 5,
    exteriorDoorX: 2129,
    exteriorDoorY: 1992,
    width: 14,
    height: 12,
    primaryFloor: 'wood_floor',
    secondaryFloor: 'concrete',
    layoutKind: 'gunstore',
    hasGenerator: false,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'gun_rack',
        label: 'Armero del cruce este',
        items: [
          { ...ITEM_TEMPLATES.escopeta, quantity: 1 },
          { ...ITEM_TEMPLATES.municion, quantity: 10 },
        ],
      },
      {
        x: 11,
        y: 2,
        propType: 'counter',
        label: 'Mostrador blindado',
        items: [
          { ...ITEM_TEMPLATES.chaqueta_cuero, quantity: 1 },
          { ...ITEM_TEMPLATES.botas_tacticas, quantity: 1 },
        ],
      },
    ],
  },
  {
    id: 'int_bosque_cabana',
    name: 'Cabaña del Guardabosques',
    zoneId: 'bosque',
    style: 'suburban',
    footprintX: 1865,
    footprintY: 1860,
    footprintW: 6,
    footprintH: 5,
    exteriorDoorX: 1868,
    exteriorDoorY: 1864,
    width: 14,
    height: 12,
    primaryFloor: 'wood_floor',
    secondaryFloor: 'wood_floor',
    layoutKind: 'house',
    hasGenerator: false,
    containers: [
      {
        x: 2,
        y: 2,
        propType: 'desk',
        label: 'Mesa del guardabosques',
        items: [
          { ...ITEM_TEMPLATES.racion, quantity: 2 },
          { ...ITEM_TEMPLATES.agua, quantity: 2 },
          { ...ITEM_TEMPLATES.vendaje, quantity: 1 },
          { ...ITEM_TEMPLATES.brujula_tactica, quantity: 1 },
        ],
        clueId: 'clue_registro_cabana',
      },
      {
        x: 11,
        y: 2,
        propType: 'bookshelf',
        label: 'Armario forestal',
        items: [
          { ...ITEM_TEMPLATES.machete, quantity: 1 },
          { ...ITEM_TEMPLATES.linterna, quantity: 1 },
        ],
      },
    ],
  },
];

export function chunkKeyNum(cx: number, cy: number): number {
  return (cx + 32768) * 65536 + (cy + 32768);
}

// Spatial chunk index for O(1) lookup of multi-tile buildings
const CHUNK_BUILDING_INDEX = new Map<number, InteriorBlueprint[]>();
for (const bp of BUILDING_BLUEPRINTS) {
  const minCx = Math.floor((bp.footprintX - 2) / CHUNK_SIZE);
  const maxCx = Math.floor((bp.footprintX + bp.footprintW + 2) / CHUNK_SIZE);
  const minCy = Math.floor((bp.footprintY - 2) / CHUNK_SIZE);
  const maxCy = Math.floor((bp.footprintY + bp.footprintH + 2) / CHUNK_SIZE);
  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const k = chunkKeyNum(cx, cy);
      const list = CHUNK_BUILDING_INDEX.get(k);
      if (list) list.push(bp);
      else CHUNK_BUILDING_INDEX.set(k, [bp]);
    }
  }
}

export function hash2D(seed: number, x: number, y: number): number {
  let h = (seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

export function getPerimeterRadiation(x: number, y: number): number {
  const radial = Math.hypot(x - MAP_CENTER, y - MAP_CENTER);
  const chebyshev = Math.max(Math.abs(x - MAP_CENTER), Math.abs(y - MAP_CENTER));
  const edgeMetric = chebyshev * 0.65 + radial * 0.35;

  if (edgeMetric < DESERT_START_RADIUS) return 0;
  if (edgeMetric < DESERT_RAD_RADIUS) {
    const t = (edgeMetric - DESERT_START_RADIUS) / (DESERT_RAD_RADIUS - DESERT_START_RADIUS);
    return Math.round(t * 28);
  }
  if (edgeMetric < LETHAL_EDGE_RADIUS) {
    const t = (edgeMetric - DESERT_RAD_RADIUS) / (LETHAL_EDGE_RADIUS - DESERT_RAD_RADIUS);
    return Math.round(28 + t * 52);
  }
  const extra = Math.min(60, (edgeMetric - LETHAL_EDGE_RADIUS) * 0.06);
  return Math.round(80 + extra);
}

export function isDesertBorderZone(x: number, y: number): boolean {
  return getPerimeterRadiation(x, y) > 0;
}

export function buildBuildingInterior(spec: InteriorBlueprint): BuildingInterior {
  const { width, height } = spec;
  const tiles: TileData[] = new Array(width * height);
  const midX = Math.floor(width / 2);
  const midY = Math.floor(height / 2);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isOuterWall = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      const isVerticalSplit =
        x === midX &&
        y > 0 &&
        y < height - 1 &&
        y !== 3 &&
        y !== height - 3 &&
        spec.layoutKind !== 'warehouse';
      const isHorizontalSplit =
        y === midY &&
        x > 0 &&
        x < width - 1 &&
        x !== 3 &&
        x !== width - 4 &&
        spec.layoutKind !== 'barn' &&
        spec.layoutKind !== 'warehouse';
      const isWall = isOuterWall || isVerticalSplit || isHorizontalSplit;
      const roomTerrain = x > midX && y < midY ? spec.secondaryFloor : spec.primaryFloor;

      tiles[y * width + x] = {
        x,
        y,
        terrain: roomTerrain,
        zoneId: spec.zoneId,
        prop: isWall ? 'wall' : 'none',
        walkable: !isWall,
        radiation: spec.zoneId === 'laboratorio_b' ? 24 : 0,
        corpseDensity:
          spec.layoutKind === 'hospital' || spec.layoutKind === 'police' ? 14 : 4,
        looted: false,
      };
    }
  }

  const exitX = midX;
  const exitY = height - 1;
  const exitTile = tiles[exitY * width + exitX];
  exitTile.prop = 'door';
  exitTile.walkable = false;
  exitTile.doorBuildingId = '__EXIT__';

  const placeProp = (x: number, y: number, prop: PropType, walkable = false) => {
    const t = tiles[y * width + x];
    if (t && t.prop === 'none') {
      t.prop = prop;
      t.walkable = walkable;
    }
  };

  if (spec.layoutKind === 'house') {
    placeProp(2, height - 3, 'sofa', false);
    placeProp(4, height - 4, 'table', false);
    placeProp(width - 3, height - 3, 'bed', false);
    placeProp(width - 4, height - 3, 'table', false);
  } else if (spec.layoutKind === 'hospital' || spec.layoutKind === 'lab') {
    placeProp(2, height - 3, 'bed', false);
    placeProp(4, height - 3, 'bed', false);
    placeProp(width - 3, height - 4, 'table', false);
    placeProp(3, 4, 'corpse', true);
  } else if (spec.layoutKind === 'police' || spec.layoutKind === 'military') {
    placeProp(2, height - 3, 'table', false);
    placeProp(width - 3, height - 3, 'bed', false);
    placeProp(width - 5, height - 3, 'bed', false);
    if (spec.layoutKind === 'police') placeProp(4, 4, 'corpse', true);
  } else if (spec.layoutKind === 'gunstore') {
    placeProp(2, height - 3, 'counter', false);
    placeProp(4, height - 3, 'table', false);
    placeProp(width - 3, height - 3, 'locker', false);
  } else if (spec.layoutKind === 'airport') {
    placeProp(2, height - 3, 'sofa', false);
    placeProp(4, height - 3, 'sofa', false);
    placeProp(width - 3, height - 3, 'desk', false);
  } else if (spec.layoutKind === 'warehouse') {
    placeProp(3, 5, 'barricade', false);
    placeProp(width - 4, 5, 'barricade', false);
    placeProp(2, height - 3, 'table', false);
  } else if (spec.layoutKind === 'barn') {
    placeProp(2, height - 3, 'table', false);
    placeProp(width - 3, height - 3, 'bed', false);
  } else {
    placeProp(2, height - 3, 'table', false);
    placeProp(width - 3, height - 3, 'sofa', false);
  }

  if (spec.hasGenerator) {
    placeProp(width - 3, height - 2, 'generator', false);
  }

  const containers: WorldContainer[] = spec.containers.map((c, idx) => {
    const tile = tiles[c.y * width + c.x];
    const id = `cnt_int_${spec.id}_${idx}`;
    if (tile) {
      tile.prop = c.propType;
      tile.walkable = false;
      tile.containerId = id;
    }
    return {
      id,
      x: c.x,
      y: c.y,
      zoneId: spec.zoneId,
      interiorId: spec.id,
      propType: c.propType,
      label: c.label,
      looted: false,
      items: c.items.map((it) => ({ ...it })),
      clueId: c.clueId,
    };
  });

  return {
    id: spec.id,
    name: spec.name,
    zoneId: spec.zoneId,
    style: spec.style,
    footprintX: spec.footprintX,
    footprintY: spec.footprintY,
    footprintW: spec.footprintW,
    footprintH: spec.footprintH,
    exteriorDoorX: spec.exteriorDoorX,
    exteriorDoorY: spec.exteriorDoorY,
    width,
    height,
    spawnX: exitX + 0.5,
    spawnY: height - 2.2,
    exitX,
    exitY,
    tiles,
    containers,
    hasGenerator: spec.hasGenerator,
    generatorFixed: false,
    secretNote: spec.secretNote,
  };
}

export function buildAllInteriors(): Record<string, BuildingInterior> {
  const interiors: Record<string, BuildingInterior> = {};
  for (const bp of BUILDING_BLUEPRINTS) {
    interiors[bp.id] = buildBuildingInterior(bp);
  }
  return interiors;
}

function getApronTerrain(style: BuildingStyle): TileTerrain {
  if (style === 'suburban' || style === 'brick') return 'sidewalk';
  if (style === 'gas') return 'asphalt';
  if (style === 'barn') return 'dirt';
  return 'concrete';
}

function computeBaseTile(seed: number, x: number, y: number, nearbyBuildings: InteriorBlueprint[]): TileData {
  // Check exact multi-tile building footprint & apron
  for (const bp of nearbyBuildings) {
    const { footprintX: fx, footprintY: fy, footprintW: fw, footprintH: fh, style } = bp;
    const apron = getApronTerrain(style);
    if (x >= fx && x < fx + fw && y >= fy && y < fy + fh) {
      const isDoor = x === bp.exteriorDoorX && y === bp.exteriorDoorY;
      const isOuter = x === fx || x === fx + fw - 1 || y === fy || y === fy + fh - 1;
      return {
        x,
        y,
        terrain: apron,
        zoneId: bp.zoneId,
        prop: isDoor ? 'door' : isOuter ? (`bldg_${style}` as PropType) : 'bldg_roof',
        walkable: false,
        radiation: bp.zoneId === 'laboratorio_b' ? 30 : 0,
        corpseDensity: 0,
        looted: false,
        doorBuildingId: isDoor ? bp.id : undefined,
        buildingStyle: style,
      };
    }
    // Immediate porch / apron strip around building
    if (x >= fx - 1 && x <= fx + fw && y >= fy - 1 && y <= fy + fh + 1) {
      const isPorch = x === bp.exteriorDoorX && y === bp.exteriorDoorY + 1;
      const isStreetFrontage = y >= fy + fh && y <= fy + fh + 1;
      if (isPorch || isStreetFrontage) {
        return {
          x,
          y,
          terrain: apron,
          zoneId: bp.zoneId,
          prop: 'none',
          walkable: true,
          radiation: 0,
          corpseDensity: 0,
          looted: false,
        };
      }
    }
  }

  const r = hash2D(seed, x, y);
  const dxCenter = Math.abs(x - MAP_CENTER);
  const dyCenter = Math.abs(y - MAP_CENTER);
  const chebyshev = dxCenter > dyCenter ? dxCenter : dyCenter;
  const edgeMetric = chebyshev * 0.65 + Math.sqrt(dxCenter * dxCenter + dyCenter * dyCenter) * 0.35;
  let perimeterRad = 0;
  if (edgeMetric >= DESERT_START_RADIUS) {
    if (edgeMetric < DESERT_RAD_RADIUS) {
      perimeterRad = Math.round(
        ((edgeMetric - DESERT_START_RADIUS) / (DESERT_RAD_RADIUS - DESERT_START_RADIUS)) * 28
      );
    } else if (edgeMetric < LETHAL_EDGE_RADIUS) {
      perimeterRad = Math.round(
        28 + ((edgeMetric - DESERT_RAD_RADIUS) / (LETHAL_EDGE_RADIUS - DESERT_RAD_RADIUS)) * 52
      );
    } else {
      perimeterRad = Math.round(80 + Math.min(60, (edgeMetric - LETHAL_EDGE_RADIUS) * 0.06));
    }
  }

  let zoneId: ZoneId = 'bosque';
  let minD2 = Infinity;
  for (let i = 0; i < ZONE_DEFINITIONS.length - 1; i++) {
    const z = ZONE_DEFINITIONS[i];
    const dx = x - z.x;
    const dy = y - z.y;
    const d2 = dx * dx + dy * dy;
    if (d2 <= z.radiusSq && d2 < minD2) {
      minD2 = d2;
      zoneId = z.id;
    }
  }

  let terrain: TileTerrain = 'grass';
  let prop: PropType = 'none';
  let walkable = true;
  let radiation = perimeterRad;
  let corpseDensity = 0;

  // Regional Arterial Highways (extending endlessly, degrading in far desert)
  const onHighwayH =
    Math.abs(y - 1740) <= 2 || Math.abs(y - 2000) <= 2 || Math.abs(y - 2260) <= 2;
  const onHighwayV =
    Math.abs(x - 1740) <= 2 || Math.abs(x - 2000) <= 2 || Math.abs(x - 2260) <= 2;

  // Río Negro winding horizontally around y = 2150 with bridges on every V highway
  const riverCenter = Math.round(2150 + Math.sin(x * 0.012) * 10);
  const inRiver = Math.abs(y - riverCenter) <= 3 && edgeMetric < DESERT_RAD_RADIUS;

  // Town secondary street grids
  const inCiudad = x >= 1696 && x <= 1782 && y >= 1712 && y <= 1776;
  const onCiudadStreet =
    inCiudad &&
    (Math.abs(x - 1716) <= 1 ||
      Math.abs(x - 1764) <= 1 ||
      Math.abs(y - 1722) <= 1 ||
      Math.abs(y - 1762) <= 1);
  const onCiudadSidewalk =
    inCiudad &&
    !onHighwayH &&
    !onHighwayV &&
    !onCiudadStreet &&
    (y === 1737 || y === 1744 || y === 1756 || x === 1736 || x === 1744);

  const inPueblo = x >= 1714 && x <= 1776 && y >= 1982 && y <= 2026;
  const onPuebloStreet = inPueblo && (y === 1989 || y === 2018);
  const onPuebloSidewalk =
    inPueblo &&
    !onHighwayH &&
    !onHighwayV &&
    !onPuebloStreet &&
    (y === 2003 || y === 2013 || x === 1738 || x === 1743);

  // Airport Runway (Aeropuerto Ala Rota at 2260, 2000)
  const onAirportRunway = x >= 2208 && x <= 2312 && y >= 1976 && y <= 1984;
  const onAirportApron = x >= 2238 && x <= 2284 && y >= 1985 && y <= 2012;

  // Shooting Ranges ("Campos de Tiro")
  const inCivRange = x >= 2020 && x <= 2038 && y >= 1994 && y <= 2001;
  const inMilRange = x >= 2266 && x <= 2284 && y >= 1732 && y <= 1739;

  if (inRiver) {
    if (onHighwayV) {
      terrain = 'bridge';
      walkable = true;
    } else {
      terrain = 'water';
      walkable = false;
    }
  } else if (onAirportRunway) {
    terrain = 'runway';
  } else if (
    (onHighwayH || onHighwayV) &&
    (edgeMetric < DESERT_RAD_RADIUS || r > 0.25)
  ) {
    terrain = edgeMetric >= DESERT_RAD_RADIUS && r < 0.22 ? 'desert' : 'road';
    if (zoneId === 'ciudad' && r < 0.014) {
      prop = 'car_wreck';
      walkable = false;
    } else if (edgeMetric >= DESERT_START_RADIUS && r < 0.008) {
      prop = 'car_wreck';
      walkable = false;
    }
  } else if (onCiudadStreet || onPuebloStreet) {
    terrain = 'road';
  } else if (onCiudadSidewalk || onPuebloSidewalk) {
    terrain = 'sidewalk';
  } else if (inCivRange || inMilRange) {
    terrain = 'concrete';
    const targetX = inCivRange ? 2036 : 2282;
    const benchX = inCivRange ? 2024 : 2270;
    const laneRow = y % 2 === 0;
    if (x === targetX && laneRow) {
      prop = 'shooting_target';
      walkable = false;
    } else if (x === benchX && laneRow) {
      prop = 'barricade';
      walkable = false;
    }
  } else if (onAirportApron) {
    terrain = 'asphalt';
    if (x === 2257 && y === 1994) {
      prop = 'antenna';
      walkable = false;
    }
  } else if (zoneId === 'ciudad') {
    terrain = r < 0.78 ? 'asphalt' : 'rubble';
    corpseDensity = r < 0.25 ? 35 : 12;
    if ((x === 1706 || x === 1710) && y === 1736) {
      prop = 'gas_pump';
      walkable = false;
    } else if (r < 0.022) {
      prop = 'car_wreck';
      walkable = false;
    } else if (r < 0.015) {
      prop = 'corpse';
    }
  } else if (zoneId === 'hospital') {
    terrain = Math.abs(x - 2002) <= 22 && Math.abs(y - 1738) <= 16 ? 'concrete' : 'grass';
    corpseDensity = 22;
    if (Math.abs(x - 2002) === 23 && Math.abs(y - 1738) <= 16 && Math.abs(y - 1740) > 2) {
      prop = 'fence';
      walkable = false;
    }
  } else if (zoneId === 'militar') {
    terrain = Math.abs(x - 2264) <= 22 && Math.abs(y - 1736) <= 18 ? 'concrete' : 'dirt';
    const isFenceX = Math.abs(x - 2264) === 22 && Math.abs(y - 1736) <= 18;
    const isFenceY = Math.abs(y - 1736) === 18 && Math.abs(x - 2264) <= 22;
    if ((isFenceX || isFenceY) && Math.abs(x - 2260) > 3 && Math.abs(y - 1740) > 3) {
      prop = (x + y) % 5 === 0 ? 'barricade' : 'fence';
      walkable = false;
    } else if (x === 2263 && y === 1730) {
      prop = 'antenna';
      walkable = false;
    }
  } else if (zoneId === 'pueblo') {
    terrain = r < 0.16 ? 'dirt' : 'grass';
    if (r < 0.025) {
      prop = 'tree';
      walkable = false;
    }
  } else if (zoneId === 'gasolinera') {
    terrain = Math.abs(x - 2004) <= 20 && Math.abs(y - 1996) <= 14 ? 'asphalt' : 'dirt';
    if ((x === 1991 || x === 1994) && y === 1994) {
      prop = 'gas_pump';
      walkable = false;
    }
  } else if (zoneId === 'rural') {
    const inCropField = x >= 1710 && x <= 1726 && y >= 2252 && y <= 2266;
    terrain = inCropField ? 'crop' : r < 0.25 ? 'dirt' : 'grass';
    if (!inCropField && r < 0.024) {
      prop = 'tree';
      walkable = false;
    }
  } else if (zoneId === 'presa') {
    if (y >= 2147 && x >= 1982 && x <= 2018 && !onHighwayV) {
      terrain = 'water';
      walkable = false;
    } else {
      terrain = 'concrete';
      if ((x === 1996 || x === 2004) && y === 2144) {
        prop = 'barricade';
        walkable = false;
      }
    }
  } else if (zoneId === 'laboratorio_a' || zoneId === 'laboratorio_b') {
    const cy = zoneId === 'laboratorio_a' ? 2144 : 2304;
    const inPad = Math.abs(x - 2258) <= 14 && Math.abs(y - cy) <= 12;
    terrain =
      zoneId === 'laboratorio_b' && r < 0.28
        ? 'radiation'
        : inPad
          ? 'lab_floor'
          : 'concrete';
    radiation = Math.max(radiation, zoneId === 'laboratorio_b' ? 52 : 20);
  } else if (zoneId === 'nido') {
    terrain = r < 0.45 ? 'radiation' : 'rubble';
    radiation = Math.max(radiation, 28);
    corpseDensity = 55;
    if (r < 0.065) {
      prop = 'nest_pod';
      walkable = false;
    }
  } else {
    // Between-town roadsides, rural stops, and escalating desert perimeter
    if ((x === 1868 || x === 1871) && y === 1734) {
      prop = 'gas_pump';
      walkable = false;
    } else if (edgeMetric >= DESERT_RAD_RADIUS) {
      terrain = r < (edgeMetric > LETHAL_EDGE_RADIUS ? 0.34 : 0.14) ? 'radiation' : 'desert';
      if (r > 0.985) {
        prop = 'cactus';
        walkable = false;
      } else if (r > 0.981 && r <= 0.985) {
        prop = 'car_wreck';
        walkable = false;
      }
    } else if (edgeMetric >= DESERT_START_RADIUS) {
      const aridRatio = (edgeMetric - DESERT_START_RADIUS) / (DESERT_RAD_RADIUS - DESERT_START_RADIUS);
      terrain = r < aridRatio ? 'desert' : 'dirt';
      if (r > 0.975) {
        prop = aridRatio > 0.45 ? 'cactus' : 'pine';
        walkable = false;
      }
    } else {
      // Countryside + occasional procedural roadside pullouts ("algo en medio")
      const nearAnyRoad =
        Math.abs(y - 1740) <= 6 ||
        Math.abs(y - 2000) <= 6 ||
        Math.abs(y - 2260) <= 6 ||
        Math.abs(x - 1740) <= 6 ||
        Math.abs(x - 2000) <= 6 ||
        Math.abs(x - 2260) <= 6;
      if (nearAnyRoad && ((x % 130 >= 4 && x % 130 <= 10) || (y % 130 >= 4 && y % 130 <= 10))) {
        terrain = 'asphalt';
        if ((x % 130 === 7 && Math.abs(y - 2000) === 4) || (y % 130 === 7 && Math.abs(x - 2000) === 4)) {
          prop = 'car_wreck';
          walkable = false;
        }
      } else {
        terrain = r < 0.84 ? 'grass' : 'dirt';
        if (r < 0.095) {
          prop = r < 0.058 ? 'pine' : 'tree';
          walkable = false;
        }
      }
    }
  }

  return {
    x,
    y,
    terrain,
    zoneId,
    prop,
    walkable,
    radiation,
    corpseDensity,
    looted: false,
  };
}

const CHUNK_REV_MAP = new WeakMap<TileData[], number>();
const MUTATED_CHUNK_KEYS_BY_WORLD = new WeakMap<WorldState, Set<number>>();

function getMutatedChunkKeys(world: WorldState): Set<number> {
  let set = MUTATED_CHUNK_KEYS_BY_WORLD.get(world);
  if (!set) {
    set = new Set<number>();
    const muts = world.tileMutations;
    for (const k in muts) {
      const comma = k.indexOf(',');
      if (comma <= 0) continue;
      const wx = Number(k.slice(0, comma));
      const wy = Number(k.slice(comma + 1));
      set.add(chunkKeyNum(wx >> CHUNK_SHIFT, wy >> CHUNK_SHIFT));
    }
    MUTATED_CHUNK_KEYS_BY_WORLD.set(world, set);
  }
  return set;
}

export function getChunkRevision(chunk: TileData[]): number {
  return CHUNK_REV_MAP.get(chunk) ?? 0;
}

let lastChunkWorld: WorldState | null = null;
let lastChunkKey = -1;
let lastChunkTiles: TileData[] | null = null;

function getOrGenerateChunk(world: WorldState, cx: number, cy: number, key: number): TileData[] {
  const existing = world.chunkCache.get(key);
  if (existing) {
    // Refresh LRU order only on chunk transitions (fast-path skips this on intra-chunk reads)
    world.chunkCache.delete(key);
    world.chunkCache.set(key, existing);
    lastChunkWorld = world;
    lastChunkKey = key;
    lastChunkTiles = existing;
    return existing;
  }

  const nearbyBuildings = CHUNK_BUILDING_INDEX.get(key) ?? [];
  const tiles: TileData[] = new Array(CHUNK_SIZE * CHUNK_SIZE);
  const startX = cx * CHUNK_SIZE;
  const startY = cy * CHUNK_SIZE;
  const hasMutations = getMutatedChunkKeys(world).has(key);

  for (let ly = 0; ly < CHUNK_SIZE; ly++) {
    const wy = startY + ly;
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const wx = startX + lx;
      const tile = computeBaseTile(world.seed, wx, wy, nearbyBuildings);
      if (hasMutations) {
        const mut = world.tileMutations[`${wx},${wy}`];
        if (mut) {
          if (mut.terrain !== undefined) tile.terrain = mut.terrain;
          if (mut.prop !== undefined) tile.prop = mut.prop;
          if (mut.walkable !== undefined) tile.walkable = mut.walkable;
          if (mut.looted !== undefined) tile.looted = mut.looted;
          if (mut.containerId !== undefined) tile.containerId = mut.containerId;
        }
      }
      tiles[ly * CHUNK_SIZE + lx] = tile;
    }
  }

  CHUNK_REV_MAP.set(tiles, 1);
  world.chunkCache.set(key, tiles);
  if (world.chunkCache.size > MAX_CACHED_CHUNKS) {
    const oldestKey = world.chunkCache.keys().next().value;
    if (oldestKey !== undefined) {
      world.chunkCache.delete(oldestKey);
      if (lastChunkWorld === world && lastChunkKey === oldestKey) {
        lastChunkTiles = null;
      }
    }
  }
  lastChunkWorld = world;
  lastChunkKey = key;
  lastChunkTiles = tiles;
  return tiles;
}

export function getChunkAtCoords(world: WorldState, cx: number, cy: number): TileData[] {
  const key = (cx + 32768) * 65536 + (cy + 32768);
  if (lastChunkWorld === world && lastChunkKey === key && lastChunkTiles !== null) {
    return lastChunkTiles;
  }
  return getOrGenerateChunk(world, cx, cy, key);
}

export function getExteriorTile(world: WorldState, tx: number, ty: number): TileData {
  const ix = Math.floor(tx);
  const iy = Math.floor(ty);
  const cx = ix >> CHUNK_SHIFT;
  const cy = iy >> CHUNK_SHIFT;
  const key = (cx + 32768) * 65536 + (cy + 32768);
  const chunk =
    lastChunkWorld === world && lastChunkKey === key && lastChunkTiles !== null
      ? lastChunkTiles
      : getOrGenerateChunk(world, cx, cy, key);
  const lx = ix - (cx << CHUNK_SHIFT);
  const ly = iy - (cy << CHUNK_SHIFT);
  return chunk[ly * CHUNK_SIZE + lx];
}

export function mutateExteriorTile(
  world: WorldState,
  tx: number,
  ty: number,
  patch: TileMutation
): void {
  const ix = Math.floor(tx);
  const iy = Math.floor(ty);
  const key = `${ix},${iy}`;
  const prev = world.tileMutations[key] ?? {};
  world.tileMutations[key] = { ...prev, ...patch };

  const cx = ix >> CHUNK_SHIFT;
  const cy = iy >> CHUNK_SHIFT;
  const numKey = chunkKeyNum(cx, cy);
  getMutatedChunkKeys(world).add(numKey);

  const chunk = world.chunkCache.get(numKey);
  if (chunk) {
    const lx = ix - (cx << CHUNK_SHIFT);
    const ly = iy - (cy << CHUNK_SHIFT);
    const tile = chunk[ly * CHUNK_SIZE + lx];
    if (tile) {
      if (patch.terrain !== undefined) tile.terrain = patch.terrain;
      if (patch.prop !== undefined) tile.prop = patch.prop;
      if (patch.walkable !== undefined) tile.walkable = patch.walkable;
      if (patch.looted !== undefined) tile.looted = patch.looted;
      if (patch.containerId !== undefined) tile.containerId = patch.containerId;
      CHUNK_REV_MAP.set(chunk, (CHUNK_REV_MAP.get(chunk) ?? 1) + 1);
    }
  }
}

export function clearExteriorAreaWalkable(
  world: WorldState,
  cx: number,
  cy: number,
  radius: number
): void {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const tx = cx + dx;
      const ty = cy + dy;
      const tile = getExteriorTile(world, tx, ty);
      if (
        tile.prop !== 'legacy_grave' &&
        tile.prop !== 'campfire' &&
        tile.prop !== 'door' &&
        !tile.prop.startsWith('bldg_')
      ) {
        mutateExteriorTile(world, tx, ty, {
          prop: 'none',
          walkable: true,
          terrain: tile.terrain === 'water' ? 'road' : undefined,
        });
      }
    }
  }
}

/**
 * Physically builds fortifications, campfires, crops, and radio antennas onto
 * the map around an existing building claimed by NPCs or settlers.
 */
export function fortifyBuildingPerimeter(
  world: WorldState,
  buildingId: string,
  level: number,
  faction?: FactionId
): void {
  const interior = world.interiors[buildingId];
  if (!interior) return;
  const { footprintX: fx, footprintY: fy, footprintW: fw, footprintH: fh } = interior;

  const canBuildAt = (tx: number, ty: number) => {
    if (
      Math.abs(tx - interior.exteriorDoorX) <= 1 &&
      ty >= interior.exteriorDoorY &&
      ty <= interior.exteriorDoorY + 3
    ) {
      return false; // Always preserve entrance corridor
    }
    if (START_LOCATIONS.some((loc) => Math.hypot(tx - loc.spawnX, ty - loc.spawnY) < 3.5)) {
      return false;
    }
    const existing = getExteriorTile(world, tx, ty);
    return existing.walkable && existing.prop === 'none' && existing.terrain !== 'water';
  };

  // Level 1: Campfire + entrance barricades
  if (level >= 1) {
    const campX = interior.exteriorDoorX + 2;
    const campY = interior.exteriorDoorY + 2;
    if (canBuildAt(campX, campY)) {
      mutateExteriorTile(world, campX, campY, { prop: 'campfire', walkable: false });
    }
    const barPositions = [
      [fx - 2, fy + fh + 2],
      [fx + fw + 1, fy + fh + 2],
      [fx - 2, fy - 2],
      [fx + fw + 1, fy - 2],
    ];
    for (const [bx, by] of barPositions) {
      if (canBuildAt(bx, by)) {
        mutateExteriorTile(world, bx, by, { prop: 'barricade', walkable: false });
      }
    }
  }

  // Level 2: Perimeter fence posts on West & East flanks
  if (level >= 2) {
    for (let y = fy - 2; y <= fy + fh + 1; y += 2) {
      if (canBuildAt(fx - 2, y)) {
        mutateExteriorTile(world, fx - 2, y, { prop: 'fence', walkable: false });
      }
      if (canBuildAt(fx + fw + 1, y)) {
        mutateExteriorTile(world, fx + fw + 1, y, { prop: 'fence', walkable: false });
      }
    }
  }

  // Level 3: Rear fence + farm crops beside the base
  if (level >= 3) {
    for (let x = fx - 1; x <= fx + fw; x += 2) {
      if (canBuildAt(x, fy - 2)) {
        mutateExteriorTile(world, x, fy - 2, { prop: 'fence', walkable: false });
      }
    }
    for (let cy = fy; cy <= fy + 2; cy++) {
      for (let cx = fx - 4; cx <= fx - 3; cx++) {
        if (canBuildAt(cx, cy)) {
          mutateExteriorTile(world, cx, cy, { terrain: 'crop', walkable: true });
        }
      }
    }
  }

  // Level 4: Radio antenna & reinforced checkpoint
  if (level >= 4) {
    const antX = fx + fw + 2;
    const antY = fy;
    if (canBuildAt(antX, antY)) {
      mutateExteriorTile(world, antX, antY, { prop: 'antenna', walkable: false });
    }
    if (faction === 'militares' || faction === 'cientificos') {
      const bX = interior.exteriorDoorX - 2;
      const bY = interior.exteriorDoorY + 2;
      if (canBuildAt(bX, bY)) {
        mutateExteriorTile(world, bX, bY, { prop: 'barricade', walkable: false });
      }
    }
  }
}
