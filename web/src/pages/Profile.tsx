import { useState, useEffect, useRef, type FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import { Link } from 'react-router-dom';
import { ChevronIcon, ProfileIcon } from '../components/Icons';
import { ErrorBox, Loading } from '../components/Status';
import { api } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';
import { AddArea } from './Base';

type Action = 'name' | 'password' | 'logout';
type SettingsPanel = 'settings' | 'theme' | 'trash';

const themes = [
  { value: 'system', label: 'Системная', description: 'Как на устройстве' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
] as const;
type Theme = typeof themes[number]['value'];

export default function Profile({ user }: { user: User }) {
  const savedFirstName = typeof user.user_metadata.first_name === 'string' ? user.user_metadata.first_name : '';
  const savedLastName = typeof user.user_metadata.last_name === 'string' ? user.user_metadata.last_name : '';
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('zhizn-theme');
    return themes.find(option => option.value === saved)?.value ?? 'system';
  });
  const [panel, setPanel] = useState<SettingsPanel | null>(null);

  function changeTheme(value: Theme) {
    setTheme(value);
    localStorage.setItem('zhizn-theme', value);
    document.documentElement.dataset.theme = value;
  }
  const [firstName, setFirstName] = useState(savedFirstName);
  const [lastName, setLastName] = useState(savedLastName);
  const [editingName, setEditingName] = useState(false);
  const [pending, setPending] = useState<Action>();
  const [feedback, setFeedback] = useState<{ action: Action; text: string; error: boolean }>();
  const { data: areas, error: areasError, reload } = useLoad(() => api.areas(), [user.id]);

  async function perform(action: Action, operation: () => Promise<string | void>) {
    setPending(action);
    setFeedback(undefined);
    try {
      const text = await operation();
      if (text) setFeedback({ action, text, error: false });
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      setFeedback({ action, text, error: true });
    } finally {
      setPending(undefined);
    }
  }

  function saveName(event: FormEvent) {
    event.preventDefault();
    void perform('name', async () => {
      const data = { first_name: firstName.trim(), last_name: lastName.trim() };
      const { error } = await supabase.auth.updateUser({ data });
      if (error) throw new Error('Не удалось сохранить имя и фамилию. Попробуй ещё раз.');
      setFirstName(data.first_name);
      setLastName(data.last_name);
      setEditingName(false);
    });
  }

  function editName() {
    setFirstName(savedFirstName);
    setLastName(savedLastName);
    setFeedback(undefined);
    setEditingName(true);
  }

  function changePassword(email: string) {
    void perform('password', async () => {
      const redirectTo = new URL(import.meta.env.BASE_URL, window.location.href).href;
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw new Error('Не удалось отправить письмо. Попробуй чуть позже.');
      return 'Ссылка для смены пароля отправлена на твою почту.';
    });
  }

  function logout() {
    void perform('logout', async () => {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw new Error('Не удалось выйти из аккаунта. Попробуй ещё раз.');
      return 'Выход выполнен.';
    });
  }

  function message(action: Action) {
    if (feedback?.action !== action) return null;
    return (
      <span className={feedback.error ? 'error-text' : 'sub'} role={feedback.error ? 'alert' : 'status'}>
        {feedback.text}
      </span>
    );
  }

  const fullName = [savedFirstName, savedLastName].filter(Boolean).join(' ');
  const initials = [savedFirstName, savedLastName].map(name => Array.from(name)[0]).join('').toLocaleUpperCase('ru');

  return (
    <main className="screen profile">
      <header className="profile-identity">
        <span className="profile-avatar" aria-hidden="true">{initials || <ProfileIcon size={20} />}</span>
        <h1 className="h1">{fullName || 'Профиль'}</h1>
      </header>

      <section className="profile-section" aria-labelledby="profile-areas">
        <h2 className="section-title" id="profile-areas">Сферы</h2>
        {areasError && <><ErrorBox error={areasError} /><button className="btn ghost" onClick={reload}>Повторить</button></>}
        {!areas && !areasError && <Loading />}
        {areas && (
          <>
            {areas.length === 0 && <p className="sub">Сфер пока нет.</p>}
            {areas.length > 0 && (
              <div className="list">
                {areas.map(area => (
                  <Link key={area.id} className="row" to={`/area/${area.id}`}>
                    <span className="swatch" style={{ background: area.color }} />
                    <span className="row-title">{area.name}</span>
                    <ChevronIcon />
                  </Link>
                ))}
              </div>
            )}
            <AddArea onAdded={reload} />
          </>
        )}
      </section>

      <div className="settings-group">
        <button type="button" className="settings-row" aria-haspopup="dialog" onClick={() => setPanel('settings')}>
          <span className="settings-icon"><SettingsIcon kind="settings" /></span>
          <span className="settings-row-title">Настройки</span>
          <ChevronIcon size={16} />
        </button>
      </div>
      <details className="profile-settings list">
        <summary className="row">
          <span className="row-title">Настройки аккаунта</span>
          <ChevronIcon />
        </summary>
        <div className="profile-panel">
          {editingName ? (
            <form className="profile-panel" onSubmit={saveName}>
              <div className="profile-fields">
                <label className="profile-field">
                  <span className="label">Имя</span>
                  <input className="input" autoComplete="given-name" maxLength={80} autoFocus
                    value={firstName} disabled={pending === 'name'} onChange={event => setFirstName(event.target.value)} />
                </label>
                <label className="profile-field">
                  <span className="label">Фамилия</span>
                  <input className="input" autoComplete="family-name" maxLength={80}
                    value={lastName} disabled={pending === 'name'} onChange={event => setLastName(event.target.value)} />
                </label>
              </div>
              {message('name')}
              <div className="profile-edit-actions">
                <button type="button" className="profile-text-button" disabled={Boolean(pending)}
                  onClick={() => { setEditingName(false); setFeedback(undefined); }}>Отмена</button>
                <button className="profile-text-button" disabled={Boolean(pending)}>
                  {pending === 'name' ? 'Сохраняю…' : 'Готово'}
                </button>
              </div>
            </form>
          ) : (
            <button type="button" className="profile-text-button" onClick={editName}>Изменить имя и фамилию</button>
          )}
          <div className="profile-field">
            <span className="label">Почта</span>
            <span className="profile-email">{user.email || 'Почта не указана'}</span>
          </div>
          {user.email && (
            <button type="button" className="profile-text-button" disabled={Boolean(pending)}
              onClick={() => user.email && changePassword(user.email)}>
              {pending === 'password' ? 'Отправляю…' : 'Сменить пароль'}
            </button>
          )}
          {message('password')}
        </div>
      </details>

      <button type="button" className="btn profile-logout" disabled={Boolean(pending)} onClick={logout}>
        {pending === 'logout' ? 'Выхожу…' : 'Выйти из аккаунта'}
      </button>
      {message('logout')}
      <SettingsDialog panel={panel} setPanel={setPanel} theme={theme} changeTheme={changeTheme} />
    </main>
  );
}

