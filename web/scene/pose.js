// Body poses as plain numbers, in the person's own space (facing +z, +x is their left).
export const STAND_Y = 0.42;
export const SIT_Y = 0.305;
export const STRIDE = 0.15;

const NEUTRAL = {
  py: STAND_Y, pz: 0, tp: 0.02, ty: 0, tr: 0, hp: 0.02, hy: 0, hr: 0,
  lx: 0.235, ly: 0.43, lz: 0.03, rx: -0.235, ry: 0.43, rz: 0.03,
  ax: 0.092, ay: 0.05, az: 0, bx: -0.092, by: 0.05, bz: 0,
  mouth: 0.25, lift: 0,
};
export const POSE_KEYS = Object.keys(NEUTRAL);
export const neutral = () => ({ ...NEUTRAL });

const sin = Math.sin, max = Math.max, abs = Math.abs;

function seated(p) {
  p.py = SIT_Y; p.pz = -0.02;
  p.az = p.bz = 0.19; p.ax = 0.1; p.bx = -0.1;
  p.lx = 0.14; p.rx = -0.14; p.ly = p.ry = 0.38; p.lz = p.rz = 0.16;
}

// `t` is the person's own clock; `seat` says whether they are sitting on something.
export function pose(p, action, t, seat) {
  Object.assign(p, NEUTRAL);
  const breathe = sin(t * 1.7);
  if (seat) seated(p);
  p.py += breathe * 0.004;
  p.hr = sin(t * 0.43) * 0.04;
  const shoulder = p.py + 0.26;
  switch (action) {
    case 'type': {
      p.tp = 0.13; p.hp = 0.2; p.hy = sin(t * 0.6) * 0.12;
      p.lx = 0.1; p.rx = -0.1; p.lz = p.rz = 0.29;
      const burst = sin(t * 0.9) > -0.7 ? 1 : 0;
      p.ly = 0.525 + burst * max(0, sin(t * 13)) * 0.03;
      p.ry = 0.525 + burst * max(0, sin(t * 13 + 2.4)) * 0.03;
      p.lx += sin(t * 3.1) * 0.02; p.rx += sin(t * 2.7) * 0.02;
      break;
    }
    case 'raise': {
      // Right hand up, waving a little.
      p.rx = -0.42 + sin(t * 5) * 0.05; p.ry = shoulder + 0.27; p.rz = 0.05;
      p.hp = -0.08; p.tr = 0.05; p.mouth = 0.55;
      break;
    }
    case 'talk': {
      p.lx = 0.2 + sin(t * 2.3) * 0.05; p.rx = -0.2 - sin(t * 1.9 + 1) * 0.05;
      p.ly = shoulder - 0.12 + sin(t * 3.4) * 0.05; p.ry = shoulder - 0.14 + sin(t * 2.6 + 2) * 0.06;
      p.lz = p.rz = 0.21; p.hp = sin(t * 4) * 0.05; p.hy = sin(t * 1.2) * 0.15;
      p.mouth = 0.3 + abs(sin(t * 9)) * 0.9;
      break;
    }
    case 'listen': {
      p.hp = 0.03 + max(0, sin(t * 2.2)) * 0.11; p.tp = -0.03;
      if (!seat) { p.lx = 0.05; p.rx = -0.05; p.ly = p.ry = 0.46; p.lz = p.rz = 0.17; }
      break;
    }
    case 'hold': {
      // Waiting in line with the sheet against the chest.
      p.lx = 0.12; p.rx = -0.12; p.ly = p.ry = shoulder - 0.13; p.lz = p.rz = 0.2;
      p.tr = sin(t * 0.8) * 0.03; p.hy = sin(t * 0.5) * 0.3;
      break;
    }
    case 'present': {
      p.lx = 0.135; p.rx = -0.135; p.lz = p.rz = 0.265;
      p.ly = p.ry = shoulder - 0.05 + sin(t * 2) * 0.02;
      p.hp = -0.1; p.mouth = 0.3 + abs(sin(t * 7)) * 0.8;
      p.hy = sin(t * 0.9) * 0.12;
      break;
    }
    case 'celebrate': {
      const jump = abs(sin(t * 7));
      p.py = STAND_Y; p.pz = 0; p.lift = jump * 0.16;
      p.az = p.bz = 0; p.ay = p.by = 0.05 + jump * 0.03;
      p.lx = 0.34; p.rx = -0.34; p.ly = p.ry = STAND_Y + 0.56 + sin(t * 14) * 0.03; p.lz = p.rz = 0.04;
      p.hp = -0.18; p.mouth = 1.2; p.tr = sin(t * 7) * 0.06;
      break;
    }
    case 'drink': {
      const sip = max(0, sin(t * 0.85) - 0.55) / 0.45;
      p.rx = -0.14 + sip * 0.1; p.ry = shoulder - 0.13 + sip * 0.17; p.rz = 0.2 + sip * 0.09;
      p.hp = -sip * 0.2; p.hy = sin(t * 0.33) * 0.35 * (1 - sip);
      break;
    }
    case 'relax': {
      p.tp = -0.12; p.hp = 0.06; p.hy = sin(t * 0.37) * 0.45;
      p.az += sin(t * 0.8) * 0.02;
      break;
    }
    case 'ready': {
      // Sitting proudly next to a finished piece.
      p.tp = -0.14; p.hp = -0.05; p.lx = 0.2; p.rx = -0.2; p.ly = p.ry = 0.46; p.lz = p.rz = 0.08;
      p.hy = sin(t * 0.5) * 0.25; p.mouth = 0.7;
      break;
    }
    default:
      p.hy = sin(t * 0.31) * 0.3;
  }
  return p;
}

// Walk cycle: `u` is the cycle position (0..1). Feet in contact move back at exactly the body speed.
export function walk(p, u, t, holding) {
  Object.assign(p, NEUTRAL);
  const foot = (phase) => {
    const k = ((phase % 1) + 1) % 1;
    if (k < 0.5) return [STRIDE - k * 4 * STRIDE, 0.05];
    const s = (k - 0.5) * 2, e = s * s * (3 - 2 * s);
    return [-STRIDE + e * 2 * STRIDE, 0.05 + sin(s * Math.PI) * 0.085];
  };
  [p.az, p.ay] = foot(u);
  [p.bz, p.by] = foot(u + 0.5);
  const swing = sin(u * Math.PI * 2);
  p.py = STAND_Y - 0.025 + abs(sin(u * Math.PI * 2)) * 0.028;
  p.tp = 0.1; p.ty = swing * 0.1; p.tr = sin(u * Math.PI * 2 + 1.2) * 0.035;
  p.hp = 0.0; p.hy = -swing * 0.06;
  p.lz = -swing * 0.15; p.rz = swing * 0.15;
  p.ly = 0.44 + max(0, -swing) * 0.04; p.ry = 0.44 + max(0, swing) * 0.04;
  if (holding) { p.lx = 0.12; p.rx = -0.12; p.ly = p.ry = 0.56; p.lz = p.rz = 0.21; }
  return p;
}
