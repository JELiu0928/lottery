import * as THREE from 'three';

const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.04, roughness: 0.15, envMapIntensity: 0.6, depthWrite: false });

// 邊緣亮、正面幾乎透明，看起來才像玻璃
const rim = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  vertexShader: `
    varying vec3 vN;
    varying vec3 vV;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.);
      vN = normalMatrix * normal;
      vV = -p.xyz;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    varying vec3 vN;
    varying vec3 vV;
    void main() {
      float f = 1. - abs(dot(normalize(vN), normalize(vV)));
      gl_FragColor = vec4(1., 1., 1., .015 + .75 * smoothstep(.55, 1., f));
    }`,
});

export const addGlass = (parent, geometry, order) => {
  parent.add(Object.assign(new THREE.Mesh(geometry, glass), { renderOrder: order }));
  parent.add(Object.assign(new THREE.Mesh(geometry, rim), { renderOrder: order + 1 }));
};
