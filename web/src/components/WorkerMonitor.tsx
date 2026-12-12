import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import type { WorkerReport, WorkerSample } from '../lib/types';

const instruments = [
  { name: 'download', tool: 'yt-dlp', action: 'Скачивает аудио' },
  { name: 'audio', tool: 'FFmpeg', action: 'Готовит дорожку' },
  { name: 'transcribe', tool: 'GigaAM', action: 'Распознаёт речь' },
  { name: 'summarize', tool: 'Qwen', action: 'Собирает выводы' },
  { name: 'save', tool: 'Supabase', action: 'Сохраняет результат' },
] as const;

export default function WorkerMonitor() {
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState<WorkerReport | null>();
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let loading = false;
    let timer: number | undefined;

    async function refresh() {
      if (loading || document.visibilityState !== 'visible') return;
      loading = true;
      try {
        const current = await api.workerMonitor();
        if (active) {
          setReport(current);
          setError(false);
        }
      } catch {
        if (active) setError(true);
      } finally {
        loading = false;
      }
      if (active && document.visibilityState === 'visible') {
        timer = window.setTimeout(refresh, open ? 3_000 : 15_000);
      }
    }

    function syncVisibility() {
      window.clearTimeout(timer);
      if (document.visibilityState === 'visible') refresh();
    }

    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', syncVisibility);
    };
  }, [open]);

  const task = report?.snapshot;
  const age = report ? (Date.now() - new Date(report.updated_at).getTime()) / 1000 : Infinity;
  const online = !error && age < (task?.status === 'working' ? 16 : 70);
  const running = online && task?.status === 'working';
  const activeStage = task?.stages.find((stage) => stage.status === 'working');
  const currentTool = instruments.find(({ name }) => name === activeStage?.name);
  const label = error ? 'Нет связи'
    : report === undefined ? 'Подключение'
    : !online ? 'ПК не отвечает'
    : running ? currentTool?.tool ?? 'В работе'
    : 'Ждёт ссылку';

  return (
    <section className="card worker-monitor" aria-label="Обработка на ПК">
      <button className="worker-monitor-toggle" type="button" aria-expanded={open}
        aria-controls="worker-monitor-details" onClick={() => setOpen(!open)}>
        <span className="card-title">Обработка на ПК</span>
        <span className="worker-monitor-meta">
          <span role="status" className={`worker-monitor-status${online ? ' online' : ''}${running ? ' running' : ''}`}>
            {label}
          </span>
          <span className={`worker-monitor-chevron${open ? ' open' : ''}`} aria-hidden="true" />
        </span>
      </button>
      {open && <div className="worker-monitor-details" id="worker-monitor-details">
        {!task?.source_id ? (
          <p className="sub">{online ? 'Здесь появятся этапы обработки следующего видео.' : 'Обработчик ещё не прислал данные.'}</p>
        ) : (
          <>
            <div className="worker-monitor-heading">
              <span className="sub">{running ? 'Сейчас в работе' : task.status === 'working' ? 'Последний сигнал' : 'Последняя обработка'}</span>
              {task.status === 'done'
                ? <Link className="card-title" to={`/review/${task.source_id}`}>{task.title || 'Открыть результат'}</Link>
                : <span className="card-title">{task.title || 'Видео с YouTube'}</span>}
            </div>
            <ol className="worker-monitor-stages">
              {instruments.map(({ name, tool, action }) => {
                const stage = task.stages.find((item) => item.name === name);
                const status = stage?.status ?? 'waiting';
                return (
                  <li className={`worker-monitor-stage ${status}`} key={name}
                    aria-current={running && status === 'working' ? 'step' : undefined}>
                    <span className="worker-monitor-dot" aria-hidden="true">{status === 'done' ? '✓' : status === 'error' ? '!' : ''}</span>
                    <span><b>{tool}</b><span className="sub">{action}</span></span>
                    <span className="worker-monitor-duration">
                      {stage ? `${stage.seconds.toLocaleString('ru-RU', { maximumFractionDigits: 1 })} с` : '—'}
                    </span>
                  </li>
                );
              })}
            </ol>
            {task.error && <p className="error-text">{task.error}</p>}
            {task.samples.length > 0 && (
              <div className="worker-monitor-metrics">
                <Metric samples={task.samples} field="cpu" label="CPU обработки" memory="ram_mib" />
                <Metric samples={task.samples} field="gpu" label="Вся видеокарта" memory="vram_mib" />
              </div>
            )}
          </>
        )}
      </div>}
    </section>
  );
}

function Metric({ samples, field, label, memory }: {
  samples: WorkerSample[];
  field: 'cpu' | 'gpu';
  memory: 'ram_mib' | 'vram_mib';
  label: string;
}) {
  const latest = samples[samples.length - 1];
  return (
    <div className={`worker-monitor-metric ${field}`}>
      <span className="sub">{label}</span>
      <strong>{latest[field] == null ? '—' : `${latest[field]}%`}</strong>
      <div className="worker-monitor-graph" aria-hidden="true">
        {samples.map((sample, index) => (
          <span key={index} style={{ height: `${Math.max(4, Math.min(100, sample[field] ?? 0))}%` }} />
        ))}
      </div>
      {latest[memory] != null && <span className="sub">{memory === 'ram_mib' ? 'RAM' : 'VRAM'} · {latest[memory].toLocaleString('ru-RU')} МиБ</span>}
    </div>
  );
}
