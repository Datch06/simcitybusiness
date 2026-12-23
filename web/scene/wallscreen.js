// The big screen of the boss office: the piece to look at, the question to answer, or the company.
import * as THREE from '../vendor/three/three.module.js';
import { wrap, FONT } from './screens.js';

const W = 1024, H = 494;

export function createWallScreen(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  scene.add(mesh);
  let signature = '';

  function text(str, x, y, width, size, weight, color, lines) {
    g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = 'left';
    const out = wrap(g, str, width, lines);
    out.forEach((l, i) => g.fillText(l, x, y + i * size * 1.22));
    return y + out.length * size * 1.22;
  }
  const box = (x, y, w, h, r, color) => { g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };

  function show(content) {
    const next = JSON.stringify(content);
    if (next === signature) return;
    signature = next;
    const { kind } = content;
    const bg = kind === 'delivery' ? '#2f7d4c' : kind === 'question' ? '#d7782f' : '#244a52';
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (kind === 'delivery') {
      box(36, 32, W - 72, H - 64, 28, '#fbf6e8');
      let y = text(content.title, 80, 108, W - 320, 56, 800, '#23402c', 2);
      y = text(content.summary, 80, y + 12, W - 300, 32, 500, '#4d5a4c', 4);
      (content.files || []).slice(0, 4).forEach((f, i) => {
        const x = 80 + i * 222;
        box(x, H - 122, 206, 58, 14, '#e6efd9');
        text(f, x + 16, H - 84, 180, 25, 700, '#2f6a43', 1);
      });
      g.fillStyle = '#3f9a5c'; g.beginPath(); g.arc(W - 138, 134, 62, 0, 7); g.fill();
      g.strokeStyle = '#f4ffe9'; g.lineWidth = 16; g.lineCap = g.lineJoin = 'round';
      g.beginPath(); g.moveTo(W - 166, 134); g.lineTo(W - 147, 156); g.lineTo(W - 108, 110); g.stroke();
    } else if (kind === 'question') {
      box(36, 32, W - 72, H - 64, 28, '#fff5e0');
      let y = text(content.title, 80, 92, W - 160, 30, 700, '#a2541c', 1);
      y = text(content.text, 80, y + 34, W - 160, 48, 800, '#4a2c18', 4);
      (content.options || []).slice(0, 3).forEach((o, i) => {
        const x = 80 + i * 292;
        box(x, H - 138, 276, 68, 34, '#f4c473');
        text(o, x + 26, H - 94, 224, 27, 700, '#4a2c18', 1);
      });
    } else {
      text(content.name, 72, 130, W - 144, 66, 800, '#fdf2d8', 2);
      text(content.stats, 72, 270, W - 144, 46, 700, '#f2c879', 1);
      (content.bars || []).forEach((v, i) => {
        box(72 + i * 74, H - 56 - v * 130, 50, v * 130 + 4, 10, ['#8fd0bd', '#f2a77d', '#f2c879'][i % 3]);
      });
    }
    texture.needsUpdate = true;
  }

  function place(wall) {
    mesh.visible = !!wall;
    if (!wall) return;
    mesh.position.set(wall.x, wall.y, wall.z);
    mesh.scale.set(wall.w, wall.h, 1);
  }

  return { show, place, dispose: () => { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); texture.dispose(); } };
}
