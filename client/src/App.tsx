import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import { Layout } from './components/Layout';
import { Loading } from './components/Status';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { CommonsPage, MyBoardPage, PersonBoardPage, SchoolBoardPage } from './pages/BoardPages';
import { ComposePage, ConversationPage, MailboxPage } from './pages/MailPages';
import { SchoolAdminPage } from './pages/SchoolAdminPage';
import { CentralAdminPage } from './pages/CentralAdminPage';

function RequireSignedIn() {
  const { profile, isChecking } = useAuth();
  if (isChecking) return <Loading label="Checking your session" />;
  return profile ? <Outlet /> : <Navigate to="/login" replace />;
}

function RedirectIfSignedIn() {
  const { profile, isChecking } = useAuth();
  if (isChecking) return <Loading label="Checking your session" />;
  return profile ? <Navigate to="/commons" replace /> : <Outlet />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<RedirectIfSignedIn />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
          <Route element={<RequireSignedIn />}>
            <Route element={<Layout />}>
              <Route path="/commons" element={<CommonsPage />} />
              <Route path="/school" element={<SchoolBoardPage />} />
              <Route path="/me" element={<MyBoardPage />} />
              <Route path="/people/:username" element={<PersonBoardPage />} />
              <Route path="/mail" element={<MailboxPage />} />
              <Route path="/mail/new" element={<ComposePage />} />
              <Route path="/mail/:conversationId" element={<ConversationPage />} />
              <Route path="/school-admin" element={<SchoolAdminPage />} />
              <Route path="/central" element={<CentralAdminPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/commons" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
