import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

if (!url || !key) {
  throw new Error('Нет VITE_SUPABASE_URL или VITE_SUPABASE_PUBLISHABLE_KEY в web/.env');
}

// Клиент может очистить фрагмент адреса после обработки ссылки из письма.
const authLink = new URLSearchParams(window.location.hash.slice(1));
export const recoveryFromLink = authLink.get('type') === 'recovery';
export const expiredLink = authLink.get('error_code') === 'otp_expired';

// Сессия хранится в браузере, поэтому входить нужно один раз на устройстве
export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true },
});
