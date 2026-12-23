// 粉圓體的 css 同時列了 woff2 和 woff，只留 woff2，內嵌後檔案才不會多一倍
import { readFileSync, writeFileSync } from 'node:fs';

const css = readFileSync('node_modules/@fontsource/huninn/index.css', 'utf8');
writeFileSync('src/.font.css', css
  .replace(/, url\([^)]+\.woff\) format\('woff'\)/g, '')
  .replaceAll('./files/', '../node_modules/@fontsource/huninn/files/'));
