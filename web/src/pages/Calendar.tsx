import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronIcon } from '../components/Icons';
import { ErrorBox, Loading } from '../components/Status';
import { api } from '../lib/api';
import type { IPhoneReminder } from '../lib/types';
import { useLoad } from '../lib/useLoad';

const dayNames = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const dateTime = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
const weekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'short' });
const dayStamp = (date: Date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()]
  .map(part => String(part).padStart(2, '0')).join('-');

export default function Calendar() {
  const [offset, setOffset] = useState(0);
  const today = new Date();
  const monday = new Date(today);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + offset * 7);
  const nextMonday = new Date(monday);
  nextMonday.setDate(nextMonday.getDate() + 7);

  const days = dayNames.map((name, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    return { name, date };
  });
  const { data, error, reload } = useLoad(async () => {
    const [planned, phone] = await Promise.all([api.eventsBetween(monday, nextMonday), api.iPhoneSnapshot()]);
    return { planned, phone };
  }, [monday.getTime()]);

  useEffect(() => {
    const refresh = () => { if (!document.hidden) reload(); };
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 25_000);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(timer);
    };
  }, [reload]);

  const phoneEvents = (data?.phone?.events ?? []).flatMap(event => {
    if (event.date) {
      if (event.date >= dayStamp(nextMonday) || (event.through && event.through > event.date
        ? event.through <= dayStamp(monday) : event.date < dayStamp(monday))) return [];
      const day = event.date < dayStamp(monday) ? dayStamp(monday) : event.date;
      const start = new Date(`${day}T00:00:00`);
      return [{ title: event.title, start, label: `${weekday.format(start)}, весь день`,
        detail: event.calendar, card: null }];
    }
    const start = new Date(event.starts_at);
    if (start >= nextMonday || new Date(event.ends_at || event.starts_at) < monday) return [];
    return [{ title: event.title, start, label: dateTime.format(start), detail: event.calendar, card: null }];
  });
  const events = [
    ...(data?.planned ?? []).map(event => ({
      title: event.title, start: new Date(event.starts_at), label: dateTime.format(new Date(event.starts_at)),
      detail: '', card: event.card_id,
    })),
    ...phoneEvents,
  ].sort((a, b) => a.start.getTime() - b.start.getTime());
  const reminders = data?.phone?.reminders ?? [];
  const month = new Intl.DateTimeFormat('ru', { month: 'long', year: 'numeric' }).format(monday);

  return (
    <main className="screen">
      <div className="head-row">
        <h1 className="h1">Календарь</h1>
        <Link className="calendar-connect" to="/calendar/iphone">iPhone <ChevronIcon size={14} /></Link>
      </div>
      <div className="calendar-week-nav">
        <button type="button" className="settings-close settings-back" aria-label="Предыдущая неделя"
          onClick={() => setOffset(value => value - 1)}><ChevronIcon size={18} /></button>
        <span className="sub">{month}</span>
        <button type="button" className="settings-close" aria-label="Следующая неделя"
          onClick={() => setOffset(value => value + 1)}><ChevronIcon size={18} /></button>
      </div>
      <div className="week">
        {days.map(({ name, date }) => (
          <span key={dayStamp(date)} className={`day ${dayStamp(date) === dayStamp(today) ? 'today' : ''}`}>
            {name}<b>{date.getDate()}</b>
          </span>
        ))}
      </div>
      {error && <ErrorBox error={error} />}
      {!data && !error && <Loading />}
      {data && (events.length === 0 ? <p className="empty">На эту неделю событий нет.</p> : (
        <div className="list">
          {events.map((event, index) => {
            const title = <span className="row-title">{event.title}</span>;
            const info = <><span className="sub">{event.label}{event.detail && ` · ${event.detail}`}</span>{title}</>;
            return event.card
              ? <Link key={index} to={`/card/${event.card}`} className="row calendar-row">{info}</Link>
              : <div key={index} className="row calendar-row">{info}</div>;
          })}
        </div>
      ))}
      {!!data?.phone?.last_sync_at && (
        <section className="profile-section">
          <h2 className="section-title">Напоминания</h2>
          {reminders.some(item => !item.completed)
            ? <div className="list">{reminders.filter(item => !item.completed).map((item, index) => <Reminder key={index} item={item} />)}</div>
            : <span className="sub">Открытых напоминаний нет.</span>}
          {reminders.some(item => item.completed) && (
            <details className="card review-transcript">
              <summary className="card-title">Выполненные</summary>
              {reminders.filter(item => item.completed).map((item, index) => <Reminder key={index} item={item} />)}
            </details>
          )}
        </section>
      )}
    </main>
  );
}

function Reminder({ item }: { item: IPhoneReminder }) {
  const details = [item.due_at ? dateTime.format(new Date(item.due_at)) : '', item.list].filter(Boolean).join(' · ');
  return <div className="row calendar-row">
    <span className="row-title">{item.title}</span>
    {details && <span className="sub">{details}</span>}
  </div>;
}
