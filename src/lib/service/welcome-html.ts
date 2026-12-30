/** Maqueta del correo de bienvenida. Va en tablas y con estilos en línea para que se vea igual en Gmail, Outlook y el móvil. */
import { ACCENT, escapeHtml, FOOT, INK, INK_SOFT } from './mail-layout';

const GOLD = '#F2C73C';
const MIST = '#EAF2F6';
const SKY = '#DCEAF8';
const TITLE = "font-family:Jost,Futura,'Century Gothic','Trebuchet MS',Arial,sans-serif";
const TABLE = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';

type Item = Readonly<{ title: string; text: string; href: string }>;
type Copy = Readonly<Record<'approved' | 'start' | 'more' | 'courtsTitle' | 'courts' | 'cta', string>>;
export type WelcomeView = Readonly<{
  headline: string; url: string; origin: string; copy: Copy;
  steps: ReadonlyArray<Item>; extras: ReadonlyArray<Item & Readonly<{ icon: string }>>;
}>;

const heading = (text: string): string =>
  `<h2 style="margin:0 0 20px;${TITLE};font-size:24px;line-height:30px;font-weight:bold;color:${INK}">${escapeHtml(text)}</h2>`;

/** Una fila: dibujo o número a la izquierda; título y texto a la derecha. */
const row = (mark: string, item: Item, origin: string): string =>
  `<table ${TABLE}><tr><td width="64" valign="top" style="padding:0 0 22px">${mark}</td>
<td valign="top" style="padding:0 0 22px"><a href="${escapeHtml(origin + item.href)}" style="${TITLE};font-size:19px;line-height:24px;font-weight:bold;color:${ACCENT}">${escapeHtml(item.title)}</a><br>${escapeHtml(item.text)}</td></tr></table>`;

const number = (n: number): string =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="48" height="48" align="center" valign="middle" bgcolor="${GOLD}" style="border-radius:24px;${TITLE};font-size:24px;line-height:48px;font-weight:bold;color:${INK}">${n}</td></tr></table>`;

/** Los dibujos acompañan al título: sin texto alternativo para no leerlo dos veces. */
const icon = (origin: string, name: string): string =>
  `<img src="${escapeHtml(origin)}/correo/${name}.png" width="48" height="48" alt="" style="display:block;border:0">`;

const hero = ({ headline, url, origin, copy }: WelcomeView): string => `<tr><td bgcolor="${ACCENT}" style="padding:22px 24px 0;color:#FFFFFF">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right:10px"><img src="${escapeHtml(origin)}/icons/icon-192.png" width="40" height="40" alt="" style="display:block;border:0"></td><td style="${TITLE};font-size:20px;font-weight:bold;color:#FFFFFF">Pádel Náutico</td></tr></table>
<h1 style="margin:28px 0 10px;${TITLE};font-size:40px;line-height:44px;font-weight:bold;color:#FFFFFF">${escapeHtml(headline)}</h1>
<p style="margin:0 0 24px;font-size:18px;line-height:27px;color:#FFFFFF">${escapeHtml(copy.approved)}</p>
<p style="margin:0 0 28px"><a href="${escapeHtml(url)}" style="display:inline-block;background:${GOLD};color:${INK};padding:16px 28px;border-radius:10px;text-decoration:none;font-size:18px;font-weight:bold">${escapeHtml(copy.cta)}</a></p></td></tr>
<tr><td bgcolor="${ACCENT}" style="font-size:0;line-height:0"><img src="${escapeHtml(origin)}/correo/pista.png" width="600" alt="Una pista de pádel vista desde arriba: tres jugadores y la cuarta plaza, la tuya" style="display:block;width:100%;height:auto;border:0;font-size:16px;line-height:24px;color:#FFFFFF"></td></tr>`;

const courts = ({ courtsTitle, courts: text }: Copy): string =>
  `<tr><td bgcolor="${SKY}" style="padding:24px"><p style="margin:0 0 6px;${TITLE};font-size:19px;line-height:24px;font-weight:bold">${escapeHtml(courtsTitle)}</p><p style="margin:0">${escapeHtml(text)}</p></td></tr>`;

export function welcomeHtml(view: WelcomeView): string {
  const { copy, steps, extras, origin } = view;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:${MIST}">
<div style="display:none;max-height:0;overflow:hidden">${escapeHtml(copy.approved)}</div>
<table ${TABLE} bgcolor="${MIST}"><tr><td align="center">
<table ${TABLE} style="max-width:600px;background:#FFFFFF;font-family:Arial,sans-serif;font-size:17px;line-height:25px;color:${INK};text-align:left">
${hero(view)}
<tr><td style="padding:36px 24px 14px">${heading(copy.start)}${steps.map((s, i) => row(number(i + 1), s, origin)).join('\n')}</td></tr>
<tr><td style="padding:0 24px"><div style="border-top:1px solid #C5D5DD;font-size:0;line-height:0">&nbsp;</div></td></tr>
<tr><td style="padding:32px 24px 14px">${heading(copy.more)}${extras.map((e) => row(icon(origin, e.icon), e, origin)).join('\n')}</td></tr>
${courts(copy)}
<tr><td bgcolor="${MIST}" style="padding:24px;font-size:14px;line-height:20px;color:${INK_SOFT}">${FOOT}</td></tr>
</table></td></tr></table></body></html>`;
}
