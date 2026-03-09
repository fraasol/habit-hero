// src/components/LoginPage/LoginPage.tsx
import { useAuth } from '../../contexts/AuthContext';
import styles from './LoginPage.module.css';

export function LoginPage() {
  const { login } = useAuth();

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <h1 className={styles.title}>Habit Hero</h1>
        <p className={styles.subtitle}>Traccia le tue abitudini ogni giorno</p>
        <button className={styles.googleBtn} onClick={login}>
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" />
          Accedi con Google
        </button>
      </div>
    </div>
  );
}