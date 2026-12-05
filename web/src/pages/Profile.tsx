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
  const [firstName, setFirstName] = useState(savedFirstName);
  const [lastName, setLastName] = useState(savedLastName);
  const [pending, setPending] = useState<Action>();
  const [feedback, setFeedback] = useState<{ action: Action; text: string; error: boolean }>();
  const { data: areas, error: areasError, reload } = useLoad(() => api.areas(), [user.id]);

  async function perform(action: Action, operation: () => Promise<string>) {
    setPending(action);
    setFeedback(undefined);
    try {
      setFeedback({ action, text: await operation(), error: false });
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
      return 'Имя и фамилия сохранены.';
    });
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
      <h1 className="h1">Профиль</h1>
      <form className="card profile-panel" onSubmit={saveName}>
        <div className="profile-identity">
          <span className="profile-avatar" aria-hidden="true">{initials || <ProfileIcon />}</span>
          <h2 className="section-title">{fullName || 'Личные данные'}</h2>
        </div>
        <div className="profile-fields">
          <label className="profile-field">
            <span className="label">Имя</span>
            <input className="input" autoComplete="given-name" maxLength={80}
              value={firstName} disabled={pending === 'name'} onChange={event => setFirstName(event.target.value)} />
          </label>
          <label className="profile-field">
            <span className="label">Фамилия</span>
            <input className="input" autoComplete="family-name" maxLength={80}
              value={lastName} disabled={pending === 'name'} onChange={event => setLastName(event.target.value)} />
          </label>
        </div>
        {message('name')}
        <button className="btn primary" disabled={Boolean(pending)}>
          {pending === 'name' ? 'Сохраняю…' : 'Сохранить'}
        </button>
      </form>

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

      <section className="profile-section" aria-labelledby="profile-account">
        <h2 className="section-title" id="profile-account">Настройки аккаунта</h2>
        <div className="card profile-panel">
          <div className="profile-field">
            <span className="label">Почта</span>
            <span className="profile-email">{user.email || 'Почта не указана'}</span>
          </div>
          {user.email && (
            <button type="button" className="btn ghost" disabled={Boolean(pending)}
              onClick={() => user.email && changePassword(user.email)}>
              {pending === 'password' ? 'Отправляю…' : 'Сменить пароль'}
            </button>
          )}
          {message('password')}
        </div>
      </section>

      <button type="button" className="btn profile-logout" disabled={Boolean(pending)} onClick={logout}>
        {pending === 'logout' ? 'Выхожу…' : 'Выйти из аккаунта'}
      </button>
      {message('logout')}
    </main>
  );
}
