// src/components/DailyView/DailyView.tsx
import { useState, useEffect } from 'react';
import {
  collection, deleteDoc,
  doc, onSnapshot, query, where, setDoc
} from 'firebase/firestore';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, Cell
} from 'recharts';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import type { Habit, HabitLog } from '../../types';
import styles from './DailyView.module.css';

type Period = '7g' | '4s' | '3m' | '12m';

function getDateRange(period: Period) {
  const today = new Date();

  if (period === '7g') {
    const dates = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (6 - i));
      return d.toISOString().split('T')[0];
    });
    return {
      dates,
      format: (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' }),
      groupBy: (d: string) => d
    };
  }

  if (period === '4s') {
    const dates = Array.from({ length: 28 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (27 - i));
      return d.toISOString().split('T')[0];
    });
    return {
      dates,
      format: (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }),
      groupBy: (d: string) => {
        const date = new Date(d + 'T12:00:00');
        const startOfWeek = new Date(date);
        startOfWeek.setDate(date.getDate() - date.getDay());
        return startOfWeek.toISOString().split('T')[0];
      }
    };
  }

  if (period === '3m') {
    const dates = Array.from({ length: 90 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (89 - i));
      return d.toISOString().split('T')[0];
    });
    return {
      dates,
      format: (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { month: 'short', day: 'numeric' }),
      groupBy: (d: string) => d.slice(0, 7)
    };
  }

  const dates = Array.from({ length: 365 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (364 - i));
    return d.toISOString().split('T')[0];
  });
  return {
    dates,
    format: (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { month: 'short' }),
    groupBy: (d: string) => d.slice(0, 7)
  };
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((sum: number, p: any) => sum + (p.value || 0), 0);
  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>{label}</p>
      {payload.map((p: any) => p.value > 0 && (
        <p key={p.name} style={{ color: p.fill, fontSize: '0.82rem' }}>
          {p.name}: {p.value}
        </p>
      ))}
      <p className={styles.tooltipTotal}>Totale: {total}</p>
    </div>
  );
}

