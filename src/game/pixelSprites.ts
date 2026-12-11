import type {
  BuildingStyle,
  EnemyArchetype,
  FactionId,
  PropType,
  TileTerrain,
  VehicleKind,
} from './types';

export const TILE_W = 64;
export const TILE_H = 32;

const spriteCache = new Map<string, HTMLCanvasElement>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function getTileSprite(terrain: TileTerrain, variant: number): HTMLCanvasElement {
  const key = `tile_${terrain}_${variant % 3}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(TILE_W, TILE_H + 8);
  const palettes: Record<TileTerrain, { top: string; shade: string; edge: string; speck: string }> = {
    grass: { top: '#3c4d34', shade: '#31402a', edge: '#242f1f', speck: '#4e6341' },
    asphalt: { top: '#2c3033', shade: '#24272a', edge: '#181a1c', speck: '#3b4045' },
    road: { top: '#373a3c', shade: '#2c2f31', edge: '#1b1d1f', speck: '#64665c' },
    runway: { top: '#232629', shade: '#1c1e21', edge: '#121315', speck: '#363b40' },
    sidewalk: { top: '#7c7e76', shade: '#64665f', edge: '#464843', speck: '#94968d' },
    dirt: { top: '#534535', shade: '#443729', edge: '#2e241b', speck: '#655440' },
    desert: { top: '#8c754c', shade: '#735f3c', edge: '#4f4027', speck: '#a88f60' },
    concrete: { top: '#5a5d58', shade: '#4a4d49', edge: '#333632', speck: '#6c706a' },
    water: { top: '#244759', shade: '#1c3847', edge: '#132631', speck: '#39687f' },
    bridge: { top: '#686b66', shade: '#4c4e4a', edge: '#323430', speck: '#8d8b7d' },
    lab_floor: { top: '#435459', shade: '#354448', edge: '#222d30', speck: '#617a82' },
    rubble: { top: '#47423c', shade: '#39342f', edge: '#24201d', speck: '#665e53' },
    radiation: { top: '#3e4c26', shade: '#2f3a1c', edge: '#1f2812', speck: '#89a832' },
    crop: { top: '#4b572d', shade: '#3a4521', edge: '#272f16', speck: '#7b8a42' },
    wood_floor: { top: '#634932', shade: '#4f3926', edge: '#362619', speck: '#78593d' },
    tile_floor: { top: '#6c7370', shade: '#585e5b', edge: '#3c403e', speck: '#858d8a' },
  };
  const pal = palettes[terrain];

  ctx.beginPath();
  ctx.moveTo(TILE_W / 2, 0);
  ctx.lineTo(TILE_W, TILE_H / 2);
  ctx.lineTo(TILE_W / 2, TILE_H);
  ctx.lineTo(0, TILE_H / 2);
  ctx.closePath();
  ctx.fillStyle = pal.top;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, TILE_H / 2);
  ctx.lineTo(TILE_W / 2, TILE_H);
  ctx.lineTo(TILE_W / 2, TILE_H + 6);
  ctx.lineTo(0, TILE_H / 2 + 6);
  ctx.closePath();
  ctx.fillStyle = pal.shade;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(TILE_W, TILE_H / 2);
  ctx.lineTo(TILE_W / 2, TILE_H);
  ctx.lineTo(TILE_W / 2, TILE_H + 6);
  ctx.lineTo(TILE_W, TILE_H / 2 + 6);
  ctx.closePath();
  ctx.fillStyle = pal.edge;
  ctx.fill();

  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(TILE_W / 2, 0);
  ctx.lineTo(TILE_W, TILE_H / 2);
  ctx.lineTo(TILE_W / 2, TILE_H);
  ctx.lineTo(0, TILE_H / 2);
  ctx.closePath();
  ctx.stroke();

  const v = variant % 3;
  px(ctx, 26 + v * 3, 10, 2, 2, pal.speck);
  px(ctx, 36 - v * 4, 18, 2, 2, pal.speck);
  if (terrain === 'road') {
    px(ctx, 20 + v * 5, 15, 3, 1, '#484c4f');
  } else if (terrain === 'runway') {
    if (v === 0) {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(22, 11);
      ctx.lineTo(42, 21);
      ctx.stroke();
    } else {
      px(ctx, 18 + v * 6, 15, 3, 1, '#475569');
    }
  } else if (terrain === 'desert') {
    px(ctx, 22 + v * 4, 14, 4, 1, '#b89f6d');
    px(ctx, 36 - v * 3, 20, 3, 1, '#635131');
  } else if (terrain === 'sidewalk') {
    ctx.strokeStyle = 'rgba(30,32,30,0.35)';
    ctx.beginPath();
    ctx.moveTo(16, 8);
    ctx.lineTo(48, 24);
    ctx.stroke();
  } else if (terrain === 'bridge') {
    px(ctx, 29, 14, 6, 2, '#d4a34a');
    px(ctx, 10, 12, 4, 3, '#94a3b8');
    px(ctx, 50, 12, 4, 3, '#94a3b8');
  } else if (terrain === 'crop') {
    for (let i = 0; i < 4; i++) {
      px(ctx, 20 + i * 6, 12 + (i % 2) * 4, 3, 2, '#8b9c46');
    }
  } else if (terrain === 'radiation') {
    px(ctx, 28, 13, 3, 2, '#a3e635');
    px(ctx, 34, 19, 2, 2, '#bef264');
  } else if (terrain === 'wood_floor') {
    px(ctx, 18, 15, 24, 1, pal.shade);
    px(ctx, 22, 20, 20, 1, pal.shade);
  } else if (terrain === 'tile_floor') {
    px(ctx, 26, 12, 12, 1, '#585e5b');
    px(ctx, 26, 18, 12, 1, '#585e5b');
  }

  spriteCache.set(key, c);
  return c;
}

const STYLE_PALETTES: Record<
  BuildingStyle,
  { wallL: string; wallR: string; roof: string; roofShade: string; trim: string }
> = {
  suburban: {
    wallL: '#b8aa92',
    wallR: '#948671',
    roof: '#5c4134',
    roofShade: '#4a3328',
    trim: '#dfd8c8',
  },
  brick: {
    wallL: '#8a4f3d',
    wallR: '#6b3b2d',
    roof: '#4b4e50',
    roofShade: '#3d4042',
    trim: '#bfb7a6',
  },
  hospital: {
    wallL: '#c2c9c6',
    wallR: '#9ca4a1',
    roof: '#7d8582',
    roofShade: '#69706d',
    trim: '#b91c1c',
  },
  military: {
    wallL: '#596352',
    wallR: '#444c3f',
    roof: '#495244',
    roofShade: '#3a4236',
    trim: '#8d9685',
  },
  barn: {
    wallL: '#91382c',
    wallR: '#6e281f',
    roof: '#594b3e',
    roofShade: '#473b31',
    trim: '#d6ccb8',
  },
  lab: {
    wallL: '#637a82',
    wallR: '#4a5c63',
    roof: '#3a484d',
    roofShade: '#2e3a3e',
    trim: '#67e8f9',
  },
  gas: {
    wallL: '#b8b09c',
    wallR: '#8f8876',
    roof: '#9c362a',
    roofShade: '#7a281f',
    trim: '#d4a34a',
  },
  police: {
    wallL: '#636f7d',
    wallR: '#4b5561',
    roof: '#3a424c',
    roofShade: '#2d343c',
    trim: '#3b82f6',
  },
  gunstore: {
    wallL: '#6e5849',
    wallR: '#524034',
    roof: '#3b3734',
    roofShade: '#2b2825',
    trim: '#dc2626',
  },
  airport: {
    wallL: '#8a99a8',
    wallR: '#687785',
    roof: '#4b5563',
    roofShade: '#374151',
    trim: '#38bdf8',
  },
  warehouse: {
    wallL: '#5c6369',
    wallR: '#444a4f',
    roof: '#40454a',
    roofShade: '#313538',
    trim: '#d97706',
  },
};

function drawIsoBlock(
  ctx: CanvasRenderingContext2D,
  wallL: string,
  wallR: string,
  roof: string,
  wallH = 26
): void {
  // Exact isometric tile footprint: (32,38)->(64,54)->(32,70)->(0,54)
  const baseTopY = 38;
  const baseMidY = 54;
  const baseBotY = 70;
  const topY = baseTopY - wallH;
  const midY = baseMidY - wallH;
  const botY = baseBotY - wallH;

  // Left wall
  ctx.fillStyle = wallL;
  ctx.beginPath();
  ctx.moveTo(0, midY);
  ctx.lineTo(32, botY);
  ctx.lineTo(32, baseBotY);
  ctx.lineTo(0, baseMidY);
  ctx.closePath();
  ctx.fill();

  // Right wall
  ctx.fillStyle = wallR;
  ctx.beginPath();
  ctx.moveTo(64, midY);
  ctx.lineTo(32, botY);
  ctx.lineTo(32, baseBotY);
  ctx.lineTo(64, baseMidY);
  ctx.closePath();
  ctx.fill();

  // Roof diamond with 1px matching stroke to prevent subpixel gaps between adjacent tiles
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(32, topY);
  ctx.lineTo(64, midY);
  ctx.lineTo(32, botY);
  ctx.lineTo(0, midY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = roof;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Subtle architectural edge seams along front wall corners
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, midY);
  ctx.lineTo(32, botY);
  ctx.lineTo(64, midY);
  ctx.stroke();
}

function drawIsoLeftQuad(
  ctx: CanvasRenderingContext2D,
  x: number,
  yTopAtX: number,
  w: number,
  h: number,
  color: string
): void {
  const dy = w * 0.5;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, yTopAtX);
  ctx.lineTo(x + w, yTopAtX + dy);
  ctx.lineTo(x + w, yTopAtX + dy + h);
  ctx.lineTo(x, yTopAtX + h);
  ctx.closePath();
  ctx.fill();
}

function drawIsoRightQuad(
  ctx: CanvasRenderingContext2D,
  x: number,
  yTopAtX: number,
  w: number,
  h: number,
  color: string
): void {
  const dy = w * 0.5;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, yTopAtX);
  ctx.lineTo(x + w, yTopAtX - dy);
  ctx.lineTo(x + w, yTopAtX - dy + h);
  ctx.lineTo(x, yTopAtX + h);
  ctx.closePath();
  ctx.fill();
}

export function getPropSprite(
  prop: PropType,
  looted = false,
  buildingStyle?: BuildingStyle
): HTMLCanvasElement | null {
  if (prop === 'none') return null;
  const styleKey = buildingStyle ?? 'suburban';
  const key = `prop_${prop}_${looted ? '1' : '0'}_${styleKey}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(64, 72);

  if (
    prop === 'bldg_suburban' ||
    prop === 'bldg_brick' ||
    prop === 'bldg_hospital' ||
    prop === 'bldg_military' ||
    prop === 'bldg_barn' ||
    prop === 'bldg_lab' ||
    prop === 'bldg_gas' ||
    prop === 'bldg_police' ||
    prop === 'bldg_gunstore' ||
    prop === 'bldg_airport' ||
    prop === 'bldg_warehouse'
  ) {
    const st = prop.replace('bldg_', '') as BuildingStyle;
    const pal = STYLE_PALETTES[st];
    drawIsoBlock(ctx, pal.wallL, pal.wallR, pal.roof, 26);

    // Cornice trim along roof edge
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 28);
    ctx.lineTo(32, 44);
    ctx.lineTo(64, 28);
    ctx.stroke();

    if (st === 'warehouse') {
      // Corrugated steel vertical siding ribs
      for (let rx = 6; rx < 28; rx += 5) {
        drawIsoLeftQuad(ctx, rx, 31 + rx * 0.5, 1.5, 22, '#3a4045');
      }
      for (let rx = 36; rx < 58; rx += 5) {
        drawIsoRightQuad(ctx, rx, 59 - (rx - 32) * 0.5, 1.5, 22, '#2d3236');
      }
      drawIsoLeftQuad(ctx, 2, 34, 28, 3, pal.trim);
      drawIsoRightQuad(ctx, 34, 48, 28, 3, pal.trim);
    } else if (st === 'airport') {
      // Panoramic aviation glass curtain walls
      drawIsoLeftQuad(ctx, 4, 37, 24, 13, '#1e293b');
      drawIsoLeftQuad(ctx, 5, 38, 22, 11, '#38bdf8');
      drawIsoLeftQuad(ctx, 6, 39, 9, 4, '#bae6fd');
      drawIsoRightQuad(ctx, 36, 49, 24, 13, '#1e293b');
      drawIsoRightQuad(ctx, 37, 49, 22, 11, '#0284c7');
      drawIsoRightQuad(ctx, 39, 48, 8, 4, '#7dd3fc');
    } else {
      // Isometric parallelogram windows following exact 2:1 facade slope
      const glass =
        st === 'lab'
          ? '#2c6475'
          : st === 'gunstore'
            ? '#334155'
            : st === 'police'
              ? '#1e3a5f'
              : '#2a3844';
      const glassLit =
        st === 'lab'
          ? '#67e8f9'
          : st === 'gunstore'
            ? '#d4a34a'
            : st === 'police'
              ? '#60a5fa'
              : '#4a6073';

      drawIsoLeftQuad(ctx, 10, 41, 12, 10, '#1a1e22');
      drawIsoLeftQuad(ctx, 11, 42.5, 10, 7, glass);
      drawIsoLeftQuad(ctx, 12, 43.5, 4, 3, glassLit);
      drawIsoLeftQuad(ctx, 9, 51, 14, 2, pal.trim);

      drawIsoRightQuad(ctx, 42, 47, 12, 10, '#1a1e22');
      drawIsoRightQuad(ctx, 43, 47.5, 10, 7, glass);
      drawIsoRightQuad(ctx, 44, 48, 4, 3, glassLit);
      drawIsoRightQuad(ctx, 41, 57, 14, 2, pal.trim);

      if (st === 'police') {
        drawIsoLeftQuad(ctx, 14, 43, 1.5, 7, '#cbd5e1');
        drawIsoLeftQuad(ctx, 18, 45, 1.5, 7, '#cbd5e1');
        drawIsoLeftQuad(ctx, 3, 35, 26, 2.5, '#2563eb');
        drawIsoRightQuad(ctx, 35, 48, 26, 2.5, '#1d4ed8');
      } else if (st === 'gunstore') {
        drawIsoLeftQuad(ctx, 4, 35, 24, 4, '#991b1b');
        drawIsoLeftQuad(ctx, 6, 36.5, 20, 1.5, '#d4a34a');
      }
    }

    if (st === 'hospital') {
      px(ctx, 29, 24, 6, 2, '#b91c1c');
      px(ctx, 31, 22, 2, 6, '#b91c1c');
    } else if (st === 'barn') {
      drawIsoLeftQuad(ctx, 8, 39, 16, 2, '#d6ccb8');
      drawIsoRightQuad(ctx, 40, 47, 16, 2, '#d6ccb8');
    }
  } else if (prop === 'bldg_roof') {
    const pal = STYLE_PALETTES[styleKey];
    drawIsoBlock(ctx, pal.wallL, pal.wallR, pal.roof, 26);
    // Subtle dark shingle/membrane texture without grid seams or repeating vents
    px(ctx, 29, 25, 6, 2, pal.roofShade);
    px(ctx, 24, 28, 4, 1, pal.roofShade);
  } else if (prop === 'door') {
    const pal = STYLE_PALETTES[buildingStyle ?? 'suburban'];
    drawIsoBlock(ctx, pal.wallL, pal.wallR, pal.roof, 26);

    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 28);
    ctx.lineTo(32, 44);
    ctx.lineTo(64, 28);
    ctx.stroke();

    // True isometric entrance doorway on South-West wall + warm lit porch lamp
    drawIsoLeftQuad(ctx, 10, 40, 12, 19, '#1f1610');
    drawIsoLeftQuad(ctx, 11, 41.5, 10, 17, '#5c3f26');
    drawIsoLeftQuad(ctx, 18, 51, 2, 2, '#fbbf24');
    drawIsoLeftQuad(ctx, 9, 37, 14, 2.5, '#fbbf24');

    // Warm lit window beside door on South-East wall
    drawIsoRightQuad(ctx, 42, 47, 11, 9, '#1f1610');
    drawIsoRightQuad(ctx, 43, 47.5, 9, 7, '#f59e0b');
    drawIsoRightQuad(ctx, 44, 48, 4, 3, '#fde68a');
  } else if (prop === 'house' || prop === 'hospital_wall' || prop === 'bunker' || prop === 'wall') {
    const wallL =
      prop === 'hospital_wall'
        ? '#8c9491'
        : prop === 'bunker'
          ? '#4c5448'
          : prop === 'wall'
            ? '#64625c'
            : '#736555';
    const wallR =
      prop === 'hospital_wall'
        ? '#6d7572'
        : prop === 'bunker'
          ? '#3a4136'
          : prop === 'wall'
            ? '#4c4b46'
            : '#574b3d';
    const roof =
      prop === 'hospital_wall'
        ? '#b0b8b5'
        : prop === 'bunker'
          ? '#606b59'
          : prop === 'wall'
            ? '#7d7a72'
            : '#4a3228';
    drawIsoBlock(ctx, wallL, wallR, roof, prop === 'wall' ? 22 : 24);
  } else if (prop === 'fence') {
    px(ctx, 10, 42, 3, 20, '#6b553b');
    px(ctx, 30, 46, 3, 20, '#6b553b');
    px(ctx, 50, 42, 3, 20, '#6b553b');
    px(ctx, 10, 46, 42, 2, '#8a7052');
    px(ctx, 10, 54, 42, 2, '#8a7052');
  } else if (prop === 'bed') {
    px(ctx, 14, 46, 36, 15, '#5c4938');
    px(ctx, 16, 42, 32, 9, '#64748b');
    px(ctx, 16, 40, 11, 6, '#e2e8f0');
  } else if (prop === 'sofa') {
    px(ctx, 14, 45, 36, 14, '#6b4235');
    px(ctx, 14, 39, 36, 8, '#825142');
    px(ctx, 12, 43, 6, 16, '#543228');
    px(ctx, 46, 43, 6, 16, '#543228');
  } else if (prop === 'table') {
    px(ctx, 18, 44, 28, 6, '#7a5a3a');
    px(ctx, 20, 50, 4, 12, '#4a3522');
    px(ctx, 40, 50, 4, 12, '#4a3522');
  } else if (prop === 'fridge') {
    px(ctx, 21, 28, 22, 34, looted ? '#7b8487' : '#cbd5e1');
    px(ctx, 21, 28, 22, 12, looted ? '#8e989c' : '#e2e8f0');
    px(ctx, 21, 40, 22, 2, '#475569');
    px(ctx, 38, 33, 2, 5, '#475569');
    px(ctx, 38, 44, 2, 7, '#475569');
    if (!looted) px(ctx, 24, 31, 4, 3, '#38bdf8');
  } else if (prop === 'counter') {
    px(ctx, 14, 42, 36, 18, looted ? '#5c554c' : '#856b50');
    px(ctx, 12, 39, 40, 5, looted ? '#78716c' : '#cbd5e1');
    if (!looted) px(ctx, 28, 40, 6, 3, '#f59e0b');
  } else if (prop === 'bookshelf') {
    px(ctx, 18, 28, 28, 34, '#5c3f28');
    px(ctx, 20, 32, 24, 6, '#382517');
    px(ctx, 20, 41, 24, 6, '#382517');
    px(ctx, 20, 50, 24, 6, '#382517');
    px(ctx, 22, 33, 4, 5, '#b91c1c');
    px(ctx, 27, 33, 4, 5, '#d4a34a');
    px(ctx, 33, 42, 5, 5, '#3b82f6');
    if (!looted) px(ctx, 22, 51, 5, 4, '#fbbf24');
  } else if (prop === 'desk') {
    px(ctx, 14, 42, 36, 16, '#6e4e32');
    px(ctx, 14, 40, 36, 4, '#8c6644');
    px(ctx, 24, 36, 12, 5, '#cbd5e1');
    if (!looted) px(ctx, 38, 37, 6, 3, '#fbbf24');
  } else if (prop === 'med_cabinet') {
    px(ctx, 20, 30, 24, 30, looted ? '#6d7575' : '#e2e8f0');
    px(ctx, 22, 32, 20, 26, looted ? '#525959' : '#f8fafc');
    px(ctx, 29, 39, 6, 2, '#dc2626');
    px(ctx, 31, 37, 2, 6, '#dc2626');
    if (!looted) px(ctx, 24, 34, 4, 3, '#34d399');
  } else if (prop === 'locker') {
    px(ctx, 20, 26, 24, 36, looted ? '#3f464d' : '#525f6b');
    px(ctx, 31, 28, 2, 32, '#1e293b');
    px(ctx, 24, 32, 4, 3, '#94a3b8');
    px(ctx, 36, 32, 4, 3, '#94a3b8');
    if (!looted) px(ctx, 28, 44, 3, 4, '#f59e0b');
  } else if (prop === 'generator') {
    px(ctx, 20, 42, 24, 18, '#3f4a3c');
    px(ctx, 22, 38, 20, 6, '#64748b');
    px(ctx, 24, 46, 6, 6, '#d4a34a');
    px(ctx, 34, 46, 6, 4, looted ? '#34d399' : '#ef4444');
  } else if (prop === 'lab_dome') {
    px(ctx, 14, 42, 36, 20, '#3e4c52');
    px(ctx, 18, 30, 28, 16, '#586d75');
    px(ctx, 24, 24, 16, 8, '#76919c');
    px(ctx, 28, 48, 8, 14, '#1b2226');
    px(ctx, 30, 50, 4, 4, '#67e8f9');
  } else if (prop === 'tree' || prop === 'pine') {
    px(ctx, 29, 48, 6, 16, '#4a3525');
    px(ctx, 31, 48, 2, 16, '#634833');
    if (prop === 'pine') {
      px(ctx, 20, 40, 24, 12, '#1f3b27');
      px(ctx, 23, 30, 18, 12, '#294d33');
      px(ctx, 27, 20, 10, 12, '#356341');
    } else {
      px(ctx, 18, 28, 28, 22, '#2d4a26');
      px(ctx, 22, 22, 20, 18, '#3f6333');
      px(ctx, 25, 24, 10, 8, '#537d43');
    }
  } else if (prop === 'car_wreck') {
    px(ctx, 14, 44, 36, 16, '#4b3832');
    px(ctx, 20, 36, 22, 10, '#6e473b');
    px(ctx, 22, 38, 16, 6, '#1c2124');
    px(ctx, 16, 54, 6, 6, '#141414');
    px(ctx, 42, 54, 6, 6, '#141414');
  } else if (prop === 'shooting_target') {
    px(ctx, 24, 56, 16, 4, '#5c4938');
    px(ctx, 26, 36, 12, 20, '#d6cbb8');
    px(ctx, 29, 39, 6, 8, '#1e293b');
    px(ctx, 30, 41, 4, 4, '#dc2626');
    px(ctx, 31, 42, 2, 2, '#fbbf24');
  } else if (prop === 'gun_rack') {
    px(ctx, 16, 28, 32, 34, '#334155');
    px(ctx, 18, 30, 28, 30, '#1e293b');
    px(ctx, 22, 33, 3, 24, '#94a3b8');
    px(ctx, 29, 33, 3, 24, '#94a3b8');
    px(ctx, 36, 33, 3, 24, '#78350f');
    px(ctx, 41, 35, 3, 22, '#94a3b8');
    if (!looted) px(ctx, 20, 52, 24, 4, '#d4a34a');
  } else if (prop === 'cactus') {
    px(ctx, 29, 30, 6, 32, '#3b6e38');
    px(ctx, 23, 38, 6, 4, '#3b6e38');
    px(ctx, 23, 32, 4, 10, '#498245');
    px(ctx, 35, 42, 6, 4, '#3b6e38');
    px(ctx, 37, 35, 4, 11, '#498245');
  } else if (prop === 'gas_pump') {
    px(ctx, 24, 34, 16, 28, '#993b2e');
    px(ctx, 26, 38, 12, 8, '#d4c9a8');
    px(ctx, 24, 32, 16, 4, '#d4a34a');
  } else if (prop === 'crate') {
    const base = looted ? '#4a4339' : '#8a6b43';
    const top = looted ? '#5c5347' : '#a88454';
    px(ctx, 22, 44, 20, 16, base);
    px(ctx, 22, 40, 20, 6, top);
    px(ctx, 22, 48, 20, 2, '#3a2c1a');
    if (!looted) px(ctx, 30, 43, 4, 4, '#f59e0b');
  } else if (prop === 'campfire') {
    px(ctx, 24, 54, 16, 6, '#4a3525');
    px(ctx, 27, 46, 10, 10, '#ea580c');
    px(ctx, 29, 42, 6, 8, '#facc15');
  } else if (prop === 'barricade') {
    px(ctx, 14, 44, 36, 16, '#5c4d3b');
    px(ctx, 16, 40, 6, 20, '#78644c');
    px(ctx, 29, 40, 6, 20, '#78644c');
    px(ctx, 42, 40, 6, 20, '#78644c');
  } else if (prop === 'antenna') {
    px(ctx, 30, 12, 4, 52, '#64748b');
    px(ctx, 22, 20, 20, 3, '#94a3b8');
    px(ctx, 26, 14, 12, 3, '#94a3b8');
    px(ctx, 31, 8, 2, 4, '#ef4444');
  } else if (prop === 'corpse') {
    px(ctx, 20, 52, 22, 8, '#3f3832');
    px(ctx, 18, 50, 6, 6, '#6e6055');
    px(ctx, 28, 56, 8, 4, '#5c1919');
  } else if (prop === 'nest_pod') {
    px(ctx, 22, 42, 20, 20, '#44243b');
    px(ctx, 26, 36, 12, 10, '#6b2c57');
    px(ctx, 29, 40, 6, 6, '#a3e635');
  } else if (prop === 'legacy_grave') {
    px(ctx, 22, 48, 20, 12, '#57534e');
    px(ctx, 29, 32, 6, 18, '#78716c');
    px(ctx, 24, 37, 16, 4, '#78716c');
    px(ctx, 38, 50, 8, 8, '#926c40');
  }

  spriteCache.set(key, c);
  return c;
}

