import type { MapDef, MapId, RectPlatform } from './types.ts';

/**
 * Helper to generate an enclosed tactical hiding bunker with a doorway opening on each side.
 */
function buildBunker(
  prefix: string,
  cx: number,
  floorY: number,
  w: number,
  h: number,
  mat: RectPlatform['material']
): RectPlatform[] {
  const wallT = 1.4;
  const roofH = 1.2;
  const sideH = Math.max(2.2, h - 2.9); // Leaves clean 2.9m fly/walk doorway at bottom
  return [
    // Solid ceiling roof (you can stand on top OR hide underneath!)
    { id: `${prefix}_roof`, x: cx, y: floorY + h, w: w + wallT, h: roofH, depth: 5.2, material: mat },
    // Hanging blast walls creating concealed stealth interior
    { id: `${prefix}_wl`, x: cx - w * 0.5, y: floorY + h - roofH * 0.5 - sideH * 0.5, w: wallT, h: sideH, depth: 5.0, material: mat },
    { id: `${prefix}_wr`, x: cx + w * 0.5, y: floorY + h - roofH * 0.5 - sideH * 0.5, w: wallT, h: sideH, depth: 5.0, material: mat },
  ];
}

export const MAPS: Record<MapId, MapDef> = {
  canyon_outpost: {
    id: 'canyon_outpost',
    nameAr: 'متاهة الوادي',
    descriptionAr: 'وادي صحراوي عملاق (180م) مليء بالخنادق والأنفاق والمخابئ السرية وأبراج القناصة.',
    badgeAr: 'متاهة · 180م',
    width: 90,
    floorY: 0,
    ceilingY: 38,
    theme: {
      skyColor: 0xd9be93,
      fogColor: 0xc8a97e,
      fogDensity: 0.0155,
      groundTint: 0xffffff,
      laneTint: 0xc9bca4,
      cliffTint: 0xb88b5e,
      mesaColors: [0xc99c6e, 0xb27e52, 0x996942, 0x805536],
      sunColor: 0xffeec8,
      sunIntensity: 2.1,
      hemiSky: 0x9bc4e8,
      hemiGround: 0x8f6239,
      rimColor: 0x7cb0e6,
      rockColor: 0x9e6c45,
      accentGlow: 0xf5b942,
    },
    platforms: [
      // === CENTRAL COMMAND CITADEL & UNDERGROUND VAULT ===
      ...buildBunker('c_vault', 0, 0, 16, 6.2, 'concrete'),
      { id: 'c_pillar_mid', x: 0, y: 1.6, w: 1.6, h: 3.2, depth: 3.0, material: 'crate' },
      { id: 'c_deck_2', x: 0, y: 13.0, w: 14, h: 1.0, depth: 4.8, material: 'steel' },
      ...buildBunker('c_watch', 0, 13.5, 11, 6.0, 'concrete'),
      { id: 'c_sky_crown', x: 0, y: 26.8, w: 10, h: 0.85, depth: 4.2, material: 'steel' },
      { id: 'c_spire_top', x: 0, y: 32.5, w: 6.5, h: 0.8, depth: 3.6, material: 'steel' },

      // === INNER LEFT & RIGHT TUNNEL MAZES ===
      { id: 'l_baff_1', x: -15.5, y: 2.2, w: 1.8, h: 4.4, depth: 4.8, material: 'sandstone' },
      { id: 'r_baff_1', x: 15.5, y: 2.2, w: 1.8, h: 4.4, depth: 4.8, material: 'sandstone' },
      { id: 'l_tun_1', x: -24.0, y: 5.5, w: 13.0, h: 1.4, depth: 5.2, material: 'sandstone' },
      { id: 'r_tun_1', x: 24.0, y: 5.5, w: 13.0, h: 1.4, depth: 5.2, material: 'sandstone' },
      { id: 'l_tun_wall', x: -29.0, y: 2.4, w: 1.8, h: 4.8, depth: 4.6, material: 'sandstone' },
      { id: 'r_tun_wall', x: 29.0, y: 2.4, w: 1.8, h: 4.8, depth: 4.6, material: 'sandstone' },
      { id: 'l_mid_cat', x: -16.5, y: 11.4, w: 9.0, h: 0.8, depth: 3.8, material: 'steel' },
      { id: 'r_mid_cat', x: 16.5, y: 11.4, w: 9.0, h: 0.8, depth: 3.8, material: 'steel' },

      // === MID-RING STEALTH BUNKERS ===
      ...buildBunker('l_bunk_m', -38.0, 0, 14.0, 6.4, 'concrete'),
      ...buildBunker('r_bunk_m', 38.0, 0, 14.0, 6.4, 'concrete'),
      { id: 'l_upper_1', x: -34.0, y: 13.5, w: 12.0, h: 1.2, depth: 4.8, material: 'sandstone' },
      { id: 'r_upper_1', x: 34.0, y: 13.5, w: 12.0, h: 1.2, depth: 4.8, material: 'sandstone' },
      { id: 'l_high_bridge', x: -22.0, y: 21.0, w: 13.0, h: 0.8, depth: 3.8, material: 'steel' },
      { id: 'r_high_bridge', x: 22.0, y: 21.0, w: 13.0, h: 0.8, depth: 3.8, material: 'steel' },

      // === OUTER LABYRINTH CANYONS (X = 50..88) ===
      { id: 'l_wall_g1', x: -51.0, y: 4.2, w: 2.2, h: 8.4, depth: 5.2, material: 'sandstone' },
      { id: 'r_wall_g1', x: 51.0, y: 4.2, w: 2.2, h: 8.4, depth: 5.2, material: 'sandstone' },
      { id: 'l_deck_out', x: -60.0, y: 7.5, w: 14.0, h: 1.4, depth: 5.2, material: 'concrete' },
      { id: 'r_deck_out', x: 60.0, y: 7.5, w: 14.0, h: 1.4, depth: 5.2, material: 'concrete' },
      ...buildBunker('l_bunk_out', -64.0, 8.2, 12.5, 6.2, 'sandstone'),
      ...buildBunker('r_bunk_out', 64.0, 8.2, 12.5, 6.2, 'sandstone'),
      { id: 'l_maze_wall', x: -58.0, y: 2.5, w: 1.8, h: 5.0, depth: 4.8, material: 'crate' },
      { id: 'r_maze_wall', x: 58.0, y: 2.5, w: 1.8, h: 5.0, depth: 4.8, material: 'crate' },
      { id: 'l_sky_walk', x: -46.0, y: 20.5, w: 12.0, h: 0.8, depth: 4.0, material: 'steel' },
      { id: 'r_sky_walk', x: 46.0, y: 20.5, w: 12.0, h: 0.8, depth: 4.0, material: 'steel' },

      // === FAR SNIPER CITADELS (EDGE HIDEOUTS) ===
      ...buildBunker('l_far_fort', -80.0, 0, 14.0, 7.0, 'concrete'),
      ...buildBunker('r_far_fort', 80.0, 0, 14.0, 7.0, 'concrete'),
      { id: 'l_sniper_mid', x: -78.0, y: 18.5, w: 10.0, h: 1.2, depth: 4.8, material: 'sandstone' },
      { id: 'r_sniper_mid', x: 78.0, y: 18.5, w: 10.0, h: 1.2, depth: 4.8, material: 'sandstone' },
      { id: 'l_sniper_peak', x: -83.0, y: 27.5, w: 8.5, h: 1.0, depth: 4.4, material: 'steel' },
      { id: 'r_sniper_peak', x: 83.0, y: 27.5, w: 8.5, h: 1.0, depth: 4.4, material: 'steel' },

      // Cover crates scattered across corridors
      { id: 'cr_1', x: -11.5, y: 0.9, w: 2.0, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'cr_2', x: 11.5, y: 0.9, w: 2.0, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'cr_3', x: -23.0, y: 0.9, w: 2.4, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'cr_4', x: 23.0, y: 0.9, w: 2.4, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'cr_5', x: -46.0, y: 0.9, w: 2.2, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'cr_6', x: 46.0, y: 0.9, w: 2.2, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'cr_7', x: -69.0, y: 0.9, w: 2.4, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'cr_8', x: 69.0, y: 0.9, w: 2.4, h: 1.8, depth: 2.2, material: 'crate' },
    ],
    spawnPoints: [
      { x: -12.5, y: 1.2 },
      { x: 12.5, y: 1.2 },
      { x: -24.0, y: 7.4 },
      { x: 24.0, y: 7.4 },
      { x: -38.0, y: 1.2 },
      { x: 38.0, y: 1.2 },
      { x: -60.0, y: 9.4 },
      { x: 60.0, y: 9.4 },
      { x: -80.0, y: 8.6 },
      { x: 80.0, y: 8.6 },
      { x: -34.0, y: 15.6 },
      { x: 34.0, y: 15.6 },
      { x: -78.0, y: 20.6 },
      { x: 78.0, y: 20.6 },
    ],
    pickupSpawns: [
      { id: 'c_med_v', x: 0, y: 7.6, kind: 'medkit' },
      { id: 'c_rock_top', x: 0, y: 34.0, kind: 'rocket' },
      { id: 'c_fuel_l', x: -24.0, y: 6.8, kind: 'fuel' },
      { id: 'c_fuel_r', x: 24.0, y: 6.8, kind: 'fuel' },
      { id: 'c_med_b_l', x: -38.0, y: 1.4, kind: 'medkit' },
      { id: 'c_med_b_r', x: 38.0, y: 1.4, kind: 'medkit' },
      { id: 'c_fuel_out_l', x: -64.0, y: 10.0, kind: 'fuel' },
      { id: 'c_fuel_out_r', x: 64.0, y: 10.0, kind: 'fuel' },
      { id: 'c_med_far_l', x: -80.0, y: 1.4, kind: 'medkit' },
      { id: 'c_med_far_r', x: 80.0, y: 1.4, kind: 'medkit' },
    ],
  },

  steel_bridge: {
    id: 'steel_bridge',
    nameAr: 'شبكة الحصن الصناعي',
    descriptionAr: 'مجمع فولاذي ضخم (184م) بأقبية محصنة وأنفاق جسور وممرات إلتفاف سرية.',
    badgeAr: 'صناعي · 184م',
    width: 92,
    floorY: 0,
    ceilingY: 40,
    theme: {
      skyColor: 0x6f8ca6,
      fogColor: 0x5c7388,
      fogDensity: 0.0155,
      groundTint: 0x86929e,
      laneTint: 0x5c6670,
      cliffTint: 0x505a64,
      mesaColors: [0x596a7a, 0x485866, 0x3a4856, 0x2f3b47],
      sunColor: 0xe6f2ff,
      sunIntensity: 1.95,
      hemiSky: 0x99bce0,
      hemiGround: 0x49535c,
      rimColor: 0x5eb0ff,
      rockColor: 0x59646e,
      accentGlow: 0x38bdf8,
    },
    platforms: [
      // Central multi-deck steel bridge fortress
      ...buildBunker('sb_core', 0, 0, 18, 6.2, 'concrete'),
      { id: 'sb_bridge_1', x: 0, y: 12.2, w: 26, h: 0.85, depth: 4.4, material: 'steel' },
      { id: 'sb_bridge_2', x: 0, y: 19.6, w: 18, h: 0.85, depth: 4.2, material: 'steel' },
      { id: 'sb_sky_deck', x: 0, y: 27.6, w: 14, h: 0.85, depth: 4.0, material: 'steel' },
      { id: 'sb_bulk_l', x: -12.5, y: 3.4, w: 2.0, h: 6.8, depth: 4.8, material: 'concrete' },
      { id: 'sb_bulk_r', x: 12.5, y: 3.4, w: 2.0, h: 6.8, depth: 4.8, material: 'concrete' },

      // Left & right warehouse vaults
      ...buildBunker('sb_wh_l', -28.0, 0, 16, 6.8, 'concrete'),
      ...buildBunker('sb_wh_r', 28.0, 0, 16, 6.8, 'concrete'),
      { id: 'sb_cat_l', x: -28.0, y: 14.5, w: 16, h: 0.85, depth: 4.2, material: 'steel' },
      { id: 'sb_cat_r', x: 28.0, y: 14.5, w: 16, h: 0.85, depth: 4.2, material: 'steel' },
      { id: 'sb_twr_l', x: -45.0, y: 4.8, w: 2.2, h: 9.6, depth: 5.0, material: 'concrete' },
      { id: 'sb_twr_r', x: 45.0, y: 4.8, w: 2.2, h: 9.6, depth: 5.0, material: 'concrete' },

      // Outer reactor hangars
      ...buildBunker('sb_hg_l', -58.0, 0, 16, 7.2, 'concrete'),
      ...buildBunker('sb_hg_r', 58.0, 0, 16, 7.2, 'concrete'),
      { id: 'sb_hg_d_l', x: -58.0, y: 15.0, w: 14, h: 1.2, depth: 4.8, material: 'steel' },
      { id: 'sb_hg_d_r', x: 58.0, y: 15.0, w: 14, h: 1.2, depth: 4.8, material: 'steel' },
      { id: 'sb_hi_b_l', x: -38.0, y: 23.0, w: 16, h: 0.85, depth: 4.0, material: 'steel' },
      { id: 'sb_hi_b_r', x: 38.0, y: 23.0, w: 16, h: 0.85, depth: 4.0, material: 'steel' },

      // Perimeter radar docks
      ...buildBunker('sb_dk_l', -81.0, 0, 14, 7.0, 'concrete'),
      ...buildBunker('sb_dk_r', 81.0, 0, 14, 7.0, 'concrete'),
      { id: 'sb_sn_l', x: -82.0, y: 19.5, w: 10.5, h: 1.1, depth: 4.6, material: 'steel' },
      { id: 'sb_sn_r', x: 82.0, y: 19.5, w: 10.5, h: 1.1, depth: 4.6, material: 'steel' },
      { id: 'sb_top_l', x: -72.0, y: 29.0, w: 9.0, h: 0.9, depth: 4.0, material: 'steel' },
      { id: 'sb_top_r', x: 72.0, y: 29.0, w: 9.0, h: 0.9, depth: 4.0, material: 'steel' },

      // Tactical cargo cover
      { id: 'sb_c1', x: -17.5, y: 1.0, w: 2.2, h: 2.0, depth: 2.2, material: 'crate' },
      { id: 'sb_c2', x: 17.5, y: 1.0, w: 2.2, h: 2.0, depth: 2.2, material: 'crate' },
      { id: 'sb_c3', x: -40.5, y: 1.0, w: 2.4, h: 2.0, depth: 2.2, material: 'crate' },
      { id: 'sb_c4', x: 40.5, y: 1.0, w: 2.4, h: 2.0, depth: 2.2, material: 'crate' },
      { id: 'sb_c5', x: -70.0, y: 1.0, w: 2.4, h: 2.0, depth: 2.2, material: 'crate' },
      { id: 'sb_c6', x: 70.0, y: 1.0, w: 2.4, h: 2.0, depth: 2.2, material: 'crate' },
    ],
    spawnPoints: [
      { x: -19.0, y: 1.2 },
      { x: 19.0, y: 1.2 },
      { x: -28.0, y: 8.6 },
      { x: 28.0, y: 8.6 },
      { x: -58.0, y: 1.2 },
      { x: 58.0, y: 1.2 },
      { x: -81.0, y: 8.6 },
      { x: 81.0, y: 8.6 },
      { x: 0, y: 14.0 },
      { x: 0, y: 21.4 },
      { x: -58.0, y: 17.0 },
      { x: 58.0, y: 17.0 },
    ],
    pickupSpawns: [
      { id: 'sb_med_c', x: 0, y: 7.8, kind: 'medkit' },
      { id: 'sb_rock_sky', x: 0, y: 29.0, kind: 'rocket' },
      { id: 'sb_fuel_l', x: -28.0, y: 1.5, kind: 'fuel' },
      { id: 'sb_fuel_r', x: 28.0, y: 1.5, kind: 'fuel' },
      { id: 'sb_med_l', x: -58.0, y: 1.5, kind: 'medkit' },
      { id: 'sb_med_r', x: 58.0, y: 1.5, kind: 'medkit' },
      { id: 'sb_fuel_d_l', x: -82.0, y: 21.0, kind: 'fuel' },
      { id: 'sb_fuel_d_r', x: 82.0, y: 21.0, kind: 'fuel' },
    ],
  },

  snow_citadel: {
    id: 'snow_citadel',
    nameAr: 'متاهة الجليد القطبية',
    descriptionAr: 'قلعة قطبية شاسعة (192م) بكهوف جليدية وأنفاق مخفية مثالية للقناصة والكمائن.',
    badgeAr: 'جليد · 192م',
    width: 96,
    floorY: 0,
    ceilingY: 42,
    theme: {
      skyColor: 0x9ac3de,
      fogColor: 0xabcfe6,
      fogDensity: 0.015,
      groundTint: 0xe3f1fa,
      laneTint: 0xa2bed1,
      cliffTint: 0x91b8d4,
      mesaColors: [0xd4ebfa, 0xb5d6ee, 0x92bddb, 0x74a3c7],
      sunColor: 0xf4fbff,
      sunIntensity: 2.1,
      hemiSky: 0xd0eaff,
      hemiGround: 0x5c85a3,
      rimColor: 0x67d8ff,
      rockColor: 0x7da4bf,
      accentGlow: 0x7dd3fc,
    },
    platforms: [
      // Central ice cavern vault
      ...buildBunker('ic_vault', 0, 0, 18, 6.8, 'ice'),
      { id: 'ic_mid_deck', x: 0, y: 14.5, w: 15, h: 1.1, depth: 4.8, material: 'ice' },
      ...buildBunker('ic_upper', 0, 15.0, 12, 6.2, 'ice'),
      { id: 'ic_crown', x: 0, y: 29.0, w: 11, h: 0.9, depth: 4.2, material: 'steel' },

      // Left & right glacier tunnel networks
      { id: 'ic_wall_l1', x: -16.5, y: 3.4, w: 2.2, h: 6.8, depth: 5.0, material: 'ice' },
      { id: 'ic_wall_r1', x: 16.5, y: 3.4, w: 2.2, h: 6.8, depth: 5.0, material: 'ice' },
      ...buildBunker('ic_cav_l', -32.0, 0, 16, 6.5, 'ice'),
      ...buildBunker('ic_cav_r', 32.0, 0, 16, 6.5, 'ice'),
      { id: 'ic_ridge_l', x: -27.0, y: 14.2, w: 14, h: 1.3, depth: 4.8, material: 'ice' },
      { id: 'ic_ridge_r', x: 27.0, y: 14.2, w: 14, h: 1.3, depth: 4.8, material: 'ice' },
      { id: 'ic_br_l', x: -22.0, y: 23.0, w: 12, h: 0.85, depth: 4.0, material: 'steel' },
      { id: 'ic_br_r', x: 22.0, y: 23.0, w: 12, h: 0.85, depth: 4.0, material: 'steel' },

      // Deep arctic outposts
      { id: 'ic_div_l', x: -49.0, y: 4.5, w: 2.2, h: 9.0, depth: 5.2, material: 'ice' },
      { id: 'ic_div_r', x: 49.0, y: 4.5, w: 2.2, h: 9.0, depth: 5.2, material: 'ice' },
      ...buildBunker('ic_lab_l', -63.0, 0, 16, 7.0, 'concrete'),
      ...buildBunker('ic_lab_r', 63.0, 0, 16, 7.0, 'concrete'),
      { id: 'ic_deck_l', x: -58.0, y: 15.8, w: 14, h: 1.3, depth: 4.8, material: 'ice' },
      { id: 'ic_deck_r', x: 58.0, y: 15.8, w: 14, h: 1.3, depth: 4.8, material: 'ice' },
      { id: 'ic_sky_l', x: -45.0, y: 25.0, w: 11, h: 0.85, depth: 4.0, material: 'steel' },
      { id: 'ic_sky_r', x: 45.0, y: 25.0, w: 11, h: 0.85, depth: 4.0, material: 'steel' },

      // Frozen sniper peaks (far corners)
      ...buildBunker('ic_pk_b_l', -84.0, 0, 14, 7.0, 'ice'),
      ...buildBunker('ic_pk_b_r', 84.0, 0, 14, 7.0, 'ice'),
      { id: 'ic_pk_l', x: -82.0, y: 19.0, w: 12, h: 1.3, depth: 4.8, material: 'ice' },
      { id: 'ic_pk_r', x: 82.0, y: 19.0, w: 12, h: 1.3, depth: 4.8, material: 'ice' },
      { id: 'ic_crown_l', x: -86.0, y: 30.0, w: 9, h: 1.0, depth: 4.2, material: 'steel' },
      { id: 'ic_crown_r', x: 86.0, y: 30.0, w: 9, h: 1.0, depth: 4.2, material: 'steel' },

      // Supply crates
      { id: 'ic_cr1', x: -12.0, y: 0.9, w: 2.0, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'ic_cr2', x: 12.0, y: 0.9, w: 2.0, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'ic_cr3', x: -43.0, y: 0.9, w: 2.2, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'ic_cr4', x: 43.0, y: 0.9, w: 2.2, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'ic_cr5', x: -73.0, y: 0.9, w: 2.2, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'ic_cr6', x: 73.0, y: 0.9, w: 2.2, h: 1.8, depth: 2.2, material: 'crate' },
    ],
    spawnPoints: [
      { x: -20.5, y: 1.2 },
      { x: 20.5, y: 1.2 },
      { x: -32.0, y: 8.2 },
      { x: 32.0, y: 8.2 },
      { x: -63.0, y: 1.2 },
      { x: 63.0, y: 1.2 },
      { x: -84.0, y: 8.8 },
      { x: 84.0, y: 8.8 },
      { x: -27.0, y: 16.4 },
      { x: 27.0, y: 16.4 },
      { x: -82.0, y: 21.0 },
      { x: 82.0, y: 21.0 },
    ],
    pickupSpawns: [
      { id: 'ic_med_c', x: 0, y: 8.2, kind: 'medkit' },
      { id: 'ic_fuel_crown', x: 0, y: 30.6, kind: 'fuel' },
      { id: 'ic_med_l', x: -32.0, y: 1.4, kind: 'medkit' },
      { id: 'ic_med_r', x: 32.0, y: 1.4, kind: 'medkit' },
      { id: 'ic_fuel_l', x: -63.0, y: 1.4, kind: 'fuel' },
      { id: 'ic_fuel_r', x: 63.0, y: 1.4, kind: 'fuel' },
      { id: 'ic_med_pk_l', x: -82.0, y: 20.6, kind: 'medkit' },
      { id: 'ic_med_pk_r', x: 82.0, y: 20.6, kind: 'medkit' },
    ],
  },

  volcano_foundry: {
    id: 'volcano_foundry',
    nameAr: 'مصهر البركان العملاق',
    descriptionAr: 'دهاليز بازلتية ملتهبة (192م) بأنفاق سرية ومخابئ مظلمة مضاءة بحمم البركان.',
    badgeAr: 'بركان · 192م',
    width: 96,
    floorY: 0,
    ceilingY: 42,
    theme: {
      skyColor: 0x2b1613,
      fogColor: 0x3b1b14,
      fogDensity: 0.0175,
      groundTint: 0x3b2c2a,
      laneTint: 0x291f1d,
      cliffTint: 0x2e1f1c,
      mesaColors: [0x3b211c, 0x2e1814, 0x4d2015, 0x24110e],
      sunColor: 0xffa066,
      sunIntensity: 2.3,
      hemiSky: 0xd1683c,
      hemiGround: 0xff521a,
      rimColor: 0xff6b30,
      rockColor: 0x33201e,
      accentGlow: 0xff571f,
    },
    platforms: [
      // Central molten core bunker
      ...buildBunker('vf_core', 0, 0, 18, 6.8, 'obsidian'),
      { id: 'vf_mid', x: 0, y: 14.0, w: 14, h: 1.1, depth: 4.8, material: 'steel' },
      ...buildBunker('vf_reactor', 0, 14.6, 12, 6.2, 'obsidian'),
      { id: 'vf_spire', x: 0, y: 28.8, w: 10, h: 0.9, depth: 4.2, material: 'steel' },

      // Left & right obsidian labyrinth wings
      { id: 'vf_wall_l', x: -16.5, y: 3.4, w: 2.2, h: 6.8, depth: 5.0, material: 'obsidian' },
      { id: 'vf_wall_r', x: 16.5, y: 3.4, w: 2.2, h: 6.8, depth: 5.0, material: 'obsidian' },
      ...buildBunker('vf_ch_l', -32.0, 0, 16, 6.5, 'obsidian'),
      ...buildBunker('vf_ch_r', 32.0, 0, 16, 6.5, 'obsidian'),
      { id: 'vf_cat_l', x: -26.0, y: 14.5, w: 14, h: 1.1, depth: 4.8, material: 'steel' },
      { id: 'vf_cat_r', x: 26.0, y: 14.5, w: 14, h: 1.1, depth: 4.8, material: 'steel' },
      { id: 'vf_hi_l', x: -21.0, y: 22.8, w: 11, h: 0.85, depth: 4.0, material: 'steel' },
      { id: 'vf_hi_r', x: 21.0, y: 22.8, w: 11, h: 0.85, depth: 4.0, material: 'steel' },

      // Outer foundry chambers
      { id: 'vf_div_l', x: -49.0, y: 4.6, w: 2.2, h: 9.2, depth: 5.2, material: 'obsidian' },
      { id: 'vf_div_r', x: 49.0, y: 4.6, w: 2.2, h: 9.2, depth: 5.2, material: 'obsidian' },
      ...buildBunker('vf_fd_l', -63.0, 0, 16, 7.0, 'obsidian'),
      ...buildBunker('vf_fd_r', 63.0, 0, 16, 7.0, 'obsidian'),
      { id: 'vf_dk_l', x: -58.0, y: 15.6, w: 14, h: 1.2, depth: 4.8, material: 'steel' },
      { id: 'vf_dk_r', x: 58.0, y: 15.6, w: 14, h: 1.2, depth: 4.8, material: 'steel' },
      { id: 'vf_br_l', x: -45.0, y: 25.0, w: 12, h: 0.85, depth: 4.0, material: 'steel' },
      { id: 'vf_br_r', x: 45.0, y: 25.0, w: 12, h: 0.85, depth: 4.0, material: 'steel' },

      // Volcanic rim citadels
      ...buildBunker('vf_rm_l', -84.0, 0, 14, 7.0, 'obsidian'),
      ...buildBunker('vf_rm_r', 84.0, 0, 14, 7.0, 'obsidian'),
      { id: 'vf_sn_l', x: -82.0, y: 19.2, w: 12, h: 1.2, depth: 4.8, material: 'obsidian' },
      { id: 'vf_sn_r', x: 82.0, y: 19.2, w: 12, h: 1.2, depth: 4.8, material: 'obsidian' },
      { id: 'vf_pk_l', x: -86.0, y: 29.5, w: 9, h: 1.0, depth: 4.2, material: 'steel' },
      { id: 'vf_pk_r', x: 86.0, y: 29.5, w: 9, h: 1.0, depth: 4.2, material: 'steel' },

      // Blast shields
      { id: 'vf_cr1', x: -12.0, y: 0.9, w: 2.0, h: 1.8, depth: 2.2, material: 'obsidian' },
      { id: 'vf_cr2', x: 12.0, y: 0.9, w: 2.0, h: 1.8, depth: 2.2, material: 'obsidian' },
      { id: 'vf_cr3', x: -43.0, y: 0.9, w: 2.2, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'vf_cr4', x: 43.0, y: 0.9, w: 2.2, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'vf_cr5', x: -73.0, y: 0.9, w: 2.2, h: 1.8, depth: 2.2, material: 'crate' },
      { id: 'vf_cr6', x: 73.0, y: 0.9, w: 2.2, h: 1.8, depth: 2.2, material: 'crate' },
    ],
    spawnPoints: [
      { x: -20.5, y: 1.2 },
      { x: 20.5, y: 1.2 },
      { x: -32.0, y: 8.2 },
      { x: 32.0, y: 8.2 },
      { x: -63.0, y: 1.2 },
      { x: 63.0, y: 1.2 },
      { x: -84.0, y: 8.8 },
      { x: 84.0, y: 8.8 },
      { x: -26.0, y: 16.4 },
      { x: 26.0, y: 16.4 },
      { x: -82.0, y: 21.0 },
      { x: 82.0, y: 21.0 },
    ],
    pickupSpawns: [
      { id: 'vf_med_c', x: 0, y: 8.2, kind: 'medkit' },
      { id: 'vf_rock_top', x: 0, y: 30.4, kind: 'rocket' },
      { id: 'vf_med_l', x: -32.0, y: 1.4, kind: 'medkit' },
      { id: 'vf_med_r', x: 32.0, y: 1.4, kind: 'medkit' },
      { id: 'vf_fuel_l', x: -63.0, y: 1.4, kind: 'fuel' },
      { id: 'vf_fuel_r', x: 63.0, y: 1.4, kind: 'fuel' },
      { id: 'vf_med_pk_l', x: -82.0, y: 20.6, kind: 'medkit' },
      { id: 'vf_med_pk_r', x: 82.0, y: 20.6, kind: 'medkit' },
    ],
  },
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
