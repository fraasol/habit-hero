// screens/DailyScreen.tsx
import { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  collection, deleteDoc, doc,
  onSnapshot, query, where, setDoc
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import type { Habit, HabitLog } from '../types';

type Period = '7g' | '4s' | '3m' | '12m';

const PERIODS: { key: Period, label: string }[] = [
  { key: '7g', label: '7 giorni' },
  { key: '4s', label: '4 sett.' },
  { key: '3m', label: '3 mesi' },
  { key: '12m', label: '12 mesi' },
];

function getDates(period: Period): string[] {
  const today = new Date();
  const count = period === '7g' ? 7 : period === '4s' ? 28 : period === '3m' ? 90 : 365;
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (count - 1 - i));
    return d.toISOString().split('T')[0];
  });
}

function getCompletionColor(rate: number, baseColor: string): string {
  if (rate === 0) return '#f0ebe0';
  if (rate < 0.5) return baseColor + '66';
  if (rate < 1) return baseColor + 'aa';
  return baseColor;
}

export function DailyScreen() {
  const { user } = useAuth();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [optimisticDone, setOptimisticDone] = useState<Set<string>>(new Set());
  const [toggling, setToggling] = useState<Set<string>>(new Set());
  const [period, setPeriod] = useState<Period>('7g');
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
    const dates = getDates('12m');
    const q = query(
      collection(db, 'logs'),
      where('userId', '==', user.uid),
      where('date', '>=', dates[0]),
      where('date', '<=', today)
    );
    return onSnapshot(q, (snap) => {
      const newLogs = snap.docs.map(d => ({ id: d.id, ...d.data() })) as HabitLog[];
      setLogs(newLogs);
      setOptimisticDone(new Set(newLogs.filter(l => l.date === today).map(l => l.habitId)));
    });
  }, [user]);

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
        await setDoc(logRef, { habitId, userId: user.uid, date: today, completed: true });
      }
    } catch {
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

  const completedToday = habits.filter(h => optimisticDone.has(h.id)).length;
  const percentage = habits.length > 0 ? Math.round((completedToday / habits.length) * 100) : 0;

  // Heatmap 7 giorni — mostra ogni giorno quante % di abitudini completate
  const last7 = getDates('7g');
  const weekDays = ['D', 'L', 'M', 'M', 'G', 'V', 'S'];

  // Griglia andamento per periodo selezionato
  const periodDates = getDates(period);

  const getCellColor = (date: string) => {
    if (habits.length === 0) return '#f0ebe0';
    const dayLogs = logs.filter(l => l.date === date);
    const rate = dayLogs.length / habits.length;
    if (rate === 0) return '#f0ebe0';
    if (rate < 0.5) return '#3d6b4f33';
    if (rate < 1) return '#3d6b4f88';
    return '#3d6b4f';
  };

  const dateLabel = new Date().toLocaleDateString('it-IT', {
    weekday: 'long', day: 'numeric', month: 'long'
  });

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.heading}>{dateLabel}</Text>
            <Text style={styles.subheading}>
              {completedToday} di {habits.length} abitudini completate
            </Text>
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{percentage}%</Text>
          </View>
        </View>

        {/* Progress bar */}
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${percentage}%` }]} />
        </View>

        {/* Lista abitudini */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Oggi</Text>
          {habits.length === 0 ? (
            <Text style={styles.empty}>Nessuna abitudine. Aggiungine dalla sezione "Abitudini"!</Text>
          ) : (
            habits.map(habit => {
              const done = optimisticDone.has(habit.id);
              return (
                <TouchableOpacity
                  key={habit.id}
                  style={[styles.habitItem, done && styles.habitDone]}
                  onPress={() => handleToggle(habit.id)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.checkbox, done && { backgroundColor: habit.color, borderColor: habit.color }]}>
                    {done && <Text style={styles.checkmark}>✓</Text>}
                  </View>
                  <View style={styles.habitInfo}>
                    <Text style={[styles.habitName, done && styles.habitNameDone]}>{habit.name}</Text>
                    <Text style={styles.habitCategory}>{habit.category}</Text>
                  </View>
                  <View style={[styles.colorBar, { backgroundColor: habit.color }]} />
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {/* Mini heatmap 7 giorni */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Questa settimana</Text>
          <View style={styles.weekRow}>
            {last7.map((date) => {
              const dayLogs = logs.filter(l => l.date === date);
              const rate = habits.length > 0 ? dayLogs.length / habits.length : 0;
              const isToday = date === today;
              const dayName = weekDays[new Date(date + 'T12:00:00').getDay()];
              const dayNum = new Date(date + 'T12:00:00').getDate();
              return (
                <View key={date} style={styles.weekDay}>
                  <Text style={[styles.weekDayName, isToday && styles.weekDayToday]}>{dayName}</Text>
                  <View style={[
                    styles.weekDayCircle,
                    { backgroundColor: rate === 0 ? '#f0ebe0' : rate < 0.5 ? '#3d6b4f44' : rate < 1 ? '#3d6b4f88' : '#3d6b4f' },
                    isToday && styles.weekDayCircleToday
                  ]}>
                    <Text style={[styles.weekDayNum, rate > 0.5 && { color: 'white' }]}>{dayNum}</Text>
                  </View>
                  <Text style={styles.weekDayPct}>
                    {habits.length > 0 ? Math.round(rate * 100) : 0}%
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Griglia andamento */}
        <View style={styles.section}>
          <View style={styles.chartHeader}>
            <Text style={styles.sectionTitle}>Andamento</Text>
            <View style={styles.periodToggle}>
              {PERIODS.map(p => (
                <TouchableOpacity
                  key={p.key}
                  style={[styles.periodBtn, period === p.key && styles.periodBtnActive]}
                  onPress={() => setPeriod(p.key)}
                >
                  <Text style={[styles.periodBtnText, period === p.key && styles.periodBtnTextActive]}>
                    {p.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={[
            styles.grid,
            period === '7g' && { gap: 5 },
            period === '4s' && { gap: 4 },
            period === '3m' && { gap: 3 },
            period === '12m' && { gap: 2 },
          ]}>
            {periodDates.map(date => (
              <View
                key={date}
                style={[
                  styles.gridCell,
                  period === '7g' && { width: 36, height: 36, borderRadius: 8 },
                  period === '4s' && { width: 28, height: 28, borderRadius: 6 },
                  period === '3m' && { width: 14, height: 14, borderRadius: 3 },
                  period === '12m' && { width: 8, height: 8, borderRadius: 2 },
                  { backgroundColor: getCellColor(date) },
                  date === today && styles.gridCellToday,
                ]}
              />
            ))}
          </View>

          {/* Legenda */}
          <View style={styles.legend}>
            <Text style={styles.legendText}>Meno</Text>
            {['#f0ebe0', '#3d6b4f33', '#3d6b4f88', '#3d6b4f'].map(c => (
              <View key={c} style={[styles.legendDot, { backgroundColor: c }]} />
            ))}
            <Text style={styles.legendText}>Di più</Text>
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f0e8' },
  container: { flex: 1 },
  content: { padding: 20, gap: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  headerLeft: { flex: 1, marginRight: 12 },
  heading: { fontSize: 22, fontWeight: '700', color: '#2c2416', textTransform: 'capitalize' },
  subheading: { fontSize: 14, color: '#8a7d6b', marginTop: 4 },
  badge: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#3d6b4f', alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: 'white', fontWeight: '700', fontSize: 13 },
  progressBar: { height: 5, backgroundColor: '#e2d9c8', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#3d6b4f', borderRadius: 3 },
  section: { backgroundColor: '#fdfaf4', borderRadius: 14, padding: 18, borderWidth: 1, borderColor: '#e2d9c8' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#2c2416', marginBottom: 14 },
  empty: { textAlign: 'center', color: '#8a7d6b', paddingVertical: 24, fontSize: 14 },

  habitItem: { flexDirection: 'row', alignItems: 'center', padding: 13, borderRadius: 10, borderWidth: 1.5, borderColor: '#e2d9c8', marginBottom: 8, backgroundColor: '#f5f0e8', overflow: 'hidden' },
  habitDone: { backgroundColor: '#f0ebe0', borderColor: '#e2d9c8' },
  checkbox: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#e2d9c8', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  checkmark: { color: 'white', fontSize: 12, fontWeight: '700' },
  habitInfo: { flex: 1 },
  habitName: { fontWeight: '600', color: '#2c2416', fontSize: 15 },
  habitNameDone: { textDecorationLine: 'line-through', color: '#8a7d6b' },
  habitCategory: { fontSize: 12, color: '#8a7d6b', marginTop: 2 },
  colorBar: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 4 },

  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  weekDay: { alignItems: 'center', gap: 4 },
  weekDayName: { fontSize: 11, color: '#8a7d6b', fontWeight: '600', textTransform: 'uppercase' },
  weekDayToday: { color: '#3d6b4f', fontWeight: '700' },
  weekDayCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  weekDayCircleToday: { borderWidth: 2, borderColor: '#3d6b4f' },
  weekDayNum: { fontSize: 14, fontWeight: '600', color: '#2c2416' },
  weekDayPct: { fontSize: 10, color: '#8a7d6b' },

  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  periodToggle: { flexDirection: 'row', backgroundColor: '#f0ebe0', borderRadius: 8, padding: 3, gap: 2 },
  periodBtn: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6 },
  periodBtnActive: { backgroundColor: '#fdfaf4' },
  periodBtnText: { fontSize: 11, color: '#8a7d6b', fontWeight: '500' },
  periodBtnTextActive: { color: '#3d6b4f', fontWeight: '700' },

  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  gridCell: { width: 10, height: 10, borderRadius: 2 },
  gridCellToday: { borderWidth: 1.5, borderColor: '#3d6b4f' },

  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 10 },
  legendDot: { width: 10, height: 10, borderRadius: 2 },
  legendText: { fontSize: 10, color: '#8a7d6b' },
});