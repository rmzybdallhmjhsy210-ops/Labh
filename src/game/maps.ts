import type { MapDef, MapId, PickupSpawn, RectPlatform } from './types.ts';

interface MazeConfig {
  id: MapId;
  nameAr: string;
  descriptionAr: string;
  badgeAr: string;
  halfWidth: number;
  floors: number;
  floorHeight: number;
  wallMat: RectPlatform['material'];
  deckMat: RectPlatform['material'];
  accentMat: RectPlatform['material'];
  seed: number;
  theme: MapDef['theme'];
}

/** Deterministic PRNG so every player/server builds the exact same maze layout. */
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Generates a massive, fully enclosed Mini Militia-style multi-floor underground maze.
 * Every floor has connected chambers, vertical jetpack shafts, upper catwalks, and tactical cover.
 */
function generateEnclosedMaze(cfg: MazeConfig): MapDef {
  const rng = makeRng(cfg.seed);
  const platforms: RectPlatform[] = [];
  const spawnPoints: { x: number; y: number }[] = [];
  const pickupSpawns: PickupSpawn[] = [];

  const totalW = cfg.halfWidth * 2;
  const ceilingY = cfg.floors * cfg.floorHeight;
  const slabH = 1.5;
  const wallT = 1.6;
  const depth = 5.4;

  // Armored outer perimeter roof + blast walls (true enclosed Mini Militia labyrinth!)
  platforms.push({
    id: `${cfg.id}_roof`,
    x: 0,
    y: ceilingY + 1.1,
    w: totalW + 6,
    h: 2.2,
    depth: 6.4,
    material: cfg.wallMat,
  });
  platforms.push({
    id: `${cfg.id}_wall_l`,
    x: -cfg.halfWidth - 1.2,
    y: ceilingY * 0.5,
    w: 2.4,
    h: ceilingY + 4,
    depth: 6.4,
    material: cfg.wallMat,
  });
  platforms.push({
    id: `${cfg.id}_wall_r`,
    x: cfg.halfWidth + 1.2,
    y: ceilingY * 0.5,
    w: 2.4,
    h: ceilingY + 4,
    depth: 6.4,
    material: cfg.wallMat,
  });

  // Divide each floor into interconnected rooms of ~30-34m width
  const roomCount = Math.floor(totalW / 32);
  const roomW = totalW / roomCount;

  // Create horizontal floor decks with staggered vertical jetpack shafts between floors
  for (let f = 1; f < cfg.floors; f++) {
    const deckY = f * cfg.floorHeight;
    // Choose 4–6 shaft openings staggered by floor index so paths weave like a real maze
    const shaftIndices = new Set<number>();
    const stride = f % 2 === 0 ? 3 : 2;
    for (let r = (f % stride); r < roomCount; r += stride) {
      shaftIndices.add(r);
    }
    // Always keep one shaft near center and both far wings
    shaftIndices.add(Math.floor(roomCount / 2) + (f % 2 === 0 ? 1 : -1));
    shaftIndices.add(1);
    shaftIndices.add(roomCount - 2);

    let segStart = -cfg.halfWidth;
    for (let r = 0; r < roomCount; r++) {
      const rLeft = -cfg.halfWidth + r * roomW;
      const rRight = rLeft + roomW;
      if (shaftIndices.has(r)) {
        const shaftW = 8.4 + rng() * 2.2;
        const shaftCenter = rLeft + roomW * (0.35 + rng() * 0.3);
        const gapL = shaftCenter - shaftW * 0.5;
        const gapR = shaftCenter + shaftW * 0.5;
        if (gapL - segStart > 4) {
          platforms.push({
            id: `${cfg.id}_fl_${f}_s_${r}`,
            x: (segStart + gapL) * 0.5,
            y: deckY,
            w: gapL - segStart,
            h: slabH,
            depth,
            material: f % 2 === 0 ? cfg.wallMat : cfg.deckMat,
          });
        }
        segStart = gapR;
        // Add a handy mid-shaft steel catwalk lip inside taller vertical corridors
        if (f % 2 === 1) {
          platforms.push({
            id: `${cfg.id}_shf_l_${f}_${r}`,
            x: shaftCenter,
            y: deckY - cfg.floorHeight * 0.52,
            w: 5.2,
            h: 0.75,
            depth: 4.0,
            material: 'steel',
          });
        }
      }
      if (r === roomCount - 1 && rRight - segStart > 4) {
        platforms.push({
          id: `${cfg.id}_fl_${f}_end`,
          x: (segStart + rRight) * 0.5,
          y: deckY,
          w: rRight - segStart,
          h: slabH,
          depth,
          material: f % 2 === 0 ? cfg.wallMat : cfg.deckMat,
        });
      }
    }
  }

  // Interior room walls, doorways, overhead vents, steel ledges, cover crates, spawns & pickups
  let pickupSeq = 0;
  for (let f = 0; f < cfg.floors; f++) {
    const floorBase = f * cfg.floorHeight + (f === 0 ? 0 : slabH * 0.5);
    const floorTop = (f + 1) * cfg.floorHeight - slabH * 0.5;
    const clearH = floorTop - floorBase;

    for (let r = 0; r < roomCount; r++) {
      const rLeft = -cfg.halfWidth + r * roomW;
      const cx = rLeft + roomW * 0.5;

      // Vertical bulkhead wall between adjacent rooms (leaving generous doorway or upper fly-vent!)
      if (r > 0) {
        const wx = rLeft;
        const doorStyle = (f + r) % 3;
        if (doorStyle === 0) {
          // Bottom doorway + hanging armored blast wall above (iconic bunker feel)
          const doorH = Math.min(5.2, clearH * 0.5);
          const upperH = Math.max(2.4, clearH - doorH);
          platforms.push({
            id: `${cfg.id}_bw_${f}_${r}`,
            x: wx,
            y: floorTop - upperH * 0.5,
            w: wallT,
            h: upperH,
            depth: 5.2,
            material: cfg.wallMat,
          });
        } else if (doorStyle === 1) {
          // Lower cover barrier + upper fly-through corridor vent
          const lowH = Math.min(4.8, clearH * 0.44);
          platforms.push({
            id: `${cfg.id}_lw_${f}_${r}`,
            x: wx,
            y: floorBase + lowH * 0.5,
            w: wallT,
            h: lowH,
            depth: 5.0,
            material: cfg.deckMat,
          });
        } else {
          // Split bulkhead: floor barrier + ceiling drop leaving a tight middle sniper tunnel!
          const segH = Math.max(2.0, (clearH - 4.4) * 0.5);
          platforms.push({
            id: `${cfg.id}_mb_${f}_${r}`,
            x: wx,
            y: floorBase + segH * 0.5,
            w: wallT,
            h: segH,
            depth: 5.0,
            material: cfg.wallMat,
          });
          platforms.push({
            id: `${cfg.id}_mt_${f}_${r}`,
            x: wx,
            y: floorTop - segH * 0.5,
            w: wallT,
            h: segH,
            depth: 5.0,
            material: cfg.wallMat,
          });
        }
      }

      // Interior room architecture: catwalks, mini-bunkers, sniper shelves & cover crates
      const roomPattern = (r * 7 + f * 3) % 4;
      if (roomPattern === 0) {
        // Elevated tactical catwalk deck across room center
        platforms.push({
          id: `${cfg.id}_cw_${f}_${r}`,
          x: cx,
          y: floorBase + clearH * 0.48,
          w: 10.5 + rng() * 2.5,
          h: 0.8,
          depth: 4.0,
          material: 'steel',
        });
        // Two flanking cover crates
        platforms.push({
          id: `${cfg.id}_cr_${f}_${r}_a`,
          x: cx - 8.2,
          y: floorBase + 1.0,
          w: 2.2,
          h: 2.0,
          depth: 2.4,
          material: 'crate',
        });
        platforms.push({
          id: `${cfg.id}_cr_${f}_${r}_b`,
          x: cx + 8.2,
          y: floorBase + 1.0,
          w: 2.2,
          h: 2.0,
          depth: 2.4,
          material: 'crate',
        });
      } else if (roomPattern === 1) {
        // Staggered dual step platforms + central low pillar
        platforms.push({
          id: `${cfg.id}_st_${f}_${r}_l`,
          x: cx - 6.8,
          y: floorBase + clearH * 0.36,
          w: 6.4,
          h: 0.9,
          depth: 4.2,
          material: cfg.accentMat,
        });
        platforms.push({
          id: `${cfg.id}_st_${f}_${r}_r`,
          x: cx + 6.8,
          y: floorBase + clearH * 0.6,
          w: 6.4,
          h: 0.9,
          depth: 4.2,
          material: 'steel',
        });
        platforms.push({
          id: `${cfg.id}_pil_${f}_${r}`,
          x: cx,
          y: floorBase + 1.6,
          w: 2.0,
          h: 3.2,
          depth: 3.2,
          material: cfg.wallMat,
        });
      } else if (roomPattern === 2) {
        // Enclosed inner bunker hiding box inside the maze chamber
        const bW = 10.5;
        const bTop = floorBase + 4.8;
        platforms.push({
          id: `${cfg.id}_bk_${f}_${r}_roof`,
          x: cx,
          y: bTop,
          w: bW,
          h: 1.0,
          depth: 4.8,
          material: cfg.deckMat,
        });
        platforms.push({
          id: `${cfg.id}_bk_${f}_${r}_c1`,
          x: cx - 6.5,
          y: floorBase + 1.0,
          w: 2.2,
          h: 2.0,
          depth: 2.4,
          material: 'crate',
        });
      } else {
        // Open duel gallery with high hanging bridge & twin barriers
        platforms.push({
          id: `${cfg.id}_br_${f}_${r}`,
          x: cx,
          y: floorBase + clearH * 0.56,
          w: 13.0,
          h: 0.8,
          depth: 3.8,
          material: 'steel',
        });
        platforms.push({
          id: `${cfg.id}_sh_${f}_${r}_l`,
          x: cx - 5.2,
          y: floorBase + 1.25,
          w: 1.8,
          h: 2.5,
          depth: 3.2,
          material: cfg.accentMat,
        });
        platforms.push({
          id: `${cfg.id}_sh_${f}_${r}_r`,
          x: cx + 5.2,
          y: floorBase + 1.25,
          w: 1.8,
          h: 2.5,
          depth: 3.2,
          material: cfg.accentMat,
        });
      }

      // Safe spawn points spread throughout every floor & wing (clear of center pillars!)
      if ((f + r) % 2 === 0 && r > 0 && r < roomCount - 1) {
        spawnPoints.push({ x: cx - 3.6, y: floorBase + 1.1 });
      }
      if (f === 0 && r === Math.floor(roomCount / 2)) {
        // Guaranteed safe central ground chamber spawn at index 0
        spawnPoints.unshift({ x: cx - 3.8, y: floorBase + 1.1 });
      }

      // Distribute medkits, fuel cells & bazooka pickups deep inside the maze
      if ((f * 3 + r) % 5 === 1) {
        const kinds: PickupSpawn['kind'][] = ['medkit', 'fuel', 'rocket', 'ammo'];
        pickupSpawns.push({
          id: `${cfg.id}_pk_${pickupSeq++}`,
          x: cx + 2.8,
          y: floorBase + 1.2,
          kind: kinds[pickupSeq % kinds.length],
        });
      }
    }
  }

  // Keep central starting area clean & recognizable
  return {
    id: cfg.id,
    nameAr: cfg.nameAr,
    descriptionAr: cfg.descriptionAr,
    badgeAr: cfg.badgeAr,
    width: cfg.halfWidth,
    floorY: 0,
    ceilingY,
    theme: cfg.theme,
    platforms,
    spawnPoints: spawnPoints.slice(0, 28),
    pickupSpawns: pickupSpawns.slice(0, 24),
  };
}

