// src/App.tsx
import { Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LoginPage } from './components/LoginPage/LoginPage';
import { DailyView } from './components/DailyView/DailyView';
import { ManageView } from './components/ManageView/ManageView';
import { StatsView } from './components/StatsView/StatsView';
import styles from './App.module.css';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" />;
  return <>{children}</>;
}

function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className={styles.app}>
      <nav className={styles.nav}>
        <span className={styles.logo}>Habit Hero</span>
        <div className={styles.links}>
          <NavLink to="/" end className={({ isActive }) => isActive ? styles.activeLink : styles.link}>
            Oggi
          </NavLink>
          <NavLink to="/manage" className={({ isActive }) => isActive ? styles.activeLink : styles.link}>
            Abitudini
          </NavLink>
          <NavLink to="/stats" className={({ isActive }) => isActive ? styles.activeLink : styles.link}>
            Statistiche
          </NavLink>
        </div>
        <div className={styles.userArea}>
          <img src={user?.photoURL || ''} alt="avatar" className={styles.avatar} />
          <button onClick={logout} className={styles.logoutBtn}>Esci</button>
        </div>
      </nav>
      <main className={styles.main}>
        <Routes>
          <Route path="/" element={<DailyView />} />
          <Route path="/manage" element={<ManageView />} />
          <Route path="/stats" element={<StatsView />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();
  if (loading) return null;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" /> : <LoginPage />} />
      <Route path="/*" element={
        <ProtectedRoute>
          <AppLayout />
        </ProtectedRoute>
      } />
    </Routes>
  );
}