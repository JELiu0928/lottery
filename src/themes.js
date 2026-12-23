const base = {
  ball: {
    colors: ['#ff8a12'],
    inks: ['#161616'],
    tints: ['#c2410c'],
    gloss: 0.8,
  },
  confetti: ['#ff8a12', '#ffd21f', '#ffffff', '#c4252b'],
};

const red = { btn: '#c4252b', btnEdge: '#7e0f15', btnInk: '#ffffff' };
const dark = { ...red, title: '#ffd21f', titleEdge: '#c4252b', slot: 'rgba(255, 255, 255, .16)' };

export const backdrops = [
  {
    name: '流光紫',
    sky: ['#2b1a6e', '#a795ee'],
    shadow: ['#160a3c', 0.5],
    finalTint: '#3d2592',
    css: { ...dark, slot: 'rgba(34, 14, 90, .5)' },
    fill: ['#7f74d6', '#5b48b8', '#2c1c74'],
    silk: ['#3a1f9a', '#8a3fd0', '#e58be0', '#fff0fa', '#ff9a5c'],
  },
  {
    name: '墨綠',
    sky: ['#0b2a1a', '#7fae8c'],
    shadow: ['#03140a', 0.55],
    finalTint: '#12402a',
    css: { ...dark },
    fill: ['#2c6b45', '#164a2e', '#071f13'],
  },
  {
    name: '喜氣紅',
    sky: ['#4a0a0c', '#e59a8a'],
    shadow: ['#2c0305', 0.5],
    finalTint: '#8f1219',
    css: { ...dark, titleEdge: '#5e080c', btn: '#ffd21f', btnEdge: '#b07d00', btnInk: '#161616' },
    fill: ['#d8383a', '#a9191f', '#4c070b'],
  },
  {
    name: '寶藍',
    sky: ['#0a1f5c', '#86a9ee'],
    shadow: ['#040f33', 0.5],
    finalTint: '#143494',
    css: { ...dark },
    fill: ['#3f74e0', '#1f47ad', '#0a1c56'],
  },
  {
    name: '復古米黃',
    sky: ['#8a6a44', '#f7e6c4'],
    shadow: ['#5a3a1a', 0.35],
    finalTint: '#a01c22',
    css: { ...red, title: '#c4252b', titleEdge: '#fff6e0', slot: 'rgba(90, 58, 26, .18)' },
    fill: ['#f3dfb6', '#e6c88f', '#c99d5e'],
    rays: '#fff3d6',
  },
  {
    name: '流光桃紅',
    sky: ['#5c0a3e', '#f0a0c8'],
    shadow: ['#37041f', 0.5],
    finalTint: '#93195f',
    css: { ...dark, titleEdge: '#7a0f4c', slot: 'rgba(80, 6, 50, .5)' },
    fill: ['#d8508f', '#a82670', '#560a3c'],
    silk: ['#7a1060', '#d42a86', '#ff8fb8', '#fff2ea', '#ffc04a'],
  },
];

const wanted = Number(new URLSearchParams(location.search).get('bg')) || 1;
export const backdropIndex = Math.min(Math.max(Math.trunc(wanted), 1), backdrops.length) - 1;
export const theme = { ...base, ...backdrops[backdropIndex] };

export const pick = (list, number) => list[(number - 1) % list.length];
