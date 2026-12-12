const alphabet = (bytes: Uint8Array) =>
  Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');

export const iPhoneSyncEndpoint = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/iphone-sync`;

export async function makeIPhoneKey() {
  const key = alphabet(crypto.getRandomValues(new Uint8Array(32)));
  const hash = alphabet(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))));
  return { key, hash };
}

export function shortcut(name: string, input?: object) {
  const params = new URLSearchParams({ name });
  if (input) {
    params.set('input', 'text');
    params.set('text', JSON.stringify(input));
  }
  return `shortcuts://run-shortcut?${params.toString().replace(/\+/g, '%20')}`;
}