export function getVehicleSprite(kind: VehicleKind): HTMLCanvasElement {
  const key = `veh_${kind}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(64, 48);

  if (kind === 'bicicleta') {
    px(ctx, 18, 30, 8, 8, '#18181b');
    px(ctx, 38, 30, 8, 8, '#18181b');
    px(ctx, 22, 24, 20, 3, '#e2e8f0');
    px(ctx, 26, 20, 4, 6, '#d4a34a');
    px(ctx, 38, 19, 3, 10, '#94a3b8');
  } else if (kind === 'moto') {
    px(ctx, 16, 29, 10, 10, '#111827');
    px(ctx, 38, 29, 10, 10, '#111827');
    px(ctx, 20, 22, 24, 9, '#b91c1c');
    px(ctx, 36, 16, 8, 8, '#cbd5e1');
    px(ctx, 24, 20, 10, 3, '#1f2937');
  } else if (kind === 'camion') {
    px(ctx, 8, 18, 48, 20, '#5a6352');
    px(ctx, 10, 12, 28, 14, '#727d68');
    px(ctx, 38, 14, 14, 12, '#3d4537');
    px(ctx, 42, 16, 8, 6, '#1e293b');
    px(ctx, 14, 34, 8, 8, '#111827');
    px(ctx, 42, 34, 8, 8, '#111827');
  } else {
    px(ctx, 12, 22, 40, 14, '#3b5266');
    px(ctx, 20, 14, 24, 10, '#506d85');
    px(ctx, 23, 16, 18, 6, '#1e293b');
    px(ctx, 16, 33, 7, 7, '#111827');
    px(ctx, 41, 33, 7, 7, '#111827');
  }

  spriteCache.set(key, c);
  return c;
}

export function getActorSprite(
  kind: 'player' | 'npc' | 'enemy',
  subType: string,
  crouching = false,
  armorId?: string
): HTMLCanvasElement {
  const key = `actor_${kind}_${subType}_${crouching ? 'c' : 's'}_${armorId ?? 'none'}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(28, 36);

  if (kind === 'player') {
    const yOff = crouching ? 5 : 0;
    px(ctx, 10, 26 + yOff * 0.3, 3, 7, '#1f2937');
    px(ctx, 15, 26 + yOff * 0.3, 3, 7, '#1f2937');

    const coatColor =
      armorId === 'traje_nbq'
        ? '#eab308'
        : armorId === 'chaleco_tactico'
          ? '#334155'
          : armorId === 'chaqueta_cuero'
            ? '#7c4a2d'
            : '#b47438';
    const chestColor =
      armorId === 'traje_nbq'
        ? '#facc15'
        : armorId === 'chaleco_tactico'
          ? '#475569'
          : '#d4914a';

    px(ctx, 8, 15 + yOff, 12, 12, coatColor);
    px(ctx, 10, 16 + yOff, 8, 10, chestColor);
    px(ctx, 6, 16 + yOff, 3, 9, '#574834');
    px(ctx, 10, 6 + yOff, 8, 9, '#e0b899');
    px(ctx, 9, 5 + yOff, 10, 4, armorId === 'traje_nbq' ? '#475569' : '#3b2b20');
    px(ctx, 12, 10 + yOff, 2, 2, armorId === 'traje_nbq' ? '#38bdf8' : '#111827');
    px(ctx, 15, 10 + yOff, 2, 2, armorId === 'traje_nbq' ? '#38bdf8' : '#111827');
  } else if (kind === 'npc') {
    const factionColors: Record<FactionId, string> = {
      cientificos: '#cbd5e1',
      militares: '#4d6342',
      comerciantes: '#a16e3b',
      saqueadores: '#7f2d2d',
      religiosos: '#6b4c7a',
      supervivientes: '#5e6b73',
    };
    const coat = factionColors[subType as FactionId] ?? '#64748b';
    px(ctx, 10, 26, 3, 7, '#1e293b');
    px(ctx, 15, 26, 3, 7, '#1e293b');
    px(ctx, 8, 15, 12, 12, coat);
    px(ctx, 10, 6, 8, 9, '#d6ad8d');
    px(ctx, 9, 5, 10, 3, subType === 'militares' ? '#36452e' : '#292524');
    px(ctx, 12, 10, 2, 2, '#111827');
    px(ctx, 15, 10, 2, 2, '#111827');
  } else {
    const arch = subType as EnemyArchetype;
    if (arch === 'aberracion') {
      px(ctx, 6, 10, 16, 18, '#581c3a');
      px(ctx, 4, 14, 4, 12, '#7c2d52');
      px(ctx, 20, 12, 4, 14, '#7c2d52');
      px(ctx, 9, 4, 10, 8, '#7f1d1d');
      px(ctx, 11, 7, 2, 2, '#fde047');
      px(ctx, 15, 7, 2, 2, '#fde047');
      px(ctx, 9, 28, 4, 6, '#3b0724');
      px(ctx, 15, 28, 4, 6, '#3b0724');
    } else if (arch === 'mutante') {
      px(ctx, 10, 26, 3, 7, '#293518');
      px(ctx, 15, 26, 3, 7, '#293518');
      px(ctx, 8, 14, 12, 13, '#4d6b23');
      px(ctx, 11, 16, 6, 6, '#84cc16');
      px(ctx, 10, 6, 8, 9, '#658534');
      px(ctx, 12, 10, 2, 2, '#bef264');
      px(ctx, 15, 10, 2, 2, '#bef264');
    } else if (arch === 'acechador') {
      px(ctx, 9, 25, 3, 7, '#1e1b2e');
      px(ctx, 16, 25, 3, 7, '#1e1b2e');
      px(ctx, 7, 17, 14, 10, '#312542');
      px(ctx, 10, 10, 8, 8, '#46335e');
      px(ctx, 12, 13, 2, 2, '#f43f5e');
      px(ctx, 15, 13, 2, 2, '#f43f5e');
    } else {
      px(ctx, 10, 26, 3, 7, '#292524');
      px(ctx, 15, 26, 3, 7, '#292524');
      px(ctx, 8, 15, 12, 12, '#4f5d4b');
      px(ctx, 10, 7, 8, 9, '#6d7a64');
      px(ctx, 12, 11, 2, 2, '#dc2626');
      px(ctx, 15, 11, 2, 2, '#dc2626');
    }
  }

  spriteCache.set(key, c);
  return c;
}
