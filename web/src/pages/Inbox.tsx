import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ChevronIcon } from '../components/Icons';
import { ErrorBox, Loading } from '../components/Status';
import WorkerMonitor from '../components/WorkerMonitor';
import { api } from '../lib/api';
import { isUrl, shortUrl } from '../lib/format';
import { inQueue, sourceState, sourceStates } from '../lib/sourceState';
import { useLoad } from '../lib/useLoad';

const filters = [
  { value: 'all', label: 'Все' },
  { value: 'review', label: 'На проверку' },
  { value: 'queue', label: 'В очереди' },
] as const;
type Filter = typeof filters[number]['value'];

export default function Inbox() {
  const { data, error, reload } = useLoad(() => api.sources(), []);
  const [filter, setFilter] = useState<Filter>('all');
  const [url, setUrl] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');

  async function add(event: FormEvent) {
    event.preventDefault();
    if (!isUrl(url)) {
      setAddError('Вставь ссылку на видео.');
      return;
    }
    setAdding(true);
    setAddError('');
    try {
      await api.addSource(url);
      setUrl('');
      setFilter('all');
      reload();
    } catch (error) {
      setAddError(error instanceof Error ? error.message : String(error));
    } finally {
      setAdding(false);
    }
  }

  const sources = data ?? [];
  const hasQueue = sources.some(source => inQueue(source.status));
  const shown = sources.filter(source => {
    if (filter === 'review') return sourceState(source.status, source.cards) === 'review';
    if (filter === 'queue') return inQueue(source.status);
    return true;
  });

  useEffect(() => {
    if (!hasQueue) return;
    const timer = window.setInterval(reload, 10_000);
    return () => window.clearInterval(timer);
  }, [hasQueue, reload]);

  return (
    <main className="screen inbox">
      <h1 className="h1">Входящие</h1>
      <form className="inline-form inbox-add" onSubmit={add}>
        <input className="input" type="url" inputMode="url" placeholder="Ссылка на видео"
          aria-label="Ссылка на видео" value={url} onChange={event => setUrl(event.target.value)} />
        <button className="btn primary" disabled={adding || !url.trim()}>{adding ? '…' : 'Добавить'}</button>
      </form>
      {addError && <span className="error-text" role="alert">{addError}</span>}
      <WorkerMonitor />

      <div className="chips inbox-filters" role="group" aria-label="Фильтр входящих">
        {filters.map(({ value, label }) => (
          <button key={value} className={`chip${filter === value ? ' on' : ''}`}
            aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>
        ))}
      </div>

      {error && <ErrorBox error={error} />}
      {!data && !error && <Loading />}
      {data && shown.length === 0 && (
        <p className="empty">
          {filter === 'all' ? 'Вставь ссылку на видео, чтобы начать.' : 'Здесь пока пусто.'}
        </p>
      )}
      <div className="inbox-sources">
        {shown.map(source => {
          const state = sourceState(source.status, source.cards);
          const { label, mark } = sourceStates[state];
          return (
            <Link key={source.id} to={`/review/${source.id}`} className="card inbox-source">
              <span className={`source-indicator ${state}`} role="img" aria-label={label}>{mark}</span>
              <span className="card-title inbox-source-title">{source.title || shortUrl(source.url)}</span>
              <ChevronIcon size={16} />
            </Link>
          );
        })}
      </div>
    </main>
  );
}
