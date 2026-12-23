import { CanvasTexture, SRGBColorSpace } from 'three';

export const canvasTexture = (size, paint) => {
  const el = document.createElement('canvas');
  el.width = el.height = size;
  paint(el.getContext('2d'));
  const texture = new CanvasTexture(el);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};
