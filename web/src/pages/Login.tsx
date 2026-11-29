import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { SunIcon } from '../components/Icons';

export default function Login({ notice }: { notice?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [recovering, setRecovering] = useState(false);
  const [message, setMessage] = useState('');

  function switchMode() {
    setRecovering(!recovering);
    setPassword('');
    setError('');
    setMessage('');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    if (recovering) {
      const redirectTo = new URL(import.meta.env.BASE_URL, window.location.href).href;
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
        if (error) {
          setError('Не удалось отправить письмо. Проверь адрес и попробуй чуть позже.');
        } else {
          setMessage('Если эта почта привязана к учётной записи, на неё придёт ссылка для сброса. Проверь также папку «Спам».');
        }
      } catch {
        setError('Не удалось связаться с сервером. Попробуй ещё раз.');
      } finally {
        setBusy(false);
      }
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      setError(
        error.message.includes('Invalid login')
          ? 'Неверная почта или пароль'
          : `Не получилось войти: ${error.message}`,
      );
    }
    // при успехе App сам переключится на приложение
  }

  return (
    <form className="login" onSubmit={submit}>
      <div className="logo">
        <SunIcon size={34} />
      </div>
      <div className="head">
        <h1 className="h1">{recovering ? 'Восстановить пароль' : 'Жизнь'}</h1>
        <span className="sub">{recovering ? 'Введи почту, которую использовал для входа' : 'Твоя база знаний из видео'}</span>
      </div>
      <input
        className="input"
        type="email"
        autoComplete={recovering ? 'email' : 'username'}
        aria-label="Почта"
        placeholder="Почта"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      {!recovering && <input
        className="input"
        type="password"
        autoComplete="current-password"
        aria-label="Пароль"
        placeholder="Пароль"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />}
      {(message || notice) && <span className="sub" role="status">{message || notice}</span>}
      {error && <span className="error-text" role="alert">{error}</span>}
      <button className="btn primary" disabled={busy}>
        {recovering ? (busy ? 'Отправляю…' : 'Отправить ссылку') : (busy ? 'Вхожу…' : 'Войти')}
      </button>
      <button type="button" className="btn ghost" onClick={switchMode} disabled={busy}>
        {recovering ? 'Вернуться ко входу' : 'Забыл пароль?'}
      </button>
    </form>
  );
}
