const cap = 256 * 1024;
const encoder = new TextEncoder();
const json = (body: object, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

type Fields = Record<string, unknown>;

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Empty request');
  const decoder = new TextDecoder();
  let length = 0;
  let result = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return JSON.parse(result + decoder.decode()) as Fields;
    length += value.byteLength;
    if (length > cap) {
      await reader.cancel();
      throw new Error('Request too large');
    }
    result += decoder.decode(value, { stream: true });
  }
}

function list(value: unknown): Fields[] {
  if (!Array.isArray(value) || value.length > 250 ||
      value.some(item => !item || typeof item !== 'object' || Array.isArray(item))) {
    throw new Error('Expected up to 250 objects');
  }
  return value;
}

function text(value: unknown, limit: number, required = false) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (required && !clean) throw new Error('Missing title');
  return clean.slice(0, limit);
}

function date(value: unknown, required = false) {
  if (!required && (value == null || value === '')) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    throw new Error('Expected ISO 8601 date with timezone');
  }
  const millis = Date.parse(value);
  if (!Number.isFinite(millis)) throw new Error('Invalid date');
  return new Date(millis).toISOString();
}

function event(item: Fields) {
  const allDay = item.all_day === true || item.all_day === 1;
  const start = date(item.starts_at, true)!;
  const end = date(item.ends_at);
  if (end && end < start) throw new Error('End precedes start');
  return {
    title: text(item.title, 300, true),
    calendar: text(item.calendar, 120),
    starts_at: start,
    ends_at: end,
    date: allDay ? String(item.starts_at).slice(0, 10) : null,
    through: allDay && end ? String(item.ends_at).slice(0, 10) : null,
  };
}

function reminder(item: Fields) {
  return {
    title: text(item.title, 300, true),
    list: text(item.list, 120),
    due_at: date(item.due_at),
    completed: item.completed === true || item.completed === 1,
  };
}

Deno.serve(async request => {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const token = request.headers.get('x-zhizn-device-key') ?? '';
  if (!/^[0-9a-f]{64}$/.test(token)) return json({ error: 'invalid_key' }, 401);

  let snapshot;
  try {
    const data = await readBody(request);
    snapshot = {
      events: list(data.events).map(event),
      reminders: list(data.reminders).map(reminder),
      last_sync_at: new Date().toISOString(),
    };
  } catch {
    return json({ error: 'invalid_snapshot' }, 400);
  }

  const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const url = Deno.env.get('SUPABASE_URL');
  if (!secret || !url) return json({ error: 'unavailable' }, 503);
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(token)));
  const hash = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
  try {
    const target = new URL('/rest/v1/iphone_sync', url);
    target.search = new URLSearchParams({ key_hash: `eq.${hash}`, select: 'last_sync_at' }).toString();
    const result = await fetch(target, {
      method: 'PATCH',
      headers: {
        apikey: secret, Authorization: `Bearer ${secret}`,
        Prefer: 'return=representation', 'Content-Type': 'application/json',
      },
      body: JSON.stringify(snapshot),
    });
    if (!result.ok) return json({ error: 'unavailable' }, 503);
    if (!(await result.json()).length) return json({ error: 'invalid_key' }, 401);
    return json({ ok: true, events: snapshot.events.length, reminders: snapshot.reminders.length });
  } catch {
    return json({ error: 'unavailable' }, 503);
  }
});
