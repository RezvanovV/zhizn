import type { User } from '@supabase/supabase-js';
import { Link } from 'react-router-dom';
import { ChevronIcon, ProfileIcon } from '../components/Icons';
import { ErrorBox, Loading } from '../components/Status';
import { api } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { AddArea } from './Base';
import { SettingsIcon } from './Settings';

export default function Profile({ user }: { user: User }) {
  const firstName = typeof user.user_metadata.first_name === 'string' ? user.user_metadata.first_name : '';
  const lastName = typeof user.user_metadata.last_name === 'string' ? user.user_metadata.last_name : '';
  const fullName = [firstName, lastName].filter(Boolean).join(' ');
  const initials = [firstName, lastName].map(name => Array.from(name)[0]).join('').toLocaleUpperCase('ru');
  const { data: areas, error, reload } = useLoad(() => api.areas(), [user.id]);

  return (
    <main className="screen profile">
      <header className="profile-identity">
        <span className="profile-avatar" aria-hidden="true">{initials || <ProfileIcon size={20} />}</span>
        <h1 className="h1">{fullName || 'Профиль'}</h1>
      </header>

      <section className="profile-section" aria-labelledby="profile-areas">
        <h2 className="section-title" id="profile-areas">Сферы</h2>
        {error && <><ErrorBox error={error} /><button className="btn ghost" onClick={reload}>Повторить</button></>}
        {!areas && !error && <Loading />}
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
        <Link className="settings-row" to="/profile/settings">
          <span className="settings-icon"><SettingsIcon kind="settings" /></span>
          <span className="settings-row-title">Настройки</span>
          <ChevronIcon size={16} />
        </Link>
      </div>
    </main>
  );
}
