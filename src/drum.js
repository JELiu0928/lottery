import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BALL_R } from './layout.js';
import { addGlass } from './glass.js';
import { canvasTexture } from './canvas.js';

const DRUM_R = 2.3;
const DRUM_H = 7.6;
const LIMIT = DRUM_R - BALL_R - 0.05;
const CEIL = DRUM_H - 0.1 - BALL_R;
const GROUND_Y = -1.6;

const ARM_X = 0.75;
const PANEL_X = 2.8;
const PANEL_END = 7.7;
const PIN_X = PANEL_END - 0.2;
const SLOPE = 0.1;

const floor = (rho) => 0.1 + 0.04 * rho * rho;
// 軌道在黑色面板頂端，往右下斜，球靠自己的重量滾到右邊的白色擋針
const ledgeY = (x) => 8.45 - (x - ARM_X) * SLOPE;
const onTrack = (x) => new THREE.Vector3(x, ledgeY(x) + BALL_R * Math.hypot(1, SLOPE), 0);
const slotX = (i) => PIN_X - 0.06 - BALL_R - i * (BALL_R * 2 + 0.02);
const DROP_X = 1.1;
const normal = new THREE.Vector3();
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export const createDrum = () => {
  const group = new THREE.Group();
  const add = (geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const box = (w, h, d, r, material, x, y, z) => {
    const mesh = add(new RoundedBoxGeometry(w, h, d, 4, r), material);
    mesh.position.set(x, y, z);
    return mesh;
  };
  const plate = (points, depth, z) => {
    const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 1 });
    geometry.translate(0, 0, z);
    return geometry;
  };

  const yellow = new THREE.MeshPhysicalMaterial({ color: '#ffd400', roughness: 0.6 });
  const black = new THREE.MeshPhysicalMaterial({ color: '#0b0b0d', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.7 });
  const fitting = new THREE.MeshPhysicalMaterial({ color: '#1b1b1f', roughness: 0.5 });
  const steel = new THREE.MeshPhysicalMaterial({ color: '#d5d9e0', metalness: 0.8, roughness: 0.3 });
  const white = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.4 });

  box(12.6, -GROUND_Y, 6.4, 0.18, yellow, 2.7, GROUND_Y / 2, 0);

  // 直筒：厚底座、筒身、上蓋都是透明壓克力
  const bowl = [];
  for (let i = 0; i <= 20; i++) bowl.push(new THREE.Vector2((DRUM_R * i) / 20, floor((DRUM_R * i) / 20)));
  const bottom = add(new THREE.LatheGeometry(bowl, 96), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.3, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
  bottom.castShadow = false;
  const cylinder = (r, h, y, order, open = false) => {
    const geometry = new THREE.CylinderGeometry(r, r, h, 96, 1, open);
    geometry.translate(0, y, 0);
    addGlass(group, geometry, order);
  };
  cylinder(DRUM_R + 0.22, 0.2, 0.11, 1);
  cylinder(DRUM_R, DRUM_H, DRUM_H / 2, 3, true);
  cylinder(DRUM_R - 0.08, DRUM_H, DRUM_H / 2, 3, true);
  cylinder(DRUM_R + 0.18, 0.2, DRUM_H + 0.06, 5);
  cylinder(0.55, 0.5, DRUM_H + 0.4, 5, true);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 16), fitting).position.set(Math.cos(a) * (DRUM_R + 0.1), 0.25, Math.sin(a) * (DRUM_R + 0.1));
  }
  [35, 145, 215, 325].forEach((deg) => {
    const a = (deg * Math.PI) / 180;
    const clamp = box(0.34, 0.42, 0.3, 0.05, fitting, Math.cos(a) * (DRUM_R - 0.05), DRUM_H + 0.33, Math.sin(a) * (DRUM_R - 0.05));
    clamp.rotation.y = -a;
  });

  // 上蓋的弧形導板：球被吹上來後順著弧度轉進右邊的軌道
  const guide = new THREE.QuadraticBezierCurve(new THREE.Vector2(-1.75, DRUM_H + 0.18), new THREE.Vector2(-0.7, 9.65), new THREE.Vector2(1.7, 9.55)).getPoints(32);
  const guideShape = new THREE.Shape([...guide, ...guide.map((p) => new THREE.Vector2(p.x + 0.03, p.y - 0.12)).reverse()]);
  const guideGeometry = new THREE.ExtrudeGeometry(guideShape, { depth: 1.1, bevelEnabled: false });
  guideGeometry.translate(0, 0, -0.55);
  addGlass(group, guideGeometry, 7);

  // 黑色面板連著伸到筒子上方的長臂，前面沒有擋板，球才看得到
  const lip = (x) => ledgeY(x) - 0.03;
  add(plate([[ARM_X, lip(ARM_X)], [PANEL_END, lip(PANEL_END)], [PANEL_END, 0.05], [PANEL_X, 0.05], [PANEL_X, lip(PANEL_X) - 0.6], [ARM_X, lip(ARM_X) - 0.22]], 1.04, -0.52), black);
  add(plate([[ARM_X, lip(ARM_X) - 0.2], [PANEL_END, lip(PANEL_END) - 0.2], [PANEL_END, ledgeY(PANEL_END) + 1.05], [ARM_X, ledgeY(ARM_X) + 1.05]], 0.08, -0.62), black);
  // 亮面黑板映出攝影棚的直條光影，沒有這層會像一塊純黑色塊
  const sheen = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
  sheen.map = canvasTexture(512, (c) => {
    [[0.02, 0.1, 0.1], [0.34, 0.16, 0.13], [0.55, 0.07, 0.07], [0.8, 0.18, 0.1]].forEach(([x, w, a]) => {
      const g = c.createLinearGradient(x * 512, 0, (x + w) * 512, 0);
      g.addColorStop(0, 'rgba(255,240,225,0)');
      g.addColorStop(0.5, `rgba(255,240,225,${a})`);
      g.addColorStop(1, 'rgba(255,240,225,0)');
      c.fillStyle = g;
      c.fillRect(x * 512, 0, w * 512, 512);
    });
    const glow = c.createLinearGradient(0, 440, 0, 512);
    glow.addColorStop(0, 'rgba(255,225,150,0)');
    glow.addColorStop(1, 'rgba(255,225,150,.38)');
    c.fillStyle = glow;
    c.fillRect(0, 440, 512, 72);
  });
  const sheenH = lip(PANEL_END) - 0.1;
  const sheet = add(new THREE.PlaneGeometry(PANEL_END - PANEL_X, sheenH), sheen);
  sheet.castShadow = false;
  sheet.position.set((PANEL_END + PANEL_X) / 2, sheenH / 2 + 0.06, 0.56);
  box(PANEL_END - PANEL_X + 0.1, 0.14, 1.2, 0.03, steel, (PANEL_END + PANEL_X) / 2, 0.08, 0);
  const pin = add(new THREE.CylinderGeometry(0.06, 0.06, 0.75, 20), white);
  pin.rotation.x = Math.PI / 2;
  pin.position.set(PIN_X, onTrack(PIN_X).y, -0.15);
  [[PANEL_X + 0.3, 6.9], [PANEL_X + 0.3, 1.9], [PANEL_END - 0.3, 6.9], [PANEL_END - 0.3, 0.6]].forEach(([x, y]) => {
    const screw = add(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 16), steel);
    screw.rotation.x = Math.PI / 2;
    screw.position.set(x, y, 0.56);
  });

  // 筒子和面板中間的接管
  const pipe = new THREE.CylinderGeometry(0.2, 0.2, PANEL_X - DRUM_R + 0.1, 32, 1, true);
  pipe.rotateZ(Math.PI / 2);
  pipe.translate((PANEL_X + DRUM_R) / 2, 2.4, 0);
  addGlass(group, pipe, 5);
  [2.05, 2.75, 6.4].forEach((y) => box(0.3, 0.16, 0.24, 0.04, steel, PANEL_X - 0.12, y, 0.1));

  const sign = new THREE.MeshBasicMaterial({ toneMapped: false });
  sign.map = canvasTexture(256, (c) => {
    c.fillStyle = '#c4252b';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = c.strokeStyle = '#ffffff';
    c.lineWidth = 12;
    c.beginPath();
    c.arc(128, 128, 94, 0, Math.PI * 2);
    c.stroke();
    c.font = '400 124px Huninn, "Microsoft JhengHei", sans-serif';
    c.textAlign = 'center';
    const m = c.measureText('獎');
    c.fillText('獎', 128, 128 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  });
  add(new THREE.BoxGeometry(1.3, 1.3, 0.08), sign).position.set(PANEL_X + 0.55, 0.68, 0.72);

  return {
    group,
    groundY: GROUND_Y,
    view: { x: 2.7, wide: 3.8, tall: 6, zoom: 0.86 },
    drop: onTrack(DROP_X),
    shape: {
      top: DRUM_H,
      mid: DRUM_H / 2,
      floor,
      walls: (p, hit) => {
        const rho = Math.hypot(p.x, p.z);
        if (rho > LIMIT) hit(normal.set(-p.x / rho, 0, -p.z / rho), rho - LIMIT);
        if (p.y > CEIL) hit(normal.set(0, -1, 0), p.y - CEIL);
      },
    },
    spawn: (n, max) => {
      const a = n * 2.4;
      const r = 0.2 + (n % 7) * 0.26;
      return v3(Math.cos(a) * r, 0.9 + (n / max) * 3.6, Math.sin(a) * r);
    },
    exitTime: 1.5,
    rollTime: 1.9,
    exitPath: (from) => [
      from,
      v3(0, DRUM_H - 1, 0),
      v3(0, DRUM_H + 0.3, 0),
      v3(0.3, DRUM_H + 1.1, 0),
      onTrack(DROP_X),
    ],
    slot: (i) => onTrack(slotX(i)),
    trayAt: (i, t) => onTrack(DROP_X + (slotX(i) - DROP_X) * t),
    update: (time, blow) => {
      group.position.x = Math.sin(time * 70) * 0.012 * blow;
      group.position.y = Math.sin(time * 83) * 0.009 * blow;
    },
  };
};
