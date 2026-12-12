import { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { expiredLink, recoveryFromLink, supabase } from './lib/supabase';
import Layout, { ScrollToTop } from './components/Layout';
import Login from './pages/Login';
import ResetPassword from './pages/ResetPassword';
import Maps from './pages/Maps';
import Inbox from './pages/Inbox';
import Review from './pages/Review';
import Base from './pages/Base';
import Sphere from './pages/Sphere';
import CardPage from './pages/CardPage';
import Calendar from './pages/Calendar';
import IPhoneSetup from './pages/IPhoneSetup';
import Profile from './pages/Profile';
import Settings, { Account } from './pages/Settings';


export default function App() {
  // undefined — ещё проверяем, вошёл ли пользователь
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [recovering, setRecovering] = useState(recoveryFromLink);
  const [recoveryNotice, setRecoveryNotice] = useState(
    expiredLink ? 'Срок действия ссылки истёк. Запроси новое письмо.' : '',
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      if (event === 'SIGNED_OUT') setRecovering(false);
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <div className="center">Жизнь</div>;
  if (!session) return <Login notice={recoveryNotice || (recovering ? 'Ссылка недействительна. Запроси новое письмо.' : '')} />;
  if (recovering) return <ResetPassword onSaved={() => {
    setRecovering(false);
    setRecoveryNotice('Пароль изменён. Войди с новым паролем.');
  }} />;

  // HashRouter (адреса вида /#/inbox) работает на любом статическом хостинге без настроек
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Maps />} />
          <Route path="inbox" element={<Inbox />} />
          <Route path="base" element={<Base />} />
          <Route path="area/:id" element={<Sphere />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="profile" element={<Profile key={session.user.id} user={session.user} />} />
        </Route>
        <Route path="profile/settings" element={<><ScrollToTop /><Settings /></>} />
        <Route path="profile/settings/account" element={<><ScrollToTop /><Account user={session.user} /></>} />
        <Route path="calendar/iphone" element={<><ScrollToTop /><IPhoneSetup /></>} />
        <Route path="review/:id" element={<><ScrollToTop /><Review /></>} />
        <Route path="card/:id" element={<><ScrollToTop /><CardPage /></>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
