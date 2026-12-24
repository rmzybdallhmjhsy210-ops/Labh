import * as THREE from 'three';
import type { MapId } from './types.ts';

export interface ArenaTextures {
  sandMap: THREE.CanvasTexture;
  sandBump: THREE.CanvasTexture;
  sandstoneMap: THREE.CanvasTexture;
  sandstoneBump: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  steelMap: THREE.CanvasTexture;
  crateMap: THREE.CanvasTexture;
  iceMap: THREE.CanvasTexture;
  obsidianMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyTextures: Record<MapId, THREE.CanvasTexture>;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeSkyGradient(stops: [number, string][]): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createArenaTextures(maxAnisotropy: number): ArenaTextures {
  const texList: THREE.CanvasTexture[] = [];

  const finalize = (c: HTMLCanvasElement, isColor: boolean, repeatX = 1, repeatY = 1) => {
    const tex = new THREE.CanvasTexture(c);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    tex.needsUpdate = true;
    texList.push(tex);
    return tex;
  };

  // Desert sand albedo + bump
  const [sandC, sandCtx] = makeCanvas(256, 256);
  const [sandBC, sandBCtx] = makeCanvas(256, 256);
  sandCtx.fillStyle = '#c8a675';
  sandCtx.fillRect(0, 0, 256, 256);
  sandBCtx.fillStyle = '#808080';
  sandBCtx.fillRect(0, 0, 256, 256);
  const r1 = seededRand(11);
  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.14) * 10;
    sandCtx.fillStyle = wave > 0 ? 'rgba(232,208,162,0.16)' : 'rgba(130,96,58,0.14)';
    sandCtx.fillRect(0, y, 256, 2);
    const bv = Math.floor(128 + wave * 3);
    sandBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    sandBCtx.fillRect(0, y, 256, 2);
  }
  for (let i = 0; i < 1800; i++) {
    const x = r1() * 256;
    const y = r1() * 256;
    const light = r1() > 0.5;
    sandCtx.fillStyle = light ? 'rgba(246,232,196,0.22)' : 'rgba(122,88,52,0.18)';
    sandCtx.fillRect(x, y, 2, 2);
    sandBCtx.fillStyle = light ? 'rgba(210,210,210,0.35)' : 'rgba(65,65,65,0.35)';
    sandBCtx.fillRect(x, y, 2, 2);
  }
  const sandMap = finalize(sandC, true, 24, 10);
  const sandBump = finalize(sandBC, false, 24, 10);

  // Stratified sandstone cliff
  const [stC, stCtx] = makeCanvas(256, 256);
  const [stBC, stBCtx] = makeCanvas(256, 256);
  stCtx.fillStyle = '#b47a4f';
  stCtx.fillRect(0, 0, 256, 256);
  stBCtx.fillStyle = '#7e7e7e';
  stBCtx.fillRect(0, 0, 256, 256);
  const r2 = seededRand(27);
  const bands = ['#c38c5e', '#a96f46', '#9a633d', '#ba8256', '#8d5837'];
  for (let y = 0; y < 256; y += 16) {
    const h = 10 + Math.floor(r2() * 14);
    stCtx.fillStyle = bands[Math.floor(r2() * bands.length)];
    stCtx.fillRect(0, y, 256, h);
    stCtx.fillStyle = 'rgba(55,34,18,0.25)';
    stCtx.fillRect(0, y, 256, 2);
    const bv = 90 + Math.floor(r2() * 85);
    stBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    stBCtx.fillRect(0, y, 256, h);
  }
  for (let i = 0; i < 650; i++) {
    stCtx.fillStyle = r2() > 0.5 ? 'rgba(240,200,150,0.12)' : 'rgba(60,36,22,0.15)';
    stCtx.fillRect(r2() * 256, r2() * 256, 6 + r2() * 10, 2);
  }
  const sandstoneMap = finalize(stC, true, 2, 1);
  const sandstoneBump = finalize(stBC, false, 2, 1);

  // Military bunker concrete panels with rivets & warning trim
  const [ccC, ccCtx] = makeCanvas(256, 256);
  const [ccBC, ccBCtx] = makeCanvas(256, 256);
  ccCtx.fillStyle = '#7f7d72';
  ccCtx.fillRect(0, 0, 256, 256);
  ccBCtx.fillStyle = '#909090';
  ccBCtx.fillRect(0, 0, 256, 256);
  const r3 = seededRand(44);
  for (let i = 0; i < 2000; i++) {
    const x = r3() * 256;
    const y = r3() * 256;
    ccCtx.fillStyle = r3() > 0.5 ? 'rgba(220,214,196,0.09)' : 'rgba(34,32,28,0.12)';
    ccCtx.fillRect(x, y, 3, 3);
    ccBCtx.fillStyle = r3() > 0.5 ? 'rgba(190,190,190,0.22)' : 'rgba(85,85,85,0.22)';
    ccBCtx.fillRect(x, y, 3, 3);
  }
  ccCtx.strokeStyle = 'rgba(36,34,29,0.65)';
  ccCtx.lineWidth = 3;
  ccBCtx.strokeStyle = '#303030';
  ccBCtx.lineWidth = 4;
  for (let p = 0; p < 256; p += 128) {
    ccCtx.strokeRect(p + 2, 2, 124, 124);
    ccCtx.strokeRect(p + 2, 130, 124, 124);
    ccBCtx.strokeRect(p + 2, 2, 124, 124);
    ccBCtx.strokeRect(p + 2, 130, 124, 124);
    // Corner rivets
    for (const [rx, ry] of [[p + 12, 12], [p + 116, 12], [p + 12, 116], [p + 116, 116]]) {
      ccCtx.fillStyle = '#3f3d36';
      ccCtx.fillRect(rx - 2, ry - 2, 4, 4);
    }
  }
  ccCtx.fillStyle = 'rgba(218,162,56,0.58)';
  ccCtx.fillRect(0, 0, 256, 10);
  for (let x = -16; x < 272; x += 28) {
    ccCtx.fillStyle = 'rgba(34,30,24,0.72)';
    ccCtx.beginPath();
    ccCtx.moveTo(x, 0);
    ccCtx.lineTo(x + 12, 0);
    ccCtx.lineTo(x + 4, 10);
    ccCtx.lineTo(x - 8, 10);
    ccCtx.closePath();
    ccCtx.fill();
  }
  const concreteMap = finalize(ccC, true, 1, 1);
  const concreteBump = finalize(ccBC, false, 1, 1);

  // Industrial steel grating
  const [smC, smCtx] = makeCanvas(128, 128);
  smCtx.fillStyle = '#3c454b';
  smCtx.fillRect(0, 0, 128, 128);
  smCtx.strokeStyle = '#6d7a84';
  smCtx.lineWidth = 4;
  for (let i = 0; i < 128; i += 24) {
    smCtx.beginPath();
    smCtx.moveTo(0, i);
    smCtx.lineTo(128, i);
    smCtx.moveTo(i, 0);
    smCtx.lineTo(i, 128);
    smCtx.stroke();
  }
  smCtx.fillStyle = '#e0a23b';
  smCtx.fillRect(0, 0, 128, 8);
  smCtx.fillRect(0, 120, 128, 8);
  for (let x = 0; x < 128; x += 24) {
    smCtx.fillStyle = '#212629';
    smCtx.fillRect(x, 0, 10, 8);
    smCtx.fillRect(x + 10, 120, 10, 8);
  }
  const steelMap = finalize(smC, true, 3, 1);

  // Wooden military supply crate
  const [crC, crCtx] = makeCanvas(128, 128);
  crCtx.fillStyle = '#7d6341';
  crCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 22) {
    crCtx.fillStyle = y % 44 === 0 ? 'rgba(92,70,42,0.35)' : 'rgba(148,118,76,0.28)';
    crCtx.fillRect(0, y, 128, 20);
    crCtx.fillStyle = '#4c3a23';
    crCtx.fillRect(0, y + 20, 128, 2);
  }
  crCtx.strokeStyle = '#483b27';
  crCtx.lineWidth = 10;
  crCtx.strokeRect(5, 5, 118, 118);
  crCtx.beginPath();
  crCtx.moveTo(10, 10);
  crCtx.lineTo(118, 118);
  crCtx.stroke();
  crCtx.fillStyle = '#e5bd67';
  crCtx.fillRect(54, 48, 20, 32);
  crCtx.fillStyle = '#3b301f';
  crCtx.fillRect(58, 56, 12, 16);
  const crateMap = finalize(crC, true, 1, 1);

  // Glacial Ice crystal texture
  const [iceC, iceCtx] = makeCanvas(256, 256);
  iceCtx.fillStyle = '#b4dcf2';
  iceCtx.fillRect(0, 0, 256, 256);
  const rIce = seededRand(89);
  for (let i = 0; i < 48; i++) {
    iceCtx.fillStyle = rIce() > 0.5 ? 'rgba(238,249,255,0.42)' : 'rgba(110,168,205,0.32)';
    iceCtx.beginPath();
    const x = rIce() * 256;
    const y = rIce() * 256;
    iceCtx.moveTo(x, y);
    iceCtx.lineTo(x + 28 + rIce() * 44, y - 10 + rIce() * 24);
    iceCtx.lineTo(x + 12 + rIce() * 32, y + 22 + rIce() * 38);
    iceCtx.closePath();
    iceCtx.fill();
  }
  iceCtx.strokeStyle = 'rgba(255,255,255,0.55)';
  iceCtx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    iceCtx.beginPath();
    const sx = rIce() * 256;
    const sy = rIce() * 256;
    iceCtx.moveTo(sx, sy);
    iceCtx.lineTo(sx + (rIce() - 0.5) * 90, sy + (rIce() - 0.5) * 90);
    iceCtx.stroke();
  }
  const iceMap = finalize(iceC, true, 2, 1);

  // Volcanic Obsidian rock with glowing magma cracks
  const [obC, obCtx] = makeCanvas(256, 256);
  obCtx.fillStyle = '#2d2221';
  obCtx.fillRect(0, 0, 256, 256);
  const rOb = seededRand(137);
  for (let i = 0; i < 900; i++) {
    obCtx.fillStyle = rOb() > 0.5 ? 'rgba(72,56,52,0.35)' : 'rgba(20,14,14,0.45)';
    obCtx.fillRect(rOb() * 256, rOb() * 256, 6 + rOb() * 14, 4 + rOb() * 10);
  }
  obCtx.strokeStyle = 'rgba(255,96,34,0.65)';
  obCtx.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    let x = rOb() * 256;
    let y = rOb() * 256;
    obCtx.beginPath();
    obCtx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rOb() - 0.5) * 65;
      y += (rOb() - 0.5) * 45;
      obCtx.lineTo(x, y);
    }
    obCtx.stroke();
  }
  const obsidianMap = finalize(obC, true, 2, 1);

  // Soft radial contact shadow
  const [shC, shCtx] = makeCanvas(128, 128);
  const shGrad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(18, 13, 8, 0.62)');
  shGrad.addColorStop(0.55, 'rgba(18, 13, 8, 0.25)');
  shGrad.addColorStop(1, 'rgba(18, 13, 8, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalize(shC, true, 1, 1);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // Custom painted sky domes for ALL 4 worlds
  const skyTextures: Record<MapId, THREE.CanvasTexture> = {
    canyon_outpost: makeSkyGradient([
      [0.0, '#1f4978'],
      [0.28, '#4a7eb0'],
      [0.52, '#a3becc'],
      [0.68, '#e8cfa6'],
      [0.84, '#d9ab72'],
      [1.0, '#b3824f'],
    ]),
    steel_bridge: makeSkyGradient([
      [0.0, '#1f3347'],
      [0.32, '#3a5772'],
      [0.56, '#6f8ea8'],
      [0.74, '#92abbf'],
      [1.0, '#4f6070'],
    ]),
    snow_citadel: makeSkyGradient([
      [0.0, '#2a5a85'],
      [0.3, '#5e96c2'],
      [0.56, '#a9d0eb'],
      [0.76, '#d9eefc'],
      [1.0, '#b0cee3'],
    ]),
    volcano_foundry: makeSkyGradient([
      [0.0, '#140c0c'],
      [0.32, '#2d1613'],
      [0.58, '#5c2317'],
      [0.78, '#963419'],
      [0.92, '#c84b1e'],
      [1.0, '#5e1e10'],
    ]),
  };
  Object.values(skyTextures).forEach((t) => texList.push(t));

  return {
    sandMap,
    sandBump,
    sandstoneMap,
    sandstoneBump,
    concreteMap,
    concreteBump,
    steelMap,
    crateMap,
    iceMap,
    obsidianMap,
    contactShadow,
    skyTextures,
    dispose: () => {
      texList.forEach((t) => t.dispose());
    },
  };
}
