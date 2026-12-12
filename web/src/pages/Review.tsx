import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import BottomSheet from '../components/BottomSheet';
import { ChevronIcon, PlayIcon } from '../components/Icons';
import { ErrorBox, Loading } from '../components/Status';
import RecipeDetails, { hasRecipe } from '../components/RecipeDetails';
import { api } from '../lib/api';
import { fmtTime, platformLabel, shortUrl, sourceLink, typeLabel } from '../lib/format';
import { inQueue, sourceState, sourceStates } from '../lib/sourceState';
import type { Area, Card, CardType, Source } from '../lib/types';
import { useLoad } from '../lib/useLoad';

const cardTypes = Object.keys(typeLabel) as CardType[];

export default function Review() {
  const { id = '' } = useParams();
  const { data: loaded, error, reload } = useLoad(async () => {
    const [source, cards, areas] = await Promise.all([api.source(id), api.cardsBySource(id), api.areas()]);
    return { source, cards, areas };
  }, [id]);
  const data = loaded?.source.id === id ? loaded : undefined;
  const queued = data ? inQueue(data.source.status) : false;

  useEffect(() => {
    if (!queued) return;
    const timer = window.setInterval(reload, 5_000);
    return () => window.clearInterval(timer);
  }, [queued, reload]);

  const drafts = data?.cards.filter(card => card.status === 'draft') ?? [];
  const state = data && sourceState(data.source.status, data.cards);

  return (
    <main className="screen no-nav review-page">
      <Link to="/inbox" className="back settings-back"><ChevronIcon size={18} /> Входящие</Link>
      {error && <ErrorBox error={error} />}
      {!data && !error && <Loading />}
      {data && state && (
        <>
          <a href={data.source.url} target="_blank" rel="noreferrer" className="video-head">
            <span className="thumb" style={data.source.thumbnail_url
              ? { backgroundImage: `url(${data.source.thumbnail_url})` } : undefined}>
              <PlayIcon />
            </span>
            <span className="review-video-title">
              <span className="card-title">{data.source.title || shortUrl(data.source.url)}</span>
              <span className="sub">
                {platformLabel[data.source.platform]}
                {data.source.duration_sec ? ` · ${fmtTime(data.source.duration_sec)}` : ''}
              </span>
            </span>
          </a>
          <div className="review-status" role="status">
            <span className={`source-indicator ${state}`} aria-hidden="true">{sourceStates[state].mark}</span>
            <span>{sourceStates[state].label}</span>
          </div>
          {data.source.status === 'done'
            ? drafts.length > 0
              ? <DraftReview key={data.source.id} drafts={drafts} areas={data.areas} source={data.source} />
              : <ReviewedCards cards={data.cards} />
            : <SourceProgress source={data.source} reload={reload} />}
          {data.source.transcript && <Transcript source={data.source} text={data.source.transcript} />}
        </>
      )}
    </main>
  );
}

