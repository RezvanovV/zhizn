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
  const [panel,setPanel] = useState<'theme'|'trash'|null>(null);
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
          <button className="row" onClick={()=>setPanel('theme')}><span className="row-title">Тема</span><span className="sub">{theme==='dark'?'Тёмная':theme==='light'?'Светлая':'Системная'}</span><ChevronIcon/></button>
          <button className="row" onClick={()=>setPanel('trash')}><span className="row-title">Корзина</span><ChevronIcon/></button>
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
      {panel && <SettingsSheet title={panel==='theme'?'Тема':'Корзина'} close={()=>setPanel(null)}>{panel==='theme'?<div className="list">{[['system','Системная'],['light','Светлая'],['dark','Тёмная']].map(([v,label])=><button key={v} className="row" onClick={()=>changeTheme(v)}><span className="row-title">{label}</span>{theme===v&&<span>✓</span>}</button>)}</div>:<TrashCards/>}</SettingsSheet>}
    </main>
  );
}

function SettingsSheet({title,close,children}:{title:string;close:()=>void;children:import('react').ReactNode}){
 return <div role="dialog" aria-modal="true" aria-label={title} style={{position:'fixed',inset:0,zIndex:100,background:'rgba(0,0,0,.45)',display:'flex',justifyContent:'center',alignItems:'flex-end'}} onClick={close}><section onClick={e=>e.stopPropagation()} style={{background:'var(--bg)',color:'var(--text)',width:'100%',maxWidth:480,height:'94dvh',borderRadius:'24px 24px 0 0',padding:'16px 20px',overflowY:'auto'}}><div className="head-row"><h1 className="h1">{title}</h1><button className="chip" onClick={close}>Готово</button></div>{children}</section></div>;
}
function TrashCards(){
 const {data,error,reload}=useLoad(()=>api.trashCards(),[]);
 const [busy,B]=useState(''),[failure,F]=useState('');
 return <>{error&&<ErrorBox error={error}/>} {!data&&!error&&<Loading/>}{failure&&<span className="error-text">{failure}</span>}{data?.length===0&&<div className="empty">Корзина пуста</div>}{data&&<div className="list">{data.map(c=><div className="row" key={c.id}><span className="row-title">{c.title}</span><button className="chip" disabled={!!busy} onClick={async()=>{B(c.id);F('');try{await api.restoreCard(c.id);reload();}catch(e){F(e instanceof Error?e.message:String(e));}finally{B('');}}}>Восстановить</button></div>)}</div>}</>;
}