function SettingsDialog({ panel, setPanel, theme, changeTheme }: {
  panel: SettingsPanel | null;
  setPanel: (panel: SettingsPanel | null) => void;
  theme: Theme;
  changeTheme: (theme: Theme) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const swipeStart = useRef<number | null>(null);
  const open = panel !== null;
  const title = panel === 'theme' ? 'Тема' : panel === 'trash' ? 'Корзина' : 'Настройки';
  const themeLabel = themes.find(option => option.value === theme)?.label;
  const close = () => setPanel(panel === 'settings' ? null : 'settings');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    dialog.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (panel) {
      if (dialogRef.current) dialogRef.current.scrollTop = 0;
      closeRef.current?.focus();
    }
  }, [panel]);

  return (
    <dialog
      ref={dialogRef}
      className={`settings-dialog settings-dialog-${panel ?? 'settings'}`}
      aria-labelledby="settings-dialog-title"
      onCancel={event => {
        event.preventDefault();
        close();
      }}
      onClick={event => {
        if (event.target === event.currentTarget && panel !== 'settings') close();
      }}
    >
      {panel && (
        <div className="settings-dialog-content">
          <header className="settings-dialog-header">
            {panel !== 'settings' && (
              <div
                className="settings-grabber"
                aria-hidden="true"
                onTouchStart={event => { swipeStart.current = event.touches[0].clientY; }}
                onTouchEnd={event => {
                  const start = swipeStart.current;
                  swipeStart.current = null;
                  if (start !== null && event.changedTouches[0].clientY - start > 65) close();
                }}
                onTouchCancel={() => { swipeStart.current = null; }}
              />
            )}
            {panel === 'settings' ? (
              <button ref={closeRef} type="button" className="settings-close settings-back" onClick={close}>
                <ChevronIcon size={18} /> Профиль
              </button>
            ) : (
              <button ref={closeRef} type="button" className="settings-close" onClick={close}>Готово</button>
            )}
            <h2 id="settings-dialog-title">{title}</h2>
          </header>

          {panel === 'settings' && (
            <div className="settings-group">
              <button type="button" className="settings-row" onClick={() => setPanel('theme')}>
                <span className="settings-icon"><SettingsIcon kind="theme" /></span>
                <span className="settings-row-title">Тема</span>
                <span className="settings-value">{themeLabel}</span>
                <ChevronIcon size={16} />
              </button>
              <button type="button" className="settings-row" onClick={() => setPanel('trash')}>
                <span className="settings-icon settings-icon-muted"><SettingsIcon kind="trash" /></span>
                <span className="settings-row-title">Корзина</span>
                <ChevronIcon size={16} />
              </button>
            </div>
          )}

          {panel === 'theme' && (
            <div className="settings-group" role="group" aria-labelledby="settings-dialog-title">
              {themes.map(option => (
                <button
                  key={option.value}
                  type="button"
                  className="settings-row"
                  aria-pressed={option.value === theme}
                  onClick={() => changeTheme(option.value)}
                >
                  <span className="settings-row-title">
                    {option.label}
                    {'description' in option && <small>{option.description}</small>}
                  </span>
                  {option.value === theme && <span className="settings-check" aria-hidden="true">✓</span>}
                </button>
              ))}
            </div>
          )}

          {panel === 'trash' && <TrashCards />}
        </div>
      )}
    </dialog>
  );
}

