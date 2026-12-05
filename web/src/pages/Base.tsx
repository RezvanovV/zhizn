import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { plural, platformLabel, typeLabel } from '../lib/format';
import type { CardWithSource } from '../lib/types';
import { SearchIcon } from '../components/Icons';
import { ErrorBox, Loading } from '../components/Status';

// Палитра для новых сфер (в тон макету)
export const AREA_COLORS = ['#E3F1EA', '#E6EEFF', '#FCE4E4', '#FCEBDD', '#EEE6FB', '#F5F0D8', '#DDF1F4', '#F1E4D6'];

export default function Base() {
  const { data, error, reload } = useLoad(async () => {
    const [areas, counts, stats] = await Promise.all([api.areas(), api.areaCounts(), api.stats()]);
    return { areas, counts, stats };
  }, []);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CardWithSource[] | null>(null);
  const [searchError, setSearchError] = useState('');

  // Поиск с небольшой задержкой, чтобы не дёргать базу на каждую букву
  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setResults(null);
      return;
    }
    const t = setTimeout(() => {
      api
        .search(text)
        .then((r) => {
          setResults(r);
          setSearchError('');
        })
        .catch((e) => setSearchError(e instanceof Error ? e.message : String(e)));
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <main className="screen">
      <div className="head">
        <h1 className="h1">База знаний</h1>
        {data && (
          <span className="sub">
            {data.stats.cards} {plural(data.stats.cards, ['карточка', 'карточки', 'карточек'])} из {data.stats.sources}{' '}
            {plural(data.stats.sources, ['видео', 'видео', 'видео'])}
          </span>
        )}
      </div>

      <div className="search">
        <span className="muted">
          <SearchIcon size={18} />
        </span>
        <input
          type="search"
          placeholder="Что я сохранял про спину?"
          aria-label="Поиск по базе"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {searchError && <span className="error-text">Поиск не сработал: {searchError}</span>}

      {results ? (
        <SearchResults results={results} />
      ) : (
        <>
          {error && <ErrorBox error={error} />}
          {!data && !error && <Loading />}
          {data && (
            <>
              <div className="list">
                {data.areas.map((a) => (
                  <Link key={a.id} to={`/area/${a.id}`} className="row">
                    <span className="swatch" style={{ background: a.color }} />
                    <span className="row-title">{a.name}</span>
                    <span className="sub">{data.counts[a.id] ?? 0}</span>
                  </Link>
                ))}
              </div>
              <AddArea onAdded={reload} />
            </>
          )}
        </>
      )}
    </main>
  );
}

function SearchResults({ results }: { results: CardWithSource[] }) {
  if (results.length === 0) return <div className="empty">Ничего не нашлось. Попробуй другое слово.</div>;
  return (
    <div className="list">
      {results.map((c) => (
        <Link key={c.id} to={`/card/${c.id}`} className="row">
          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 15, fontWeight: 600 }}>{c.title}</span>
            <span className="sub">
              {typeLabel[c.type]}
              {c.sources ? ` · ${platformLabel[c.sources.platform]}` : ''}
            </span>
          </span>
          <span className="sub">→</span>
        </Link>
      ))}
    </div>
  );
}

const catalog = [
  ['Здоровье и образ жизни','Питание','Здоровье','Сон','Психология','Уход за собой','Медитация'],
  ['Спорт','Фитнес','Бег','Велоспорт','Плавание','Баскетбол','Футбол','Теннис','Йога','Единоборства','Туризм'],
  ['Работа и развитие','Работа','Бизнес','Маркетинг','Продажи','Финансы','ИИ и код','Дизайн','Управление проектами','Карьера'],
  ['Обучение','Чтение','Иностранные языки','История','Наука','Математика','Самообразование'],
  ['Творчество','Музыка','Рисование','Фотография','Видеосъёмка','Писательство','Рукоделие'],
  ['Дом и повседневность','Кулинария','Ремонт','Дом и быт','Садоводство','Автомобили','Питомцы'],
  ['Досуг и отношения','Путешествия','Игры','Кино','Семья','Отношения','Общение','Волонтёрство'],
];

export function AddArea({ onAdded }: { onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const {data: existing, reload} = useLoad(() => api.areas(), [open]);
  useEffect(() => {
    if (!open) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = old; };
  }, [open]);
  async function add(name: string, color: string) {
    setBusy(name); setError('');
    try { await api.addArea(name,color); reload(); onAdded(); }
    catch(err) { setError(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(''); }
  }
  return <>
    <button className="btn secondary" onClick={() => {setQuery('');setError('');setOpen(true);}}>+ Добавить сферу</button>
    {open && <div role="dialog" aria-modal="true" aria-label="Каталог сфер" style={{position:'fixed',inset:0,zIndex:100,background:'rgba(0,0,0,.45)',display:'flex',justifyContent:'center',alignItems:'flex-end'}} onClick={() => !busy && setOpen(false)}>
      <section onClick={e => e.stopPropagation()} style={{background:'var(--bg)',color:'var(--text)',width:'100%',maxWidth:480,height:'94dvh',borderRadius:'24px 24px 0 0',display:'flex',flexDirection:'column',padding:'12px 20px 0',gap:12}}>
        <div style={{width:36,height:4,borderRadius:4,background:'var(--border)',alignSelf:'center'}} />
        <div className="head-row"><h2 className="h2">Добавить сферу</h2><button className="chip" disabled={!!busy} onClick={() => setOpen(false)}>Готово</button></div>
        <div className="search"><SearchIcon size={18}/><input type="search" placeholder="Поиск сфер" value={query} onChange={e => setQuery(e.target.value)}/></div>
        {error && <span className="error-text" role="alert">{error}</span>}
        <div style={{overflowY:'auto',flex:1,paddingBottom:'calc(env(safe-area-inset-bottom) + 24px)'}}>
          {catalog.map(([group,...names],i) => {
            const matches = names.filter(n => (n+' '+group).toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')));
            return matches.length ? <section key={group} style={{marginBottom:18}}><h3 className="section-title" style={{margin:'8px 0'}}>{group}</h3><div className="list">{matches.map(name => {
              const added = existing?.some(a => a.name.toLocaleLowerCase('ru')===name.toLocaleLowerCase('ru'));
              return <div className="row" key={name}><span className="swatch" style={{background:AREA_COLORS[i%AREA_COLORS.length]}}/><span className="row-title">{name}</span><button className="chip outline" disabled={!!busy || !!added || !existing} onClick={() => void add(name,AREA_COLORS[i%AREA_COLORS.length])}>{added ? '✓' : busy===name ? '…' : '+'}</button></div>;
            })}</div></section> : null;
          })}
        </div>
      </section>
    </div>}
  </>;
}
