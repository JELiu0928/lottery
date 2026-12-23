import * as THREE from 'three';
import { theme } from './themes.js';

// 攝影棚式的環境：四周柔和漸層，加一片大柔光箱和一條側光，球上的反光才會乾淨
export const createStudio = (renderer) => {
  const room = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 bottom; uniform vec3 top; varying vec3 vP; void main() { float h = smoothstep(-.6, .8, vP.y); gl_FragColor = vec4(mix(bottom, top, h), 1.); }',
    uniforms: { bottom: { value: new THREE.Color(theme.sky[0]) }, top: { value: new THREE.Color(theme.sky[1]).lerp(new THREE.Color('#ffffff'), 0.5) } },
  }));
  room.add(dome);
  const lamp = (w, h, x, y, z, power) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  lamp(7, 5, -8, 10, 7, 9);
  lamp(2, 9, 13, 3, 1, 5);
  return new THREE.PMREMGenerator(renderer).fromScene(room, 0.015).texture;
};

export const createGround = (y) => {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.ShadowMaterial({ color: theme.shadow[0], opacity: theme.shadow[1] }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = y;
  ground.receiveShadow = true;
  return ground;
};
