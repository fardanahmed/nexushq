import { api } from './api';

// What this device can do. 'install': an iPhone allows notifications only for an app on the Home Screen.
export type Push = 'on' | 'off' | 'blocked' | 'install' | 'none';

const apple = () =>
  /iPhone|iPad/.test(navigator.userAgent) ||
  // An iPad says it is a Mac.
  (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);

const base64url = (bytes: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const current = async () => {
  const worker = await navigator.serviceWorker?.getRegistration('/');
  return (await worker?.pushManager?.getSubscription()) ?? null;
};

// Tells the API about this device, with a new subscription when there is none or it belongs to another key.
async function subscribe() {
  const { key } = await api<{ key: string }>('/coach/push', { signedIn: true });
  const worker = await navigator.serviceWorker.ready;
  let subscription = await current();
  const made = subscription?.options.applicationServerKey;
  if (made && base64url(made) !== key) {
    await subscription!.unsubscribe();
    subscription = null;
  }
  subscription ??= await worker.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  });
  await api('/coach/push', {
    method: 'POST',
    body: { subscription: subscription.toJSON() },
    signedIn: true,
  });
}

export async function pushState(): Promise<Push> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window))
    return apple() ? 'install' : 'none';
  if (Notification.permission === 'denied') return 'blocked';
  return Notification.permission === 'granted' && (await current())
    ? 'on'
    : 'off';
}

export async function pushOn(): Promise<Push> {
  // First, before any waiting: Safari only asks right after a tap.
  if ((await Notification.requestPermission()) !== 'granted')
    return pushState();
  await navigator.serviceWorker.register('/sw.js');
  await subscribe();
  return 'on';
}

// A new password forgets all devices. The one in use is known again right away.
export const pushAgain = async () => {
  try {
    if (await current()) await subscribe();
  } catch {
    // Only a repeat. The switch in Settings shows real errors.
  }
};

// Also before logging out: the next person on this device must not read about your students.
export async function pushOff(): Promise<Push> {
  const subscription = await current();
  if (subscription) {
    await subscription.unsubscribe();
    await api('/coach/push', {
      method: 'DELETE',
      body: { endpoint: subscription.endpoint },
      signedIn: true,
    }).catch(() => {}); // The API drops a device that no longer answers.
  }
  return 'off';
}
