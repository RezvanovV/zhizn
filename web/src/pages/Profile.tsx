import { useState, type FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import { Link } from 'react-router-dom';
import { ChevronIcon, ProfileIcon } from '../components/Icons';
import { ErrorBox, Loading } from '../components/Status';
import { api } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';
import { AddArea } from './Base';

type Action = 'name' | 'password' | 'logout';

export default function Profile({ user }: { user: User }) {
  const savedFirstName = typeof user.user_metadata.first_name === 'string' ? user.user_metadata.first_name : '';
  const savedLastName = typeof user.user_metadata.last_name === 'string' ? user.user_metadata.last_name : '';
  const [theme, setTheme] = useState(() => localStorage.getItem('zhizn-theme') || 'system');
  function changeTheme(value: string) {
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

      <details className="profile-settings list">
        <summary className="row"><span className="row-title">Настройки</span><ChevronIcon /></summary>
        <div className="profile-panel">
          <label className="profile-field"><span className="label">Тема</span>
            <select className="input" value={theme} onChange={e => changeTheme(e.target.value)}>
              <option value="system">Системная</option><option value="light">Светлая</option><option value="dark">Тёмная</option>
            </select>
          </label>
        </div>
      </details>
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
    </main>
  );
}
