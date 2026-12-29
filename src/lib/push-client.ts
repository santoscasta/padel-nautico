/** Avisos en este dispositivo, desde el navegador. */
export type DeviceInput = Readonly<{ endpoint: string; p256dh: string; auth: string }>;
/** `instalar`: iPhone o iPad con Pádel Náutico abierta en el navegador; allí los avisos solo funcionan con la app instalada. */
export type PushState = 'activos' | 'apagados' | 'bloqueados' | 'instalar' | 'no-disponible';

/** Quién activó los avisos aquí. Si entra otra persona, tiene que activarlos ella. */
const OWNER = 'pala-avisos-de';

const isApple = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1);
const isInstalled = (): boolean => window.matchMedia('(display-mode: standalone)').matches;
const isSupported = (): boolean => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const current = async (): Promise<PushSubscription | null> =>
  (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null;

function toInput(subscription: PushSubscription): DeviceInput {
  const { keys } = subscription.toJSON();
  return { endpoint: subscription.endpoint, p256dh: keys?.p256dh ?? '', auth: keys?.auth ?? '' };
}

/** El dispositivo, si esa persona lo tiene activado. */
export async function currentDevice(memberId: string): Promise<DeviceInput | null> {
  if (!isSupported() || Notification.permission !== 'granted' || localStorage.getItem(OWNER) !== memberId) return null;
  const subscription = await current();
  return subscription ? toInput(subscription) : null;
}

export async function pushState(memberId: string): Promise<PushState> {
  if (!isSupported()) return isApple() && !isInstalled() ? 'instalar' : 'no-disponible';
  if (Notification.permission === 'denied') return 'bloqueados';
  return (await currentDevice(memberId)) ? 'activos' : 'apagados';
}

/** Pide permiso y da de alta el dispositivo. Devuelve null si la persona no lo permite. */
export async function enablePush(publicKey: string): Promise<DeviceInput | null> {
  if ((await Notification.requestPermission()) !== 'granted') return null;
  const { pushManager } = await navigator.serviceWorker.ready;
  return toInput(await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey }));
}
export const rememberOwner = (memberId: string): void => localStorage.setItem(OWNER, memberId);

/** Devuelve la dirección que hay que olvidar en el servidor. */
export async function disablePush(): Promise<string | null> {
  localStorage.removeItem(OWNER);
  const subscription = await current();
  await subscription?.unsubscribe();
  return subscription?.endpoint ?? null;
}