function SettingsIcon({ kind }: { kind: SettingsPanel }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === 'settings' && <path d="M4 6h16M4 12h16M4 18h16M8 4v4M16 10v4M10 16v4" />}
      {kind === 'theme' && <><circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" /></>}
      {kind === 'trash' && <path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6" />}
    </svg>
  );
}

function TrashCards() {
  const { data, error, reload } = useLoad(() => api.trashCards(), []);
  const [restoring, setRestoring] = useState('');
  const [failure, setFailure] = useState('');

  async function restore(id: string) {
    setRestoring(id);
    setFailure('');
    try {
      await api.restoreCard(id);
      reload();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    } finally {
      setRestoring('');
    }
  }

  return (
    <>
      {error && <ErrorBox error={error} />}
      {!data && !error && <Loading />}
      {failure && <p className="error-text" role="alert">{failure}</p>}
      {data?.length === 0 && (
        <div className="settings-empty">
          <span className="settings-icon settings-icon-muted"><SettingsIcon kind="trash" /></span>
          <strong>Корзина пуста</strong>
          <span>Здесь появятся карточки, удалённые из базы.</span>
        </div>
      )}
      {!!data?.length && (
        <ul className="settings-group settings-trash-list">
          {data.map(card => (
            <li className="settings-row" key={card.id}>
              <span className="settings-row-title">{card.title}</span>
              <button type="button" className="settings-close" disabled={!!restoring} onClick={() => void restore(card.id)}>
                {restoring === card.id ? 'Восстанавливаю…' : 'Восстановить'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
