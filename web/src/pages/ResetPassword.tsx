import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';

export default function ResetPassword({ onSaved }: { onSaved: () => void }) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (password !== confirmation) {
      setError('Пароли не совпадают.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setError(error.code === 'same_password'
          ? 'Выбери пароль, отличный от предыдущего.'
          : 'Не удалось изменить пароль. Попробуй другой пароль или запроси новую ссылку.');
        return;
      }
      await supabase.auth.signOut({ scope: 'local' });
      onSaved();
    } catch {
      setError('Не удалось связаться с сервером. Попробуй ещё раз.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="login" onSubmit={submit}>
      <h1 className="h1">Новый пароль</h1>
      <input className="input" type="password" autoComplete="new-password"
        placeholder="Новый пароль" aria-label="Новый пароль"
        minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} />
      <input className="input" type="password" autoComplete="new-password"
        placeholder="Повтори пароль" aria-label="Повтори пароль"
        minLength={8} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
      {error && <span className="error-text" role="alert">{error}</span>}
      <button className="btn primary" disabled={busy}>{busy ? 'Сохраняю…' : 'Сохранить пароль'}</button>
    </form>
  );
}
