import { useState, useEffect, useRef, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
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
  const [panel,setPanel] = useState<'settings'|'theme'|'trash'|null>(null);
  useEffect(()=>{if(!panel)return; const previous=document.body.style.overflow; document.body.style.overflow='hidden'; const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setPanel(panel==='settings'?null:'settings');}; window.addEventListener('keydown',key); return()=>{document.body.style.overflow=previous;window.removeEventListener('keydown',key);};},[panel]);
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

      <div className="list"><button type="button" className="row" style={{width:'100%',border:0,background:'transparent',color:'inherit',textAlign:'left'}} onClick={()=>setPanel('settings')}><span className="row-title">Настройки</span><ChevronIcon/></button></div>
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
      {panel && createPortal(<>
        <style>{`
          @keyframes settings-in { from { transform:translateX(100%); } to { transform:translateX(0); } }
          @keyframes sheet-in { from { transform:translateY(100%); } to { transform:translateY(0); } }
          .ios-settings-row { appearance:none; display:flex; align-items:center; gap:14px; width:100%; min-height:58px; padding:12px 16px; border:0; background:transparent; color:inherit; font:inherit; text-align:left; cursor:pointer; }
          .ios-settings-row + .ios-settings-row { border-top:1px solid color-mix(in srgb,currentColor 10%,transparent); }
          .ios-settings-row:active { background:color-mix(in srgb,currentColor 7%,transparent); }
          .ios-settings-group { border-radius:16px; overflow:hidden; background:color-mix(in srgb,currentColor 5%,var(--bg)); }
          @media(prefers-reduced-motion:reduce){ .ios-settings-page,.ios-settings-sheet { animation:none!important; } }
        `}</style>
        <section className="ios-settings-page" role="dialog" aria-modal={panel==='settings'} aria-label="Настройки" style={{position:'fixed',inset:0,zIndex:100,background:'var(--bg)',color:'var(--text)',overflowY:'auto',animation:'settings-in .28s ease-out',padding:'max(16px, env(safe-area-inset-top)) 20px 24px'}}>
          <div style={{maxWidth:480,margin:'auto'}}>
            <button className="profile-text-button" onClick={()=>setPanel(null)} style={{padding:'10px 0',display:'flex',alignItems:'center',gap:6}}><span aria-hidden="true" style={{transform:'rotate(180deg)',display:'inline-flex'}}><ChevronIcon/></span>Профиль</button>
            <h1 className="h1" style={{margin:'20px 0'}}>Настройки</h1>
            <div className="ios-settings-group">
              <button className="ios-settings-row" onClick={()=>setPanel('theme')}><SettingsIcon kind="theme"/><span style={{flex:1}}>Тема</span><span className="sub">{theme==='dark'?'Тёмная':theme==='light'?'Светлая':'Системная'}</span></button>
              <button className="ios-settings-row" onClick={()=>setPanel('trash')}><SettingsIcon kind="trash"/><span>Корзина</span></button>
            </div>
          </div>
        </section>
        {panel!=='settings' && <SettingsSheet title={panel==='theme'?'Тема':'Корзина'} close={()=>setPanel('settings')}>{panel==='theme'?<div className="ios-settings-group">{[['system','Системная'],['light','Светлая'],['dark','Тёмная']].map(([v,label])=><button key={v} className="ios-settings-row" onClick={()=>changeTheme(v)}><span style={{flex:1}}>{label}</span>{theme===v&&<span>✓</span>}</button>)}</div>:<TrashCards/>}</SettingsSheet>}
      </>,document.body)}
    </main>
  );
}

function SettingsIcon({kind}:{kind:'theme'|'trash'}){
 return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{kind==='theme'?<><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor"/></>:<><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/></>}</svg>;
}
function SettingsSheet({title,close,children}:{title:string;close:()=>void;children:import('react').ReactNode}){
 const start=useRef(0);
 return <div role="dialog" aria-modal="true" aria-label={title} style={{position:'fixed',inset:0,zIndex:110,background:'rgba(0,0,0,.38)',display:'flex',justifyContent:'center',alignItems:'flex-end'}} onClick={close}><section className="ios-settings-sheet" onClick={e=>e.stopPropagation()} style={{background:'var(--bg)',color:'var(--text)',width:'100%',maxWidth:520,height:'78dvh',borderRadius:'26px 26px 0 0',padding:'0 20px max(20px, env(safe-area-inset-bottom))',overflowY:'auto',boxSizing:'border-box',animation:'sheet-in .3s ease-out'}}><div onTouchStart={e=>{start.current=e.touches[0].clientY;}} onTouchEnd={e=>{if(e.changedTouches[0].clientY-start.current>65)close();}} style={{padding:'10px 0 18px',touchAction:'none'}}><div aria-hidden="true" style={{width:36,height:5,borderRadius:5,background:'currentColor',opacity:.25,margin:'0 auto 20px'}}/><div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}><h1 className="h1">{title}</h1><button className="profile-text-button" onClick={close}>Готово</button></div></div>{children}</section></div>;
}
function TrashCards(){
 const {data,error,reload}=useLoad(()=>api.trashCards(),[]);
 const [busy,B]=useState(''),[failure,F]=useState('');
 return <>{error&&<ErrorBox error={error}/>} {!data&&!error&&<Loading/>}{failure&&<span className="error-text">{failure}</span>}{data?.length===0&&<div className="empty">Корзина пуста</div>}{data&&<div className="list">{data.map(c=><div className="row" key={c.id}><span className="row-title">{c.title}</span><button className="chip" disabled={!!busy} onClick={async()=>{B(c.id);F('');try{await api.restoreCard(c.id);reload();}catch(e){F(e instanceof Error?e.message:String(e));}finally{B('');}}}>Восстановить</button></div>)}</div>}</>;
}
