import * as THREE from 'three';

export interface ArenaTextures {
  sandMap: THREE.CanvasTexture;
  sandBump: THREE.CanvasTexture;
  sandstoneMap: THREE.CanvasTexture;
  sandstoneBump: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  steelMap: THREE.CanvasTexture;
  crateMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyTexture: THREE.CanvasTexture;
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
  const sandMap = finalize(sandC, true, 12, 8);
  const sandBump = finalize(sandBC, false, 12, 8);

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

  // Military bunker concrete panels
  const [ccC, ccCtx] = makeCanvas(256, 256);
  const [ccBC, ccBCtx] = makeCanvas(256, 256);
  ccCtx.fillStyle = '#8b887b';
  ccCtx.fillRect(0, 0, 256, 256);
  ccBCtx.fillStyle = '#909090';
  ccBCtx.fillRect(0, 0, 256, 256);
  const r3 = seededRand(44);
  for (let i = 0; i < 2000; i++) {
    const x = r3() * 256;
    const y = r3() * 256;
    ccCtx.fillStyle = r3() > 0.5 ? 'rgba(220,214,196,0.08)' : 'rgba(42,40,34,0.1)';
    ccCtx.fillRect(x, y, 3, 3);
    ccBCtx.fillStyle = r3() > 0.5 ? 'rgba(180,180,180,0.2)' : 'rgba(90,90,90,0.2)';
    ccBCtx.fillRect(x, y, 3, 3);
  }
  // Panel seam lines & rivets
  ccCtx.strokeStyle = 'rgba(46,43,36,0.55)';
  ccCtx.lineWidth = 3;
  ccBCtx.strokeStyle = '#303030';
  ccBCtx.lineWidth = 4;
  for (let p = 0; p < 256; p += 128) {
    ccCtx.strokeRect(p + 2, 2, 124, 124);
    ccCtx.strokeRect(p + 2, 130, 124, 124);
    ccBCtx.strokeRect(p + 2, 2, 124, 124);
    ccBCtx.strokeRect(p + 2, 130, 124, 124);
  }
  // Hazard stripe along top edge accent
  ccCtx.fillStyle = 'rgba(209,158,64,0.5)';
  ccCtx.fillRect(0, 0, 256, 10);
  for (let x = -16; x < 272; x += 28) {
    ccCtx.fillStyle = 'rgba(40,36,28,0.65)';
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
  smCtx.fillStyle = '#474f54';
  smCtx.fillRect(0, 0, 128, 128);
  smCtx.strokeStyle = '#68737a';
  smCtx.lineWidth = 4;
  for (let i = 0; i < 128; i += 24) {
    smCtx.beginPath();
    smCtx.moveTo(0, i);
    smCtx.lineTo(128, i);
    smCtx.moveTo(i, 0);
    smCtx.lineTo(i, 128);
    smCtx.stroke();
  }
  smCtx.fillStyle = '#d49a3a';
  smCtx.fillRect(0, 0, 128, 8);
  smCtx.fillRect(0, 120, 128, 8);
  for (let x = 0; x < 128; x += 24) {
    smCtx.fillStyle = '#262b2e';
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

  // Soft radial contact shadow
  const [shC, shCtx] = makeCanvas(128, 128);
  const shGrad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(18, 13, 8, 0.55)');
  shGrad.addColorStop(0.55, 'rgba(18, 13, 8, 0.22)');
  shGrad.addColorStop(1, 'rgba(18, 13, 8, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalize(shC, true, 1, 1);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // Golden hour desert sky gradient dome
  const [skyC, skyCtx] = makeCanvas(64, 512);
  const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0.0, '#2a5a8c');
  skyGrad.addColorStop(0.28, '#5587b8');
  skyGrad.addColorStop(0.52, '#a8c2ce');
  skyGrad.addColorStop(0.68, '#ead0a8');
  skyGrad.addColorStop(0.82, '#e2b67c');
  skyGrad.addColorStop(1.0, '#c2935d');
  skyCtx.fillStyle = skyGrad;
  skyCtx.fillRect(0, 0, 64, 512);
  const skyTexture = new THREE.CanvasTexture(skyC);
  skyTexture.colorSpace = THREE.SRGBColorSpace;
  texList.push(skyTexture);

  return {
    sandMap,
    sandBump,
    sandstoneMap,
    sandstoneBump,
    concreteMap,
    concreteBump,
    steelMap,
    crateMap,
    contactShadow,
    skyTexture,
    dispose: () => {
      texList.forEach((t) => t.dispose());
    },
  };
}
