export type ControlId =
  | 'movePad'
  | 'aimPad'
  | 'jetBtn'
  | 'zoomBtn'
  | 'weaponBtn'
  | 'grenadeBtn'
  | 'reloadBtn'
  | 'dashBtn';

export interface ControlPos {
  /** Center X position as percentage of viewport width (0..100). */
  xPct: number;
  /** Center Y position as percentage of viewport height (0..100). */
  yPct: number;
}

export type ControlLayout = Record<ControlId, ControlPos>;

export const CONTROL_LAYOUT_STORAGE_KEY = 'sky_commando_control_layout_v1';

export const CONTROL_IDS: ControlId[] = [
  'movePad',
  'aimPad',
  'jetBtn',
  'zoomBtn',
  'weaponBtn',
  'grenadeBtn',
  'reloadBtn',
  'dashBtn',
];

export const CONTROL_LABELS_AR: Record<ControlId, string> = {
  movePad: 'الحركة',
  aimPad: 'التصويب',
  jetBtn: 'النفاث',
  zoomBtn: 'منظار',
  weaponBtn: 'السلاح',
  grenadeBtn: 'قنبلة',
  reloadBtn: 'الذخيرة',
  dashBtn: 'اندفاع',
};

/** Default Arabic RTL layout: movement & jetpack on right, aim/fire & scope on left. */
export const DEFAULT_CONTROL_LAYOUT: ControlLayout = {
  movePad: { xPct: 83, yPct: 82 },
  aimPad: { xPct: 17, yPct: 82 },
  jetBtn: { xPct: 86, yPct: 58 },
  zoomBtn: { xPct: 28, yPct: 56 },
  weaponBtn: { xPct: 22, yPct: 68 },
  grenadeBtn: { xPct: 52, yPct: 68 },
  reloadBtn: { xPct: 78, yPct: 68 },
  dashBtn: { xPct: 13, yPct: 56 },
};

export function clampControlPos(pos: ControlPos, id: ControlId): ControlPos {
  const isPad = id === 'movePad' || id === 'aimPad';
  const minX = isPad ? 12 : 8;
  const maxX = isPad ? 88 : 92;
  const minY = isPad ? 22 : 16;
  const maxY = isPad ? 89 : 92;
  return {
    xPct: Math.round(Math.max(minX, Math.min(maxX, pos.xPct)) * 10) / 10,
    yPct: Math.round(Math.max(minY, Math.min(maxY, pos.yPct)) * 10) / 10,
  };
}

export function cloneLayout(layout: ControlLayout): ControlLayout {
  const out = {} as ControlLayout;
  for (const id of CONTROL_IDS) {
    out[id] = { xPct: layout[id].xPct, yPct: layout[id].yPct };
  }
  return out;
}

/** Mirror a single control horizontally across the screen center (left <-> right), swapping with any occupant to prevent overlap. */
export function flipControlSide(layout: ControlLayout, id: ControlId): ControlLayout {
  const next = cloneLayout(layout);
  const target = clampControlPos({ xPct: 100 - next[id].xPct, yPct: next[id].yPct }, id);
  const occupant = CONTROL_IDS.find(
    (otherId) =>
      otherId !== id &&
      Math.hypot(next[otherId].xPct - target.xPct, next[otherId].yPct - target.yPct) < 10
  );
  if (occupant) {
    next[occupant] = clampControlPos(next[id], occupant);
  }
  next[id] = target;
  return next;
}

/** Swap movement pad and aim/fire pad positions with each other. */
export function swapMoveAndAimPads(layout: ControlLayout): ControlLayout {
  const next = cloneLayout(layout);
  const tmp = { ...next.movePad };
  next.movePad = clampControlPos(next.aimPad, 'movePad');
  next.aimPad = clampControlPos(tmp, 'aimPad');
  return next;
}

/** Flip the entire control layout horizontally (full left/right hand mirror). */
export function mirrorControlLayout(layout: ControlLayout): ControlLayout {
  const next = cloneLayout(layout);
  for (const id of CONTROL_IDS) {
    next[id] = clampControlPos({ xPct: 100 - next[id].xPct, yPct: next[id].yPct }, id);
  }
  return next;
}

/** Parse a serialized layout safely, falling back to defaults for missing/invalid entries. */
export function parseControlLayout(raw: string | null): ControlLayout {
  if (!raw) return cloneLayout(DEFAULT_CONTROL_LAYOUT);
  try {
    const parsed = JSON.parse(raw) as Partial<Record<ControlId, Partial<ControlPos>>>;
    const out = cloneLayout(DEFAULT_CONTROL_LAYOUT);
    for (const id of CONTROL_IDS) {
      const entry = parsed?.[id];
      if (
        entry &&
        typeof entry.xPct === 'number' &&
        Number.isFinite(entry.xPct) &&
        typeof entry.yPct === 'number' &&
        Number.isFinite(entry.yPct)
      ) {
        out[id] = clampControlPos({ xPct: entry.xPct, yPct: entry.yPct }, id);
      }
    }
    return out;
  } catch {
    return cloneLayout(DEFAULT_CONTROL_LAYOUT);
  }
}

export function loadControlLayout(): ControlLayout {
  try {
    return parseControlLayout(localStorage.getItem(CONTROL_LAYOUT_STORAGE_KEY));
  } catch {
    return cloneLayout(DEFAULT_CONTROL_LAYOUT);
  }
}

export function saveControlLayout(layout: ControlLayout): void {
  try {
    localStorage.setItem(CONTROL_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // ignore storage quota errors
  }
}

export function getHorizontalSide(pos: ControlPos): 'left' | 'right' {
  return pos.xPct < 50 ? 'left' : 'right';
}
