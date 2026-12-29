import { describe, expect, it } from 'vitest';
import { isInAppBrowser } from '../in-app-browser';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9';

describe('navegador dentro de otra app', () => {
  it.each([
    ['Instagram en iPhone', `${IPHONE} Mobile/15E148 Instagram 400.0.0 (iPhone17,1; iOS 18_4) NW/3 Safari/604.1`],
    ['Facebook en iPhone', `${IPHONE} Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]`],
    ['WhatsApp', `${IPHONE} Mobile/15E148 WhatsApp/2.25`],
    ['TikTok', `${IPHONE} Mobile/15E148 musical_ly_39.0 BytedanceWebview/d8a21c6`],
    ['cualquier app de Android', `${ANDROID}; wv) AppleWebKit/537.36 Version/4.0 Chrome/140.0 Mobile Safari/537.36`],
  ])('reconoce %s', (_, agent) => expect(isInAppBrowser(agent)).toBe(true));

  it.each([
    ['Safari', `${IPHONE} Version/18.4 Mobile/15E148 Safari/604.1`],
    ['Pádel Náutico instalada en iPhone', `${IPHONE} Mobile/15E148`],
    ['Chrome en iPhone', `${IPHONE} CriOS/140.0 Mobile/15E148 Safari/604.1`],
    ['Chrome en Android', `${ANDROID}) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36`],
    ['nada', ''],
  ])('no molesta en %s', (_, agent) => expect(isInAppBrowser(agent)).toBe(false));

  it('sin identificación no avisa', () => expect(isInAppBrowser(null)).toBe(false));
});
