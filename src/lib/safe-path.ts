/** Solo rutas internas: impide que un enlace de entrada lleve a otra web. */
export function safePath(value: string | null | undefined, fallback = '/app'): string {
  if (!value || !value.startsWith('/') || /[\\\u0000-\u001f]/.test(value)) return fallback;
  const base = 'https://interno.invalid';
  try {
    const url = new URL(value, base);
    const path = `${url.pathname}${url.search}`;
    // «/.//otra.example» se queda en «//otra.example» al resolverse: también es otra web.
    return url.origin === base && !path.startsWith('//') ? path : fallback;
  } catch {
    return fallback;
  }
}
