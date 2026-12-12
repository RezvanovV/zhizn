import { useState, type FormEvent, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { Link } from 'react-router-dom';
import BottomSheet from '../components/BottomSheet';
import { ChevronIcon, ProfileIcon } from '../components/Icons';
import { ErrorBox, Loading } from '../components/Status';
import { api } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';

const themes = [
  { value: 'system', label: 'Системная' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
] as const;
type Theme = typeof themes[number]['value'];
type AccountAction = 'name' | 'password' | 'logout';

function SettingsPage({ title, back, children }: {
  title: string;
  back: { to: string; label: string };
  children: ReactNode;
}) {
  return (
    <main className="screen no-nav settings-page">
      <Link to={back.to} className="back settings-back">
        <ChevronIcon size={18} /> {back.label}
      </Link>
      <h1 className="h1">{title}</h1>
      {children}
    </main>
  );
}

export default function Settings() {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('zhizn-theme');
    return themes.find(option => option.value === saved)?.value ?? 'system';
  });
  const [sheet, setSheet] = useState<'theme' | 'trash'>();

  function changeTheme(value: Theme) {
    setTheme(value);
    localStorage.setItem('zhizn-theme', value);
    document.documentElement.dataset.theme = value;
  }

  return (
    <SettingsPage title="Настройки" back={{ to: '/profile', label: 'Профиль' }}>
      <div className="settings-group">
        <Link className="settings-row" to="/profile/settings/account">
          <span className="settings-icon"><ProfileIcon size={18} /></span>
          <span className="settings-row-title">Аккаунт</span>
          <ChevronIcon size={16} />
        </Link>
        <button type="button" className="settings-row" aria-haspopup="dialog" onClick={() => setSheet('theme')}>
          <span className="settings-icon"><SettingsIcon kind="theme" /></span>
          <span className="settings-row-title">Тема</span>
          <span className="settings-value">{themes.find(option => option.value === theme)?.label}</span>
          <ChevronIcon size={16} />
        </button>
        <button type="button" className="settings-row" aria-haspopup="dialog" onClick={() => setSheet('trash')}>
          <span className="settings-icon muted-icon"><SettingsIcon kind="trash" /></span>
          <span className="settings-row-title">Корзина</span>
          <ChevronIcon size={16} />
        </button>
      </div>
      {sheet === 'theme' && (
        <BottomSheet title="Тема" onDismiss={() => setSheet(undefined)}>
          <div className="settings-group">
            {themes.map(option => (
              <button key={option.value} type="button" className="settings-row"
                aria-pressed={option.value === theme} onClick={() => changeTheme(option.value)}>
                <span className="settings-row-title">{option.label}</span>
                {option.value === theme && <span className="settings-check" aria-hidden="true">✓</span>}
              </button>
            ))}
          </div>
        </BottomSheet>
      )}
      {sheet === 'trash' && (
        <BottomSheet title="Корзина" onDismiss={() => setSheet(undefined)}>
          <TrashCards />
        </BottomSheet>
      )}
    </SettingsPage>
  );
}

export function Account({ user }: { user: User }) {
  const [name, setName] = useState<{ first: string; last: string }>();
  const [pending, setPending] = useState<AccountAction>();
  const [feedback, setFeedback] = useState<{ text: string; error: boolean }>();

  async function perform(action: AccountAction, operation: () => Promise<string | void>) {
    setPending(action);
    setFeedback(undefined);
    try {
      const text = await operation();
      if (text) setFeedback({ text, error: false });
    } catch (error) {
      setFeedback({ text: error instanceof Error ? error.message : String(error), error: true });
    } finally {
      setPending(undefined);
    }
  }

  function saveName(event: FormEvent) {
    event.preventDefault();
    if (!name) return;
    void perform('name', async () => {
      const { error } = await supabase.auth.updateUser({
        data: { first_name: name.first.trim(), last_name: name.last.trim() },
      });
      if (error) throw new Error('Не удалось сохранить имя. Попробуй ещё раз.');
      setName(undefined);
      return 'Имя сохранено';
    });
  }

  function changePassword(email: string) {
    void perform('password', async () => {
      const redirectTo = new URL(import.meta.env.BASE_URL, window.location.href).href;
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw new Error('Не удалось отправить письмо. Попробуй чуть позже.');
      return 'Ссылка для смены пароля отправлена на почту';
    });
  }

  const first = typeof user.user_metadata.first_name === 'string' ? user.user_metadata.first_name : '';
  const last = typeof user.user_metadata.last_name === 'string' ? user.user_metadata.last_name : '';

  return (
    <SettingsPage title="Аккаунт" back={{ to: '/profile/settings', label: 'Настройки' }}>
      {name ? (
        <form className="card account-form" onSubmit={saveName}>
          <label>Имя<input className="input" autoComplete="given-name" maxLength={80}
            autoFocus value={name.first} disabled={!!pending}
            onChange={event => setName({ ...name, first: event.target.value })} /></label>
          <label>Фамилия<input className="input" autoComplete="family-name" maxLength={80}
            value={name.last} disabled={!!pending}
            onChange={event => setName({ ...name, last: event.target.value })} /></label>
          <div className="account-actions">
            <button type="button" className="settings-close" disabled={!!pending}
              onClick={() => { setName(undefined); setFeedback(undefined); }}>Отмена</button>
            <button type="submit" className="settings-close" disabled={!!pending}>
              {pending === 'name' ? 'Сохраняю…' : 'Готово'}
            </button>
          </div>
        </form>
      ) : (
        <div className="settings-group">
          <button type="button" className="settings-row" disabled={!!pending}
            onClick={() => { setFeedback(undefined); setName({ first, last }); }}>
            <span className="settings-row-title">Имя и фамилия</span>
            <span className="settings-value">{[first, last].filter(Boolean).join(' ')}</span>
            <ChevronIcon size={16} />
          </button>
          <div className="settings-row">
            <span className="settings-row-title">Почта</span>
            <span className="settings-value">{user.email || 'Не указана'}</span>
          </div>
          {user.email && (
            <button type="button" className="settings-row settings-action" disabled={!!pending}
              onClick={() => changePassword(user.email!)}>
              {pending === 'password' ? 'Отправляю…' : 'Сменить пароль'}
            </button>
          )}
        </div>
      )}
      {feedback && <span className={feedback.error ? 'error-text' : 'sub'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</span>}
      <div className="settings-group">
        <button type="button" className="settings-row settings-danger" disabled={!!pending}
          onClick={() => void perform('logout', async () => {
            const { error } = await supabase.auth.signOut({ scope: 'local' });
            if (error) throw new Error('Не удалось выйти из аккаунта. Попробуй ещё раз.');
          })}>
          {pending === 'logout' ? 'Выхожу…' : 'Выйти из аккаунта'}
        </button>
      </div>
    </SettingsPage>
  );
}

export function SettingsIcon({ kind }: { kind: 'settings' | 'theme' | 'trash' }) {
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
      {data?.length === 0 && <p className="empty">Корзина пуста</p>}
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
