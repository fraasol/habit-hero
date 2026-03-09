// screens/StatsScreen.tsx
import { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import type { Habit, HabitLog } from '../types';
import { Platform } from 'react-native'; // aggiungi in cima agli import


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
    <View style={styles.heatmap}>
      {days.map(({ dateStr, done }) => (
        <View
          key={dateStr}
          style={[styles.heatmapCell, { backgroundColor: done ? color : '#f0ebe0' }]}
        />
      ))}
    </View>
  );
}

export function StatsScreen() {
  // Aggiunto `logout` dall'hook useAuth
  const { user, logout } = useAuth();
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

  // Gestione del logout con finestra di conferma
  const handleLogout = () => {
    if (Platform.OS === 'web') {
      // Sul web usa il confirm nativo del browser
      if (window.confirm('Vuoi davvero disconnetterti?')) {
        logout().catch(error => {
          console.error("Errore nel logout:", error);
          window.alert("Non è stato possibile effettuare il logout.");
        });
      }
    } else {
      Alert.alert('Uscita', 'Vuoi davvero disconnetterti?', [
        { text: 'Annulla', style: 'cancel' },
        { 
          text: 'Esci', 
          style: 'destructive', 
          onPress: async () => {
            try {
              await logout();
            } catch (error) {
              Alert.alert("Errore", "Non è stato possibile effettuare il logout.");
            }
          } 
        }
      ]);
    }
  };
  const today = new Date().toISOString().split('T')[0];
  const todayLogs = logs.filter(l => l.date === today);
  const completedToday = habits.filter(h => todayLogs.some(l => l.habitId === h.id)).length;

  const totalCompleted = Array.from(new Set(logs.map(l => l.date))).filter(date =>
    habits.every(h => logs.some(l => l.habitId === h.id && l.date === date))
  ).length;

  const uniqueDays = new Set(logs.map(l => l.date)).size;

  const bestStreak = habits.length > 0
    ? Math.max(...habits.map(h => calcBestStreak(h.id, logs)))
    : 0;

  const avgCompletion = habits.length > 0
    ? Math.round(habits.reduce((sum, h) => sum + calcCompletionRate(h.id, logs, h.createdAt), 0) / habits.length)
    : 0;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>

        {/* Profilo */}
        <View style={styles.profileCard}>
          <View style={styles.profileAvatar}>
            <Text style={styles.profileAvatarText}>
              {/* Fallback per l'iniziale: Nome -> Email -> '?' */}
              {user?.displayName?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || '?'}
            </Text>
          </View>
          <View style={styles.profileInfo}>
            {/* Fallback per il nome: Nome -> Parte prima della @ dell'email */}
            <Text style={styles.profileName}>
              {user?.displayName || user?.email?.split('@')[0]}
            </Text>
            <Text style={styles.profileSub}>
              {habits.length !== 1 ? `${habits.length} abitudini tracciate` : `${habits.length} abitudine tracciata`}
            </Text>
            
            {/* Tasto di Logout */}
            <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
              <Text style={styles.logoutBtnText}>🚪 Esci dall'account</Text>
            </TouchableOpacity>
            
          </View>
          <View style={styles.todayBadge}>
            <Text style={styles.todayValue}>{completedToday}/{habits.length}</Text>
            <Text style={styles.todayLabel}>oggi</Text>
          </View>
        </View>

        {/* Riepilogo globale */}
        <View style={styles.summaryGrid}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{totalCompleted}</Text>
            <Text style={styles.summaryLabel}>Giorni completati</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{uniqueDays}</Text>
            <Text style={styles.summaryLabel}>Giorni attivi</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{bestStreak}</Text>
            <Text style={styles.summaryLabel}>Streak record</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{avgCompletion}%</Text>
            <Text style={styles.summaryLabel}>Media 30gg</Text>
          </View>
        </View>

        {/* Per abitudine */}
        <Text style={styles.sectionTitle}>Per abitudine</Text>

        {habits.length === 0 ? (
          <View style={styles.section}>
            <Text style={styles.empty}>Nessuna abitudine ancora!</Text>
          </View>
        ) : (
          habits.map(habit => {
            const streak = calcStreak(habit.id, logs);
            const best = calcBestStreak(habit.id, logs);
            const rate = calcCompletionRate(habit.id, logs, habit.createdAt);
            const total = logs.filter(l => l.habitId === habit.id).length;

            return (
              <View key={habit.id} style={styles.habitCard}>
                <View style={styles.habitCardHeader}>
                  <View style={[styles.habitCardDot, { backgroundColor: habit.color }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.habitCardName}>{habit.name}</Text>
                    <Text style={styles.habitCardCategory}>{habit.category}</Text>
                  </View>
                  <View style={[styles.streakBadge, { backgroundColor: habit.color + '22' }]}>
                    <Text style={[styles.streakBadgeText, { color: habit.color }]}>
                      🔥 {streak}
                    </Text>
                  </View>
                </View>

                <MiniHeatmap habitId={habit.id} logs={logs} color={habit.color} />

                <View style={styles.habitStats}>
                  {[
                    { value: total, label: 'Totale' },
                    { value: streak, label: 'Streak' },
                    { value: best, label: 'Record' },
                    { value: `${rate}%`, label: '30 giorni' },
                  ].map(({ value, label }) => (
                    <View key={label} style={styles.habitStat}>
                      <Text style={styles.habitStatValue}>{value}</Text>
                      <Text style={styles.habitStatLabel}>{label}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.rateBar}>
                  <View style={[styles.rateFill, { width: `${rate}%`, backgroundColor: habit.color }]} />
                </View>
              </View>
            );
          })
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f0e8' },
  container: { flex: 1 },
  content: { padding: 20, gap: 16 },

  profileCard: {
    backgroundColor: '#fdfaf4',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e2d9c8',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  profileAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#3d6b4f',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarText: {
    color: 'white',
    fontSize: 22,
    fontWeight: '700',
  },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 18, fontWeight: '700', color: '#2c2416' },
  profileSub: { fontSize: 13, color: '#8a7d6b', marginTop: 2 },
  
  // Stili per il bottoncino di logout
  logoutBtn: { 
    marginTop: 8,
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: '#ffebeb',
    borderRadius: 6,
  },
  logoutBtnText: { 
    color: '#d32f2f', 
    fontSize: 12, 
    fontWeight: '600' 
  },

  todayBadge: { alignItems: 'center' },
  todayValue: { fontSize: 20, fontWeight: '700', color: '#3d6b4f' },
  todayLabel: { fontSize: 11, color: '#8a7d6b', textTransform: 'uppercase' },

  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  summaryCard: {
    backgroundColor: '#fdfaf4',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2d9c8',
    padding: 14,
    alignItems: 'center',
    width: '47.5%',
  },
  summaryValue: { fontSize: 28, fontWeight: '700', color: '#3d6b4f' },
  summaryLabel: { fontSize: 11, color: '#8a7d6b', textAlign: 'center', marginTop: 2 },

  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#2c2416' },

  section: {
    backgroundColor: '#fdfaf4',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e2d9c8',
  },
  empty: { textAlign: 'center', color: '#8a7d6b', paddingVertical: 24 },

  habitCard: {
    backgroundColor: '#fdfaf4',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e2d9c8',
    gap: 14,
  },
  habitCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  habitCardDot: { width: 12, height: 12, borderRadius: 6 },
  habitCardName: { fontWeight: '600', color: '#2c2416', fontSize: 15 },
  habitCardCategory: { fontSize: 12, color: '#8a7d6b', marginTop: 1 },
  streakBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  streakBadgeText: { fontSize: 13, fontWeight: '700' },

  heatmap: { 
    flexDirection: 'row', 
    flexWrap: 'nowrap',
    gap: 3 
  },
  heatmapCell: { 
    flex: 1,
    aspectRatio: 1,
    borderRadius: 2 
  },

  habitStats: { flexDirection: 'row', justifyContent: 'space-between' },
  habitStat: { alignItems: 'center' },
  habitStatValue: { fontSize: 20, fontWeight: '700', color: '#2c2416' },
  habitStatLabel: { fontSize: 11, color: '#8a7d6b', textTransform: 'uppercase', marginTop: 2 },

  rateBar: { height: 4, backgroundColor: '#f0ebe0', borderRadius: 2, overflow: 'hidden' },
  rateFill: { height: '100%', borderRadius: 2 },
});