import { Vector3, Quaternion } from 'three';
import { BALL_R } from './layout.js';

const GRAVITY = 15;
const STEP = 1 / 120;
const MAX_SPEED = 15;
const d = new Vector3();
const n = new Vector3();
const q = new Quaternion();

export class Physics {
  constructor(onHit, shape) {
    this.shape = shape;
    this.bodies = [];
    this.blow = 0;
    this.time = 0;
    this.rest = 0;
    this.nudgeAt = 2;
    this.onHit = onHit;
  }

  add(mesh) {
    const body = { mesh, p: mesh.position, v: new Vector3(), w: new Vector3(), held: false, seed: Math.random() * 100 };
    this.bodies.push(body);
    return body;
  }

  remove(body) {
    this.bodies = this.bodies.filter((b) => b !== body);
  }

  update(dt) {
    this.rest = Math.min(this.rest + dt, STEP * 6);
    while (this.rest >= STEP) {
      this.step(STEP);
      this.rest -= STEP;
    }
  }

  bounce(b, normal, depth, elastic) {
    b.p.addScaledVector(normal, depth);
    const vn = b.v.dot(normal);
    if (vn >= 0) return;
    b.v.addScaledVector(normal, -vn * (1 + (vn < -0.8 ? elastic : 0)));
    if (vn < -1.5) this.onHit(-vn);
  }

  step(dt) {
    this.time += dt;
    const { bodies, blow, time, shape } = this;

    if (blow < 0.01 && time > this.nudgeAt && bodies.length) {
      const b = bodies[(Math.random() * bodies.length) | 0];
      b.v.y += 3.2;
      b.v.x += (Math.random() - 0.5) * 1.5;
      b.v.z += (Math.random() - 0.5) * 1.5;
      this.nudgeAt = time + 1.5 + Math.random() * 2;
    }

    for (const b of bodies) {
      if (b.held) continue;
      const { p, v, w } = b;
      v.y -= GRAVITY * dt;
      if (blow > 0.01) {
        const rho = Math.hypot(p.x, p.z) + 0.001;
        const jet = Math.exp(-((rho / 1.5) ** 2));
        const gust = 0.65 + 0.55 * Math.sin(time * 5 + b.seed * 7);
        v.y += blow * (72 * jet * gust * Math.max(0, 1 - p.y / (shape.top + 1)) + 12 * gust) * dt;
        // 外圈往中間吸，球才會一直循環回到風口，不會停在邊上
        const pull = blow * (p.y < shape.mid - 1 ? -22 : 10) * dt;
        const swirl = blow * 9 * Math.sin(time * 0.9 + p.y) * dt;
        v.x += (p.x / rho) * pull - (p.z / rho) * swirl + (Math.random() - 0.5) * blow * 1.6;
        v.z += (p.z / rho) * pull + (p.x / rho) * swirl + (Math.random() - 0.5) * blow * 1.6;
      }
      v.multiplyScalar(1 - (blow > 0.01 ? 0.5 : 0.9) * dt);
      v.clampLength(0, MAX_SPEED);
      p.addScaledVector(v, dt);

      const speed = w.length();
      if (speed > 0.01) b.mesh.quaternion.premultiply(q.setFromAxisAngle(d.copy(w).divideScalar(speed), speed * dt));
    }

    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        d.subVectors(b.p, a.p);
        const l2 = d.lengthSq();
        if (l2 >= 4 * BALL_R * BALL_R || l2 === 0) continue;
        const l = Math.sqrt(l2);
        d.divideScalar(l);
        const depth = 2 * BALL_R - l;
        const ma = a.held ? 0 : b.held ? 1 : 0.5;
        const mb = b.held ? 0 : a.held ? 1 : 0.5;
        a.p.addScaledVector(d, -depth * ma * 0.8);
        b.p.addScaledVector(d, depth * mb * 0.8);
        const rel = d.dot(n.subVectors(b.v, a.v));
        if (rel >= 0) continue;
        const impulse = -rel * (rel < -0.8 ? 1.8 : 1);
        a.v.addScaledVector(d, -impulse * ma);
        b.v.addScaledVector(d, impulse * mb);
        if (rel < -1.5) this.onHit(-rel);
      }
    }

    for (const b of bodies) {
      if (b.held) continue;
      const { p, v, w } = b;
      const rho = Math.hypot(p.x, p.z);
      const gap = p.y - BALL_R - shape.floor(rho);
      if (gap < 0) {
        n.set(-0.1 * p.x, 1, -0.1 * p.z).normalize();
        this.bounce(b, n, -gap, 0.55);
        v.multiplyScalar(1 - (blow > 0.01 ? 0.2 : 1.6) * dt);
        w.set(v.z / BALL_R, 0, -v.x / BALL_R);
      }
      shape.walls(p, (normal, depth) => {
        this.bounce(b, normal, depth, 0.7);
        w.set(v.z, (Math.random() - 0.5) * 6, -v.x).multiplyScalar(1.2);
      });
    }
  }
}
