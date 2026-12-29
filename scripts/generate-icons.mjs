#!/usr/bin/env node
/** Genera iconos e imagen social a partir de la marca:  npm run icons */
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const PADDLE = `<g transform="rotate(24 32 32)">
  <path d="M32 3C22 3 16.5 10 16.5 19.5C16.5 28 21 33 26 37L29 41V57H35V41L38 37C43 33 47.5 28 47.5 19.5C47.5 10 42 3 32 3Z" fill="#FFFFFF"/>
  <g fill="#1F6B2E"><circle cx="26.5" cy="14" r="3.2"/><circle cx="37.5" cy="14" r="3.2"/><circle cx="26.5" cy="24.5" r="3.2"/></g>
  <circle cx="37.5" cy="24.5" r="3.2" fill="#F2C73C" stroke="#1F6B2E" stroke-width="1.6"/>
</g>`;
const WATER = '<path d="M0 64V54L8 48L16 54L24 48L32 54L40 48L48 54L56 48L64 54V64Z" fill="#78A8DC"/>';
const mark = (scale = 1) => `<rect width="64" height="64" fill="#1F6B2E"/>
<g transform="translate(${32 - 32 * scale} ${32 - 32 * scale}) scale(${scale})">${PADDLE}</g>${WATER}`;
const icon = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="1024" height="1024">${mark(scale)}</svg>`;

const zigzag = Array.from({ length: 38 }, (_, i) => `L${i * 32 + 16} 550L${i * 32 + 32} 574`).join('');
const social = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
<rect width="1200" height="630" fill="#1F6B2E"/>
<path d="M0 574${zigzag}V630H0Z" fill="#78A8DC"/>
<svg x="120" y="115" width="380" height="380" viewBox="6 0 52 60">${PADDLE}</svg>
<g font-family="Jost, Futura, 'Century Gothic', sans-serif" fill="#FFFFFF">
<text x="560" y="265" font-size="140" font-weight="600">Pádel</text>
<text x="560" y="395" font-size="140" font-weight="600">Náutico</text>
<text x="566" y="475" font-size="50" font-weight="500">Pádel entre socios</text></g></svg>`;

const png = (svg, size, path) => sharp(Buffer.from(svg)).resize(size).png({ compressionLevel: 9 }).toBuffer().then((b) => writeFile(path, b));

await Promise.all([
  writeFile('public/icons/icon.svg', icon(1)),
  png(icon(1), 192, 'public/icons/icon-192.png'),
  png(icon(1), 512, 'public/icons/icon-512.png'),
  png(icon(0.8), 512, 'public/icons/maskable-512.png'),
  png(icon(1), 180, 'public/apple-touch-icon.png'),
  png(icon(1), 32, 'public/favicon-32.png'),
  png(icon(1), 16, 'public/favicon-16.png'),
  png(social, 1200, 'src/app/opengraph-image.png'),
  png(social, 1200, 'src/app/twitter-image.png'),
]);
