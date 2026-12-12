import { useState } from 'react';
import BottomSheet from './BottomSheet';
import { shortcut } from '../lib/iphone';

export default function ScheduleCard({ title, id, onClose }: { title: string; id: string; onClose: () => void }) {
  const [kind, setKind] = useState('reminder');
  const [when, setWhen] = useState('');
  const start = when ? new Date(when) : null;
  const valid = start && Number.isFinite(start.getTime());
  const origin = new URL(import.meta.env.BASE_URL, window.location.href);
  const href = valid ? shortcut('Жизнь — добавить на iPhone', {
    kind, title, starts_at: start.toISOString(),
    ends_at: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
    url: `${origin.href}#/card/${id}`,
  }) : undefined;

  return (
    <BottomSheet title="Запланировать" onDismiss={onClose} dismissLabel="Отмена">
      <div className="account-form recipe-editor">
        <label>Куда<select className="input" value={kind} onChange={event => setKind(event.target.value)}>
          <option value="reminder">Напоминания iPhone</option>
          <option value="event">Календарь iPhone</option>
        </select></label>
        <label>Дата и время<input className="input" type="datetime-local" value={when}
          onChange={event => setWhen(event.target.value)} /></label>
        {href
          ? <a className="btn primary" href={href}>Открыть команду на iPhone</a>
          : <button className="btn primary" disabled>Открыть команду на iPhone</button>}
      </div>
    </BottomSheet>
  );
}