export function DailyView() {
  const { user } = useAuth();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [period, setPeriod] = useState<Period>('7g');
  const [optimisticDone, setOptimisticDone] = useState<Set<string>>(new Set());
  const [toggling, setToggling] = useState<Set<string>>(new Set());

  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'habits'), where('userId', '==', user.uid));
    return onSnapshot(q, (snap) => {
      setHabits(snap.docs.map(d => ({ id: d.id, ...d.data() })) as Habit[]);
    });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const { dates } = getDateRange(period);
    const q = query(
      collection(db, 'logs'),
      where('userId', '==', user.uid),
      where('date', '>=', dates[0]),
      where('date', '<=', dates[dates.length - 1])
    );
    return onSnapshot(q, (snap) => {
      const newLogs = snap.docs.map(d => ({ id: d.id, ...d.data() })) as HabitLog[];
      setLogs(newLogs);
      const doneTodayIds = new Set(
        newLogs.filter(l => l.date === today).map(l => l.habitId)
      );
      setOptimisticDone(doneTodayIds);
    });
  }, [user, period]);

  const handleToggle = async (habitId: string) => {
    if (!user || toggling.has(habitId)) return;

    const isDone = optimisticDone.has(habitId);

    setOptimisticDone(prev => {
      const next = new Set(prev);
      isDone ? next.delete(habitId) : next.add(habitId);
      return next;
    });

    setToggling(prev => new Set(prev).add(habitId));

    const logId = `${user.uid}_${habitId}_${today}`;
    const logRef = doc(db, 'logs', logId);

    try {
      if (isDone) {
        await deleteDoc(logRef);
      } else {
        await setDoc(logRef, {
          habitId, userId: user.uid, date: today, completed: true
        });
      }
    } catch (e) {
      setOptimisticDone(prev => {
        const next = new Set(prev);
        isDone ? next.add(habitId) : next.delete(habitId);
        return next;
      });
    } finally {
      setToggling(prev => {
        const next = new Set(prev);
        next.delete(habitId);
        return next;
      });
    }
  };

  const isCompleted = (habitId: string) => optimisticDone.has(habitId);

  const completedToday = habits.filter(h => isCompleted(h.id)).length;
  const percentage = habits.length > 0
    ? Math.round((completedToday / habits.length) * 100)
    : 0;

  const buildChartData = () => {
    const { dates, format, groupBy } = getDateRange(period);
    const buckets = new Map<string, string[]>();
    dates.forEach(d => {
      const key = groupBy(d);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key)!.push(d);
    });
    return Array.from(buckets.entries()).map(([key, bucketDates]) => {
      const dayLogs = logs.filter(l => bucketDates.includes(l.date));
      const entry: Record<string, any> = { date: format(key) };
      habits.forEach(habit => {
        const done = dayLogs.filter(l => l.habitId === habit.id).length;
        if (done > 0) entry[habit.category] = (entry[habit.category] || 0) + done;
      });
      return entry;
    });
  };

  const chartData = buildChartData();
  const categories = Array.from(
    habits.reduce((map, h) => {
      if (!map.has(h.category)) map.set(h.category, h.color);
      return map;
    }, new Map<string, string>())
  );

  const PERIODS: { key: Period, label: string }[] = [
    { key: '7g', label: '7 giorni' },
    { key: '4s', label: '4 settimane' },
    { key: '3m', label: '3 mesi' },
    { key: '12m', label: '12 mesi' },
  ];

  return (
    <div className={styles.container}>

      <div className={styles.header}>
        <div>
          <h2 className={styles.heading}>
            {new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}
          </h2>
          <p className={styles.subheading}>
            {completedToday} di {habits.length} abitudini completate
          </p>
        </div>
        <div className={styles.badge}>
          <span className={styles.badgeText}>{percentage}%</span>
        </div>
      </div>

      <div className={styles.progressBar}>
        <div className={styles.progressFill} style={{ width: `${percentage}%` }} />
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Oggi</h3>
        {habits.length === 0 ? (
          <p className={styles.empty}>Nessuna abitudine. Aggiungine dalla sezione "Abitudini"!</p>
        ) : (
          <ul className={styles.habitList}>
            {habits.map(habit => {
              const done = isCompleted(habit.id);
              return (
                <li
                  key={habit.id}
                  className={`${styles.habitItem} ${done ? styles.habitDone : ''}`}
                  onClick={() => handleToggle(habit.id)}
                >
                  <div
                    className={`${styles.checkbox} ${done ? styles.checkboxDone : ''}`}
                    style={done
                      ? { background: habit.color, borderColor: habit.color }
                      : { borderColor: habit.color }
                    }
                  >
                    {done ? '✓' : ''}
                  </div>
                  <div className={styles.habitInfo}>
                    <span className={styles.habitName}>{habit.name}</span>
                    <span className={styles.habitCategory}>{habit.category}</span>
                  </div>
                  <div className={styles.colorBar} style={{ background: habit.color }} />
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {habits.length > 0 && (
        <div className={styles.section}>
          <div className={styles.chartHeader}>
            <h3 className={styles.sectionTitle}>Andamento</h3>
            <div className={styles.periodToggle}>
              {PERIODS.map(p => (
                <button
                  key={p.key}
                  className={`${styles.periodBtn} ${period === p.key ? styles.periodBtnActive : ''}`}
                  onClick={() => setPeriod(p.key)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} barSize={period === '12m' ? 8 : period === '3m' ? 6 : 22}>
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: 'var(--text-muted)', fontFamily: 'DM Sans' }}
                axisLine={false}
                tickLine={false}
                interval={period === '3m' ? 3 : period === '12m' ? 2 : 0}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: 'var(--text-muted)', fontFamily: 'DM Sans' }}
                axisLine={false}
                tickLine={false}
                width={20}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--surface2)' }} />
              {categories.map(([cat, color]) => (
                <Bar key={cat} dataKey={cat} stackId="a" fill={color} radius={[0, 0, 0, 0]}>
                  {chartData.map((_, i) => <Cell key={i} fill={color} />)}
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>

          <div className={styles.legend}>
            {categories.map(([cat, color]) => (
              <div key={cat} className={styles.legendItem}>
                <div className={styles.legendDot} style={{ background: color }} />
                <span>{cat}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}