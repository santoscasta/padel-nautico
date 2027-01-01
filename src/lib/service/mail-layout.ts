/** Piezas comunes de los correos. Los estilos van en línea porque muchos programas de correo ignoran lo demás. */
export const ACCENT = '#1F6B2E';
export const INK = '#0F2F3D';
export const INK_SOFT = '#45606B';
export const FOOT = 'Puedes dejar de recibir estos correos en tu perfil. Pádel Náutico no reserva pistas ni es una app oficial del club.';

const ENTITIES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => ENTITIES[c]);

export const button = (url: string, label: string): string =>
  `<p style="margin:0 0 32px"><a href="${escapeHtml(url)}" style="display:inline-block;background:${ACCENT};color:#fff;padding:14px 20px;border-radius:10px;text-decoration:none;font-weight:bold">${escapeHtml(label)}</a></p>`;

/** `inner` ya viene escapado. */
export const frame = (inner: string, foot: string = FOOT): string =>
  `<div style="font-family:Arial,sans-serif;font-size:17px;line-height:26px;color:${INK};max-width:480px;margin:0 auto;padding:24px">
<p style="font-size:22px;font-weight:bold;color:${ACCENT};margin:0 0 16px">Pádel Náutico</p>
${inner}
<p style="font-size:14px;line-height:20px;color:${INK_SOFT};margin:0">${escapeHtml(foot)}</p></div>`;
