// src/components/StatsView/StatsView.tsx
import { useState, useEffect } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import type { Habit, HabitLog } from '../../types';
import styles from './StatsView.module.css';

function calcStreak(habitId: string, logs: HabitLog[]): number {
  const today = new Date();
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    if (logs.some(l => l.habitId === habitId && l.date === dateStr)) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

function calcBestStreak(habitId: string, logs: HabitLog[]): number {
  const habitLogs = logs
    .filter(l => l.habitId === habitId)
    .map(l => l.date)
    .sort();
  if (habitLogs.length === 0) return 0;
  let best = 1, current = 1;
  for (let i = 1; i < habitLogs.length; i++) {
    const prev = new Date(habitLogs[i - 1]);
    const curr = new Date(habitLogs[i]);
    const diff = (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24);
    if (diff === 1) { current++; best = Math.max(best, current); }
    else { current = 1; }
  }
  return best;
}

function calcCompletionRate(habitId: string, logs: HabitLog[], createdAt: string): number {
  const today = new Date();
  const created = new Date(createdAt);
  const daysExisted = Math.min(
    30,
    Math.floor((today.getTime() - created.getTime()) / (1000 * 60 * 60 * 24)) + 1
  );
  if (daysExisted <= 0) return 0;
  const last30 = Array.from({ length: daysExisted }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    return d.toISOString().split('T')[0];
  });
  const done = last30.filter(date =>
    logs.some(l => l.habitId === habitId && l.date === date)
  ).length;
  return Math.round((done / daysExisted) * 100);
}

function MiniHeatmap({ habitId, logs, color }: { habitId: string, logs: HabitLog[], color: string }) {
  const days = Array.from({ length: 28 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (27 - i));
    const dateStr = d.toISOString().split('T')[0];
    return { dateStr, done: logs.some(l => l.habitId === habitId && l.date === dateStr) };
  });
  return (
    <div className={styles.heatmap}>
      {days.map(({ dateStr, done }) => (
        <div
          key={dateStr}
          className={styles.heatmapCell}
          style={{ background: done ? color : 'var(--surface2)' }}
          title={dateStr}
        />
      ))}
    </div>
  );
}

export function StatsView() {
  const { user } = useAuth();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'habits'), where('userId', '==', user.uid));
    return onSnapshot(q, (snap) => {
      setHabits(snap.docs.map(d => ({ id: d.id, ...d.data() })) as Habit[]);
    });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'logs'), where('userId', '==', user.uid));
    return onSnapshot(q, (snap) => {
      setLogs(snap.docs.map(d => ({ id: d.id, ...d.data() })) as HabitLog[]);
    });
  }, [user]);

  // Logs solo di oggi per il conteggio giornaliero
  const today = new Date().toISOString().split('T')[0];
  const todayLogs = logs.filter(l => l.date === today);
  const completedToday = habits.filter(h =>
    todayLogs.some(l => l.habitId === h.id)
  ).length;

// Giorni in cui TUTTE le abitudini sono state completate
const totalCompleted = Array.from(new Set(logs.map(l => l.date))).filter(date => {
  return habits.every(h => logs.some(l => l.habitId === h.id && l.date === date));
}).length;  const uniqueDays = new Set(logs.map(l => l.date)).size;
  const bestStreakOverall = habits.length > 0
    ? Math.max(...habits.map(h => calcBestStreak(h.id, logs)))
    : 0;
  const avgCompletion = habits.length > 0
    ? Math.round(habits.reduce((sum, h) => sum + calcCompletionRate(h.id, logs, h.createdAt), 0) / habits.length)
    : 0;

  return (
    <div className={styles.container}>

      <div className={styles.profileCard}>
        <img src={user?.photoURL || ''} alt="avatar" className={styles.profileAvatar} />
        <div className={styles.profileInfo}>
          <h2 className={styles.profileName}>{user?.displayName}</h2>
          <p className={styles.profileSub}>
            {habits.length} abitudine{habits.length !== 1 ? 'i' : ''} tracciate
          </p>
        </div>
        <div className={styles.todayBadge}>
          <span className={styles.todayValue}>{completedToday}/{habits.length}</span>
          <span className={styles.todayLabel}>oggi</span>
        </div>
      </div>

      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>{totalCompleted}</span>
          <span className={styles.summaryLabel}>Giorni Completati</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>{uniqueDays}</span>
          <span className={styles.summaryLabel}>Giorni attivi</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>{bestStreakOverall}</span>
          <span className={styles.summaryLabel}>Streak record</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>{avgCompletion}%</span>
          <span className={styles.summaryLabel}>Media 30gg</span>
        </div>
      </div>

      <h3 className={styles.sectionTitle}>Per abitudine</h3>

      {habits.length === 0 ? (
        <div className={styles.empty}>
          Nessuna abitudine ancora. Aggiungine dalla sezione "Abitudini"!
        </div>
      ) : (
        <div className={styles.habitCards}>
          {habits.map(habit => {
            const streak = calcStreak(habit.id, logs);
            const best = calcBestStreak(habit.id, logs);
            const rate = calcCompletionRate(habit.id, logs, habit.createdAt);
            const total = logs.filter(l => l.habitId === habit.id).length;
            return (
              <div key={habit.id} className={styles.habitCard}>
                <div className={styles.habitCardHeader}>
                  <div className={styles.habitCardDot} style={{ background: habit.color }} />
                  <div>
                    <p className={styles.habitCardName}>{habit.name}</p>
                    <p className={styles.habitCardCategory}>{habit.category}</p>
                  </div>
                  <div
                    className={styles.streakBadge}
                    style={{ background: habit.color + '22', color: habit.color }}
                  >
                    🔥 {streak}
                  </div>
                </div>

                <MiniHeatmap habitId={habit.id} logs={logs} color={habit.color} />

                <div className={styles.habitStats}>
                  <div className={styles.habitStat}>
                    <span className={styles.habitStatValue}>{total}</span>
                    <span className={styles.habitStatLabel}>Totale</span>
                  </div>
                  <div className={styles.habitStat}>
                    <span className={styles.habitStatValue}>{streak}</span>
                    <span className={styles.habitStatLabel}>Streak</span>
                  </div>
                  <div className={styles.habitStat}>
                    <span className={styles.habitStatValue}>{best}</span>
                    <span className={styles.habitStatLabel}>Record</span>
                  </div>
                  <div className={styles.habitStat}>
                    <span className={styles.habitStatValue}>{rate}%</span>
                    <span className={styles.habitStatLabel}>30 giorni</span>
                  </div>
                </div>

                <div className={styles.rateBar}>
                  <div
                    className={styles.rateFill}
                    style={{ width: `${rate}%`, background: habit.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}