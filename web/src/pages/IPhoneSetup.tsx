import { useState } from 'react';
import { Link } from 'react-router-dom';
import BottomSheet from '../components/BottomSheet';
import { ChevronIcon } from '../components/Icons';
import { ErrorBox, Loading } from '../components/Status';
import { api } from '../lib/api';
import { iPhoneSyncEndpoint, makeIPhoneKey, shortcut } from '../lib/iphone';
import { useLoad } from '../lib/useLoad';

const instructions = 'https://github.com/RezvanovV/zhizn/blob/main/docs/IPHONE_CALENDAR.md';

export default function IPhoneSetup() {
  const { data: connection, error, reload } = useLoad(api.iPhoneConnection, []);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [failure, setFailure] = useState('');
  const [disconnect, setDisconnect] = useState(false);

  async function change(connected: boolean) {
    setBusy(true);
    setFailure('');
    setStatus('');
    try {
      const credential = connected ? await makeIPhoneKey() : null;
      await api.setIPhoneKey(credential?.hash ?? null);
      setKey(credential?.key ?? '');
      setDisconnect(false);
      reload();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setStatus('Скопировано');
    } catch {
      setStatus('Выдели и скопируй значение вручную.');
    }
  }

  return (
    <main className="screen no-nav settings-page">
      <Link to="/calendar" className="back settings-back"><ChevronIcon size={18} /> Календарь</Link>
      <h1 className="h1">iPhone</h1>
      {error && <ErrorBox error={error} />}
      {connection === undefined && !error && <Loading />}
      {connection !== undefined && (
        <section className="card">
          <span className="section-title">Календари и напоминания</span>
          <p className="card-text">
            {connection?.last_sync_at
              ? `Обновлено ${new Date(connection.last_sync_at).toLocaleString('ru-RU')}`
              : 'Данные появятся после первого запуска команды на iPhone.'}
          </p>
          <a href={instructions} target="_blank" rel="noreferrer">Настроить команды</a>
          {connection?.key_hash
            ? <a href={shortcut('Жизнь — синхронизация')} className="btn secondary">Запустить синхронизацию</a>
            : null}
          <div className="account-actions">
            <button type="button" className="btn secondary small" disabled={busy}
              onClick={() => void change(true)}>{connection?.key_hash ? 'Заменить ключ' : 'Создать ключ'}</button>
            {connection?.key_hash && <button type="button" className="btn danger small" disabled={busy}
              onClick={() => setDisconnect(true)}>Отключить</button>}
          </div>
        </section>
      )}
      {key && (
        <section className="card account-form">
          <label>Адрес синхронизации<input className="input" value={iPhoneSyncEndpoint} readOnly /></label>
          <button type="button" className="settings-close" onClick={() => void copy(iPhoneSyncEndpoint)}>Скопировать адрес</button>
          <label>Ключ команды<input className="input" value={key} readOnly autoComplete="off" /></label>
          <button type="button" className="settings-close" onClick={() => void copy(key)}>Скопировать ключ</button>
          <span className="sub">Сохрани ключ в команде на iPhone. Здесь он показывается один раз.</span>
        </section>
      )}
      {status && <span className="sub" role="status">{status}</span>}
      {failure && <span className="error-text" role="alert">{failure}</span>}
      {disconnect && (
        <BottomSheet title="Отключить iPhone?" dismissLabel="Отмена" onDismiss={() => setDisconnect(false)}>
          <p className="card-text">Из «Жизни» исчезнут импортированные события и напоминания. На iPhone они сохранятся.</p>
          <button type="button" className="btn danger" disabled={busy} onClick={() => void change(false)}>Отключить</button>
        </BottomSheet>
      )}
    </main>
  );
}
