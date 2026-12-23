import * as THREE from 'three';
import { theme } from './themes.js';

const COUNT = 300;

// 掛在鏡頭底下，視窗比例改變也一樣從畫面上緣落下
export class Confetti {
  constructor(camera) {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.06, 20), material, COUNT);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 30;
    this.item = new THREE.Object3D();
    this.camera = camera;
    camera.add(this.mesh);
    const color = new THREE.Color();
    for (let i = 0; i < COUNT; i++) this.mesh.setColorAt(i, color.set(theme.confetti[i % theme.confetti.length]));
  }

  begin(parts) {
    this.time = 0;
    this.parts = parts;
    this.mesh.count = parts.length;
    this.mesh.visible = true;
  }

  rain() {
    this.begin(Array.from({ length: COUNT }, () => {
      // 留在號碼球後面，才不會蓋住號碼
      const z = -6.7 - Math.random() * 0.7;
      const h = -z * Math.tan((this.camera.fov * Math.PI) / 360);
      return {
        x: (Math.random() * 2 - 1) * h * this.camera.aspect,
        y: h * (1.05 + Math.random() * 2.6),
        z,
        vx: 0,
        vy: -0.7 - Math.random() * 0.7,
        gravity: 0,
        size: 0.7 + Math.random() * 0.9,
        spin: 1 + Math.random() * 3,
        seed: Math.random() * 6.3,
      };
    }));
  }

  pop() {
    this.begin(Array.from({ length: 44 }, (_, i) => {
      const a = (i / 44) * Math.PI * 2 + Math.random() * 0.2;
      const speed = 2.2 + Math.random() * 2.4;
      return {
        x: Math.cos(a) * 0.8,
        y: Math.sin(a) * 0.8,
        z: -6.8,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed + 1,
        gravity: 3.4,
        size: 0.9 + Math.random() * 1.3,
        spin: 1,
        seed: Math.random() * 6.3,
      };
    }));
  }

  stop() {
    this.mesh.visible = false;
  }

  update(dt) {
    if (!this.mesh.visible) return;
    this.time += dt;
    let isFalling = false;
    this.parts.forEach((p, i) => {
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > -2.4) isFalling = true;
      this.item.position.set(p.x + Math.sin(this.time * 1.6 + p.seed) * 0.1, p.y, p.z);
      this.item.rotation.set(Math.sin(this.time * p.spin + p.seed) * 1.1, Math.cos(this.time * p.spin + p.seed) * 0.8, 0);
      this.item.scale.setScalar(p.size);
      this.item.updateMatrix();
      this.mesh.setMatrixAt(i, this.item.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (!isFalling) this.stop();
  }
}
