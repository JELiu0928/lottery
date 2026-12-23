import * as THREE from 'three';
import { BALL_R } from './layout.js';
import { canvasTexture } from './canvas.js';
import { pick } from './themes.js';

// 號碼印在上下左右前後六面；貼圖只當遮罩用，縮小時數字邊緣才不會有雜色
const LABEL_SHADER = /* glsl */ `
#include <color_fragment>
float inkMask;
{
  vec3 o = normalize(vLocal);
  vec3 a = abs(o);
  vec2 spot = a.z >= max(a.x, a.y) ? vec2(o.x * sign(o.z), o.y) : a.x >= a.y ? vec2(-o.z * sign(o.x), o.y) : vec2(o.x, -o.z * sign(o.y));
  spot /= .5;
  inkMask = texture2D(labelMap, spot * .5 + .5).r * step(length(spot), .99);
  diffuseColor.rgb = mix(diffuseColor.rgb, inkColor, inkMask);
}`;

const geometry = new THREE.SphereGeometry(BALL_R, 64, 40);

export const createBall = (number, style) => {
  const size = number > 9 ? 300 : 360;
  const label = canvasTexture(512, (c) => {
    c.fillStyle = '#000000';
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.font = `700 ${size}px Fredoka`;
    const m = c.measureText(number);
    const y = 256 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    c.fillText(number, 256, y);
    // 號碼下面都有一條線，6 和 9 才不會看錯
    c.fillRect(256 - m.width / 2, y + 26, m.width, 16);
  });
  label.colorSpace = THREE.NoColorSpace;

  // transparent 讓球排在放大時的色塊之後畫，球才不會被色塊蓋住
  const material = new THREE.MeshPhysicalMaterial({
    color: pick(style.colors, number),
    roughness: 0.75 - style.gloss * 0.35,
    clearcoat: style.gloss,
    clearcoatRoughness: 0.06,
    specularIntensity: 0.4,
    transparent: true,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.labelMap = { value: label };
    shader.uniforms.inkColor = { value: new THREE.Color(pick(style.inks, number)) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;\nuniform sampler2D labelMap;\nuniform vec3 inkColor;')
      .replace('#include <color_fragment>', LABEL_SHADER)
      // 自帶一點亮度，暗面才會維持原色，不會變成髒髒的咖啡色
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .24;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1. - inkMask * .7;');
  };
  material.addEventListener('dispose', () => label.dispose());
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  return mesh;
};