function SourceProgress({ source, reload }: { source: Source; reload: () => void }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);

  async function change(action: 'retry' | 'delete') {
    setBusy(true);
    setError('');
    try {
      if (action === 'delete') {
        await api.deleteSource(source.id);
        navigate('/inbox');
      } else {
        await api.retrySource(source.id);
        reload();
      }
    } catch (error) {
      setConfirm(false);
      setError(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  if (source.status === 'pending') return <p className="sub">Ссылка в очереди на домашнем ПК.</p>;
  if (source.status === 'processing') return (
    <section className="card">
      <span className="sub">{source.step || 'Обрабатывается'}</span>
      <progress className="review-progress" value={source.progress} max={100} aria-label="Прогресс обработки" />
    </section>
  );
  return (
    <section className="card">
      <span className="sub">{source.error || 'Не удалось обработать ссылку.'}</span>
      {error && <span className="error-text" role="alert">{error}</span>}
      <div className="account-actions">
        <button className="btn secondary small" disabled={busy} onClick={() => void change('retry')}>Повторить</button>
        <button className="btn danger small" disabled={busy} onClick={() => setConfirm(true)}>Удалить</button>
      </div>
      {confirm && (
        <BottomSheet title="Удалить ссылку?" dismissLabel="Отмена" onDismiss={() => setConfirm(false)}>
          <button className="btn danger" disabled={busy} onClick={() => void change('delete')}>Удалить</button>
        </BottomSheet>
      )}
    </section>
  );
}

type Choice = { field: 'area' | 'type'; card: Card };
type Destination = { areaId: string; type: CardType };

function DraftReview({ source, drafts, areas }: { source: Source; drafts: Card[]; areas: Area[] }) {
  const navigate = useNavigate();
  const [checked, setChecked] = useState(() => new Set(drafts.filter(card => !card.unverified).map(card => card.id)));
  const [destinations, setDestinations] = useState<Record<string, Destination>>({});
  const [choice, setChoice] = useState<Choice>();
  const [discard, setDiscard] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const suggested = drafts.find(card => areas.some(area => area.id === card.area_id))?.area_id;
  const defaultArea = suggested ?? areas[0]?.id ?? '';

  function destination(card: Card): Destination {
    return destinations[card.id] ?? {
      areaId: areas.some(area => area.id === card.area_id) ? card.area_id! : defaultArea,
      type: card.type,
    };
  }

  function update(card: Card, fields: Partial<Destination>) {
    setDestinations(previous => ({
      ...previous, [card.id]: { ...(previous[card.id] ?? destination(card)), ...fields },
    }));
  }

  function toggle(id: string) {
    setChecked(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const selected = drafts.filter(card => checked.has(card.id));
  const canSave = selected.length > 0 && selected.every(card => destination(card).areaId);

  async function save(approve: boolean) {
    setBusy(true);
    setError('');
    const approvals = approve ? selected.map(card => ({ id: card.id, ...destination(card) })) : [];
    const reject = drafts.filter(card => !approve || !checked.has(card.id)).map(card => card.id);
    try {
      await api.reviewCards(approvals, reject);
      const areaIds = new Set(approvals.map(item => item.areaId));
      navigate(!approvals.length ? '/inbox' : areaIds.size === 1 ? `/area/${approvals[0].areaId}` : '/base');
    } catch (error) {
      setDiscard(false);
      setError(error instanceof Error ? error.message : String(error));
      setBusy(false);
    }
  }

  return (
    <>
      {drafts.map(card => {
        const { areaId, type } = destination(card);
        return (
          <article className="card review-card" key={card.id}>
            <label className="review-card-title">
              <input type="checkbox" checked={checked.has(card.id)} disabled={busy} onChange={() => toggle(card.id)} />
              <span className="card-title">{card.title}</span>
            </label>
            <div className="review-card-options">
              <button type="button" className="review-token" aria-label="Сфера карточки" aria-haspopup="dialog"
                disabled={busy} onClick={() => setChoice({ field: 'area', card })}>
                {areas.find(area => area.id === areaId)?.name ?? 'Выбрать сферу'}<ChevronIcon size={12} />
              </button>
              <button type="button" className="review-token" aria-label="Тип карточки" aria-haspopup="dialog"
                disabled={busy} onClick={() => setChoice({ field: 'type', card })}>
                {typeLabel[type]}<ChevronIcon size={12} />
              </button>
            </div>
            {card.summary && <p className="card-text">{card.summary}</p>}
            {type === 'recipe' && hasRecipe(card.content) && (
              <details className="review-transcript">
                <summary>Посмотреть рецепт</summary>
                <RecipeDetails content={card.content} />
              </details>
            )}
            <div className="review-card-meta">
              {card.timecode_sec != null && <Timecode source={source} seconds={card.timecode_sec} />}
              {card.unverified && <span className="warn">Не проверено</span>}
            </div>
          </article>
        );
      })}
      {error && <span className="error-text" role="alert">{error}</span>}
      {selected.length > 0
        ? <button className="btn primary" disabled={busy || !canSave} onClick={() => void save(true)}>
            {busy ? 'Сохраняю…' : `Сохранить (${selected.length})`}
          </button>
        : <button className="btn ghost" disabled={busy} onClick={() => setDiscard(true)}>Отклонить все</button>}
      {choice && (
        <BottomSheet title={choice.field === 'area' ? 'Сфера' : 'Тип'} onDismiss={() => setChoice(undefined)}>
          {dismiss => choice.field === 'area' && !areas.length ? (
            <Link to="/profile" className="settings-row settings-action">Добавить сферу в профиле</Link>
          ) : (
            <div className="settings-group">
              {choice.field === 'area'
                ? areas.map(area => (
                    <ChoiceRow key={area.id} label={area.name} selected={destination(choice.card).areaId === area.id}
                      onClick={() => { update(choice.card, { areaId: area.id }); dismiss(); }} />
                  ))
                : cardTypes.map(type => (
                    <ChoiceRow key={type} label={typeLabel[type]} selected={destination(choice.card).type === type}
                      onClick={() => { update(choice.card, { type }); dismiss(); }} />
                  ))}
            </div>
          )}
        </BottomSheet>
      )}
      {discard && (
        <BottomSheet title="Отклонить все карточки?" dismissLabel="Отмена" onDismiss={() => setDiscard(false)}>
          <button className="btn danger" disabled={busy} onClick={() => void save(false)}>Отклонить все</button>
        </BottomSheet>
      )}
    </>
  );
}

function ChoiceRow({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button className="settings-row" type="button" aria-pressed={selected} onClick={onClick}>
      <span className="settings-row-title">{label}</span>
      {selected && <span className="settings-check" aria-hidden="true">✓</span>}
    </button>
  );
}

function Timecode({ source, seconds }: { source: Source; seconds: number }) {
  return <a className="tc" href={sourceLink(source.url, source.platform, seconds)}
    target="_blank" rel="noreferrer">{fmtTime(seconds)}</a>;
}

function Transcript({ source, text }: { source: Source; text: string }) {
  return (
    <details className="card review-transcript">
      <summary className="card-title">Расшифровка</summary>
      {text.split('\n').map((line, index) => {
        const timing = line.match(/^\[(\d{2}):(\d{2}):(\d{2})\]\s*(.*)$/);
        if (!timing) return <div key={index}>{line}</div>;
        const [, hours, minutes, seconds, content] = timing;
        const start = Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
        return <div key={index}><Timecode source={source} seconds={start} />{' '}{content}</div>;
      })}
    </details>
  );
}

function ReviewedCards({ cards }: { cards: Card[] }) {
  const approved = cards.filter(card => card.status === 'approved');
  if (!approved.length) return <p className="sub">{cards.length ? 'Карточки отклонены.' : 'Карточек пока нет.'}</p>;
  return (
    <div className="list">
      {approved.map(card => (
        <Link key={card.id} to={`/card/${card.id}`} className="row">
          <span className="row-title">{card.title}</span>
          <span className="sub">{typeLabel[card.type]}</span>
          <ChevronIcon size={16} />
        </Link>
      ))}
    </div>
  );
}