export const MAPS: Record<MapId, MapDef> = {
  canyon_outpost: generateEnclosedMaze({
    id: 'canyon_outpost',
    nameAr: 'متاهة سراديب الوادي',
    descriptionAr: 'سراديب صحراوية مغلقة وعملاقة (380م) بـ 5 طوابق مترابطة ومخابئ سرية.',
    badgeAr: 'متاهة · 380م',
    halfWidth: 190,
    floors: 5,
    floorHeight: 12.2,
    wallMat: 'sandstone',
    deckMat: 'concrete',
    accentMat: 'sandstone',
    seed: 1017,
    theme: {
      skyColor: 0x3a2c1e,
      fogColor: 0x2f2317,
      fogDensity: 0.0046,
      groundTint: 0xc29e74,
      laneTint: 0xa6947a,
      cliffTint: 0x8f6b47,
      mesaColors: [0xa67a50, 0x8c633e, 0x734e30, 0x5c3d24],
      sunColor: 0xffe8bd,
      sunIntensity: 1.9,
      hemiSky: 0xd4b894,
      hemiGround: 0x5c3f26,
      rimColor: 0xe3b16d,
      rockColor: 0x7d583a,
      accentGlow: 0xf5b942,
    },
  }),

  steel_bridge: generateEnclosedMaze({
    id: 'steel_bridge',
    nameAr: 'متاهة القلعة الفولاذية',
    descriptionAr: 'مجمع أنفاق فولاذية ضخم (400م) بـ 5 مستويات وممرات قنص عالية.',
    badgeAr: 'صناعي · 400م',
    halfWidth: 200,
    floors: 5,
    floorHeight: 12.8,
    wallMat: 'concrete',
    deckMat: 'steel',
    accentMat: 'concrete',
    seed: 2029,
    theme: {
      skyColor: 0x1a2632,
      fogColor: 0x18232d,
      fogDensity: 0.0044,
      groundTint: 0x62707d,
      laneTint: 0x454f59,
      cliffTint: 0x3a434c,
      mesaColors: [0x3d4d5c, 0x313e4a, 0x27323c, 0x1f2830],
      sunColor: 0xdceeff,
      sunIntensity: 1.85,
      hemiSky: 0x8db0d4,
      hemiGround: 0x2c3640,
      rimColor: 0x38bdf8,
      rockColor: 0x46525e,
      accentGlow: 0x38bdf8,
    },
  }),

  snow_citadel: generateEnclosedMaze({
    id: 'snow_citadel',
    nameAr: 'متاهة الكهوف الجليدية',
    descriptionAr: 'دهاليز قطبية متجمدة عملاقة (410م) بـ 5 طوابق وكهوف بلورية واسعة.',
    badgeAr: 'جليد · 410م',
    halfWidth: 205,
    floors: 5,
    floorHeight: 13.0,
    wallMat: 'ice',
    deckMat: 'concrete',
    accentMat: 'ice',
    seed: 3041,
    theme: {
      skyColor: 0x1f3a4f,
      fogColor: 0x234157,
      fogDensity: 0.0042,
      groundTint: 0xc2ddf0,
      laneTint: 0x8aa8bd,
      cliffTint: 0x739ab8,
      mesaColors: [0xaed2ea, 0x8cb8d6, 0x6e9cbe, 0x527ea1],
      sunColor: 0xeef8ff,
      sunIntensity: 2.0,
      hemiSky: 0xc2e6ff,
      hemiGround: 0x3b6380,
      rimColor: 0x67e8f9,
      rockColor: 0x628ba8,
      accentGlow: 0x7dd3fc,
    },
  }),

  volcano_foundry: generateEnclosedMaze({
    id: 'volcano_foundry',
    nameAr: 'متاهة مصهر البركان',
    descriptionAr: 'حصن بازلتي تحت الأرض (420م) بـ 5 طوابق متشابكة وأنفاق مضاءة بالحمم.',
    badgeAr: 'بركان · 420م',
    halfWidth: 210,
    floors: 5,
    floorHeight: 13.4,
    wallMat: 'obsidian',
    deckMat: 'obsidian',
    accentMat: 'concrete',
    seed: 4073,
    theme: {
      skyColor: 0x1f0e0b,
      fogColor: 0x26100b,
      fogDensity: 0.0046,
      groundTint: 0x382825,
      laneTint: 0x241917,
      cliffTint: 0x291a16,
      mesaColors: [0x331b16, 0x26120f, 0x3d1810, 0x1c0b09],
      sunColor: 0xffa66b,
      sunIntensity: 2.1,
      hemiSky: 0xd1683c,
      hemiGround: 0xff521a,
      rimColor: 0xff6b30,
      rockColor: 0x2e1c1a,
      accentGlow: 0xff571f,
    },
  }),
};

export const MAP_LIST: MapDef[] = [
  MAPS.canyon_outpost,
  MAPS.steel_bridge,
  MAPS.snow_citadel,
  MAPS.volcano_foundry,
];

export function getMap(mapId: MapId): MapDef {
  return MAPS[mapId] ?? MAPS.canyon_outpost;
}
