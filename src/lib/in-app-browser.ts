/** Apps que abren los enlaces en su propio navegador; `; wv)` es el que usa cualquier app de Android. */
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|WhatsApp|musical_ly|BytedanceWebview|LinkedInApp|Snapchat|; wv\)/i;

/** Google puede no dejar entrar desde esos navegadores. */
export const isInAppBrowser = (userAgent: string | null): boolean => IN_APP.test(userAgent ?? '');
