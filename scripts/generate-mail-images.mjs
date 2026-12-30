#!/usr/bin/env node
/** Genera los dibujos del correo de bienvenida:  npm run icons
 *  Van en PNG porque los programas de correo no enseñan SVG. */
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const CESPED = '#1F6B2E';
const ORO = '#F2C73C';
const TINTA = '#0F2F3D';
const FONT = `font-family="Jost, Futura, 'Century Gothic', sans-serif" font-weight="600" text-anchor="middle"`;

/** La pista desde arriba, a escala: 20 × 10 m, con la línea de saque a 6,95 m de la red. */
const [X, Y, LARGO, ANCHO] = [60, 24, 1080, 540];
const RED = X + LARGO / 2;
const MEDIO = Y + ANCHO / 2;
const SAQUE = LARGO * 0.1525;
const [IZQ, DER] = [X + SAQUE, X + LARGO - SAQUE];
const [ARRIBA, ABAJO] = [Y + ANCHO * 0.26, Y + ANCHO * 0.74];

const stripes = Array.from({ length: 9 }, (_, i) =>
  `<rect x="${X + i * 120}" y="${Y}" width="60" height="${ANCHO}" fill="#4CA347" opacity=".2"/>`).join('');
const line = (x1, y1, x2, y2, w = 5) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#FFF" stroke-width="${w}"/>`;
const player = (x, y, initials) => `<circle cx="${x}" cy="${y}" r="80" fill="#DCEAF8" stroke="#FFF" stroke-width="6"/>
<text x="${x}" y="${y + 23}" font-size="66" fill="${TINTA}" ${FONT}>${initials}</text>`;
const you = `<circle cx="${DER}" cy="${ABAJO}" r="124" fill="${ORO}" opacity=".3"/>
<circle cx="${DER}" cy="${ABAJO}" r="100" fill="${ORO}" stroke="#FFF" stroke-width="8"/>
<text x="${DER}" y="${ABAJO + 32}" font-size="92" fill="${TINTA}" ${FONT}>Tú</text>`;
const zigzag = Array.from({ length: 38 }, (_, i) => `L${i * 32 + 16} 622L${i * 32 + 32} 640`).join('');

const court = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="660">
<rect width="1200" height="660" fill="${CESPED}"/>${stripes}
<rect x="${X}" y="${Y}" width="${LARGO}" height="${ANCHO}" rx="8" fill="none" stroke="#FFF" stroke-width="7"/>
${line(IZQ, Y, IZQ, Y + ANCHO)}${line(DER, Y, DER, Y + ANCHO)}${line(IZQ, MEDIO, DER, MEDIO)}
${line(RED, Y - 12, RED, Y + ANCHO + 12, 10)}
${player(IZQ, ARRIBA, 'MR')}${player(IZQ, ABAJO, 'AP')}${player(DER, ARRIBA, 'JL')}${you}
<path d="M0 640${zigzag}V660H0Z" fill="#78A8DC"/></svg>`;

const icon = (shape) => `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 48 48">
<circle cx="24" cy="24" r="24" fill="#E1F0DF"/>
<g fill="none" stroke="${CESPED}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${shape}</g></svg>`;
const ICONS = {
  avisame: `<path d="M15 31h18c-2-2.500-3-5-3-9a6 6 0 0 0-12 0c0 4-1 6.500-3 9z"/><path d="M21.500 35a2.700 2.700 0 0 0 5 0"/><circle cx="31" cy="16" r="4" fill="${ORO}" stroke="#E1F0DF"/>`,
  partidos: `<rect x="13" y="15" width="22" height="19" rx="3"/><path d="M13 21h22M19 12v5M29 12v5"/><path d="m19.500 27.500 3 3 6-6"/>`,
  companeros: `<circle cx="19.500" cy="19" r="4.500"/><path d="M11.500 34c0-5 3.500-8 8-8s8 3 8 8"/><circle cx="31" cy="20.500" r="3.500" fill="${ORO}"/><path d="M31.500 27c3 .3 5 2.700 5 6"/>`,
  torneos: `<path d="M18 13h12v8a6 6 0 0 1-12 0z" fill="${ORO}"/><path d="M18 15h-4c0 4 1.500 6 4.500 6.500M30 15h4c0 4-1.500 6-4.500 6.500M24 27v5M18.500 35h11M21 35c0-2 1-3 3-3s3 1 3 3"/>`,
  nivel: `<path d="M13 35h22"/><path d="m14 29 6-6 4.500 4 9-10.500"/><path d="M28 16h6v6"/><circle cx="20" cy="23" r="2.200" fill="${ORO}"/>`,
};

const png = (svg, path) => sharp(Buffer.from(svg)).png({ palette: true, colours: 128, compressionLevel: 9 }).toBuffer().then((b) => writeFile(path, b));
await mkdir('public/correo', { recursive: true });
await Promise.all([
  png(court, 'public/correo/pista.png'),
  ...Object.entries(ICONS).map(([name, shape]) => png(icon(shape), `public/correo/${name}.png`)),
]);
