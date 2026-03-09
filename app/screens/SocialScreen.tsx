// screens/SocialScreen.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, Share, ActivityIndicator, Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  collection, query, where, getDocs, doc,
  updateDoc, arrayUnion, onSnapshot, getDoc
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import type { Habit, HabitLog } from '../types';

// ─── Types ───────────────────────────────────────────────────────────────────

interface FriendSummary {
  uid: string;
  displayName: string;
  email: string;
  todayScore: number;   // 0–100
  topStreak: number;    // longest current streak
  totalPublicHabits: number;
}

interface HabitWithStats extends Habit {
  currentStreak: number;
  last7: boolean[]; // true = completed that day
}

interface FriendDetail {
  uid: string;
  displayName: string;
  email: string;
  habits: HabitWithStats[];
  weekScore: number; // 0–100
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getLast7Dates(): string[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().split('T')[0];
  });
}

function computeStreak(logs: HabitLog[], habitId: string): number {
  let streak = 0;
  const d = new Date();
  while (true) {
    const dateStr = d.toISOString().split('T')[0];
    if (logs.some(l => l.habitId === habitId && l.date === dateStr)) {
      streak++;
      d.setDate(d.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function computeLast7(logs: HabitLog[], habitId: string): boolean[] {
  return getLast7Dates().map(date =>
    logs.some(l => l.habitId === habitId && l.date === date)
  );
}

function getInviteLink(code: string): string {
  if (Platform.OS === 'web') {
    return `${window.location.origin}/add-friend?code=${code}`;
  }
  return `https://habit-hero-3b574.web.app/add-friend?code=${code}`;
}


// ─── Sub-components ──────────────────────────────────────────────────────────

/** 7-dot heatmap for a single habit */
function MiniHeatmap({ last7, color }: { last7: boolean[]; color: string }) {
  const days = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
  return (
    <View style={heatStyles.row}>
      {last7.map((done, i) => (
        <View key={i} style={heatStyles.cell}>
          <View style={[
            heatStyles.dot,
            { backgroundColor: done ? color : '#e2d9c8' }
          ]} />
          <Text style={heatStyles.dayLabel}>{days[i]}</Text>
        </View>
      ))}
    </View>
  );
}

/** Circular progress ring (pure RN, no SVG dep) */
function ScoreRing({ score, size = 52 }: { score: number; size?: number }) {
  const color = score >= 70 ? '#3d6b4f' : score >= 40 ? '#e8a838' : '#c0392b';
  return (
    <View style={[ringStyles.container, { width: size, height: size, borderRadius: size / 2, borderColor: color }]}>
      <Text style={[ringStyles.label, { color, fontSize: size * 0.26 }]}>{score}%</Text>
    </View>
  );
}

/** Streak flame badge */
function StreakBadge({ streak }: { streak: number }) {
  if (streak === 0) return null;
  return (
    <View style={badgeStyles.container}>
      <Text style={badgeStyles.emoji}>🔥</Text>
      <Text style={badgeStyles.text}>{streak}</Text>
    </View>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export function SocialScreen() {
  const { user } = useAuth();
  const [myCode, setMyCode] = useState('');
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [friendsUIDs, setFriendsUIDs] = useState<string[]>([]);
  const [friendSummaries, setFriendSummaries] = useState<FriendSummary[]>([]);
  const [selectedFriend, setSelectedFriend] = useState<FriendDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [addingFriend, setAddingFriend] = useState(false);

  const today = new Date().toISOString().split('T')[0];

  // 1. Listen to current user doc
  useEffect(() => {
    if (!user) return;
    const userRef = doc(db, 'users', user.uid);
    return onSnapshot(userRef, (snap) => {
      if (snap.exists()) {
        setMyCode(snap.data().friendCode || '');
        setFriendsUIDs(snap.data().friends || []);
      }
    });
  }, [user]);

  // 2. Build friend summaries with meaningful stats
  useEffect(() => {
    if (friendsUIDs.length === 0) { setFriendSummaries([]); return; }

    const buildSummaries = async () => {
      const summaries: FriendSummary[] = [];

      for (const uid of friendsUIDs) {
        const userSnap = await getDoc(doc(db, 'users', uid));
        if (!userSnap.exists()) continue;
        const userData = userSnap.data();

        // Public habits
        const hSnap = await getDocs(
          query(collection(db, 'habits'), where('userId', '==', uid), where('isPublic', '==', true))
        );
        const habits = hSnap.docs.map(d => ({ id: d.id, ...d.data() })) as Habit[];

        // Today's logs
        const lSnap = await getDocs(
          query(collection(db, 'logs'), where('userId', '==', uid))
        );
        const logs = lSnap.docs.map(d => ({ id: d.id, ...d.data() })) as HabitLog[];

        const todayDone = habits.filter(h => logs.some(l => l.habitId === h.id && l.date === today)).length;
        const todayScore = habits.length > 0 ? Math.round((todayDone / habits.length) * 100) : 0;

        const topStreak = habits.reduce((max, h) => {
          const s = computeStreak(logs, h.id);
          return s > max ? s : max;
        }, 0);

        summaries.push({
          uid,
          displayName: userData.displayName || '',
          email: userData.email || '',
          todayScore,
          topStreak,
          totalPublicHabits: habits.length,
        });
      }

      setFriendSummaries(summaries);
    };

    buildSummaries();
  }, [friendsUIDs, today]);

  useEffect(() => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (code) {
      setFriendCodeInput(code.toUpperCase());
      // Pulisce l'URL senza ricaricare la pagina
      window.history.replaceState({}, '', '/');
    }
  }
}, []);

  // 3. Load full friend detail
  const viewFriendDetail = useCallback(async (friendUid: string, displayName: string, email: string) => {
    setLoadingDetail(true);
    try {
      const [hSnap, lSnap] = await Promise.all([
        getDocs(query(collection(db, 'habits'), where('userId', '==', friendUid), where('isPublic', '==', true))),
        getDocs(query(collection(db, 'logs'), where('userId', '==', friendUid)))
      ]);

      const rawHabits = hSnap.docs.map(d => ({ id: d.id, ...d.data() })) as Habit[];
      const logs = lSnap.docs.map(d => ({ id: d.id, ...d.data() })) as HabitLog[];
      const last7 = getLast7Dates();

      const habits: HabitWithStats[] = rawHabits.map(h => ({
        ...h,
        currentStreak: computeStreak(logs, h.id),
        last7: computeLast7(logs, h.id),
      }));

      // Weekly score: % (habit × day) completed over last 7 days
      const totalSlots = habits.length * 7;
      const doneSlots = habits.reduce((sum, h) =>
        sum + last7.filter(date => logs.some(l => l.habitId === h.id && l.date === date)).length
      , 0);
      const weekScore = totalSlots > 0 ? Math.round((doneSlots / totalSlots) * 100) : 0;

      setSelectedFriend({ uid: friendUid, displayName: displayName || email.split('@')[0], email, habits, weekScore });
    } catch {
      Alert.alert('Errore', 'Impossibile caricare il profilo.');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  // 4. Add friend
  const handleAddFriend = async () => {
    const code = friendCodeInput.trim().toUpperCase();
    if (!code || !user || code === myCode) return;
    setAddingFriend(true);
    try {
      const snap = await getDocs(query(collection(db, 'users'), where('friendCode', '==', code)));
      if (snap.empty) { Alert.alert('Codice non trovato', 'Ricontrolla il codice e riprova.'); return; }
      const friendId = snap.docs[0].id;
      if (friendsUIDs.includes(friendId)) { Alert.alert('Già amici!', 'Questa persona è già nella tua lista.'); return; }
      await updateDoc(doc(db, 'users', user.uid), { friends: arrayUnion(friendId) });
      setFriendCodeInput('');
      Alert.alert('🎉 Amico aggiunto!', 'Ora puoi vedere le sue abitudini pubbliche.');
    } catch {
      Alert.alert('Errore', 'Qualcosa è andato storto. Riprova.');
    } finally {
      setAddingFriend(false);
    }
  };

  // 5. Share invite
  const handleShare = async () => {
    const link = getInviteLink(myCode);
    try {
      await Share.share({
        message: `Unisciti a me su Habit Hero! Usa il mio codice ${myCode} o apri: ${link}`,
        title: 'Habit Hero – Invito amico',
      });
    } catch { /* user dismissed */ }
  };

  // ─── RENDER: Friend Detail ───────────────────────────────────────────────

  if (loadingDetail) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.centered}>
          <ActivityIndicator size="large" color="#3d6b4f" />
          <Text style={s.loadingText}>Carico il profilo...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (selectedFriend) {
    const name = selectedFriend.displayName;
    return (
      <SafeAreaView style={s.safe}>
        <ScrollView contentContainerStyle={s.content}>
          {/* Header */}
          <TouchableOpacity onPress={() => setSelectedFriend(null)} style={s.backRow}>
            <Text style={s.backBtn}>← Amici</Text>
          </TouchableOpacity>

          {/* Profile Hero */}
          <View style={s.profileHero}>
            <View style={s.avatarLarge}>
              <Text style={s.avatarLargeText}>{name[0].toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.profileName}>{name}</Text>
              <Text style={s.profileSub}>{selectedFriend.habits.length} abitudini pubbliche</Text>
            </View>
            <View style={s.weekScoreBox}>
              <ScoreRing score={selectedFriend.weekScore} size={58} />
              <Text style={s.weekScoreLabel}>settimana</Text>
            </View>
          </View>

          {/* Habits */}
          <Text style={s.sectionTitle}>Progressi abitudini</Text>

          {selectedFriend.habits.length === 0 ? (
            <View style={s.emptyCard}>
              <Text style={s.emptyEmoji}>🔒</Text>
              <Text style={s.emptyTitle}>Nessuna abitudine pubblica</Text>
              <Text style={s.emptyDesc}>{name} non ha ancora reso pubbliche le sue abitudini.</Text>
            </View>
          ) : (
            selectedFriend.habits
              .sort((a, b) => b.currentStreak - a.currentStreak)
              .map(habit => {
                const todayDone = habit.last7[6];
                return (
                  <View key={habit.id} style={s.habitDetailCard}>
                    {/* Top row */}
                    <View style={s.habitDetailTop}>
                      <View style={[s.colorDot, { backgroundColor: habit.color }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={s.habitDetailName}>{habit.name}</Text>
                        <Text style={s.habitDetailCat}>{habit.category}</Text>
                      </View>
                      <StreakBadge streak={habit.currentStreak} />
                      <View style={[s.todayChip, { backgroundColor: todayDone ? '#e8f5ee' : '#faf5f0' }]}>
                        <Text style={[s.todayChipText, { color: todayDone ? '#3d6b4f' : '#c4a882' }]}>
                          {todayDone ? '✓ oggi' : '– oggi'}
                        </Text>
                      </View>
                    </View>
                    {/* Heatmap */}
                    <MiniHeatmap last7={habit.last7} color={habit.color} />
                  </View>
                );
              })
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── RENDER: Friend List ─────────────────────────────────────────────────

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView style={s.container} contentContainerStyle={s.content}>
        <Text style={s.heading}>Amici 🌍</Text>

        {/* My code + share */}
        <View style={s.card}>
          <Text style={s.label}>Il tuo codice personale</Text>
          <View style={s.codeShareRow}>
            <View style={s.codeBox}>
              <Text style={s.codeText}>{myCode}</Text>
            </View>
            <TouchableOpacity style={s.shareBtn} onPress={handleShare}>
              <Text style={s.shareBtnText}>📤 Condividi link</Text>
            </TouchableOpacity>
          </View>
          <Text style={s.codeHint}>Condividi il link o dì il codice a un amico per connettervi</Text>
        </View>

        {/* Add friend by code */}
        <View style={s.card}>
          <Text style={s.label}>Aggiungi con codice</Text>
          <View style={s.row}>
            <TextInput
              style={s.input}
              placeholder="Es. X7KP2A"
              placeholderTextColor="#b0a090"
              value={friendCodeInput}
              onChangeText={setFriendCodeInput}
              autoCapitalize="characters"
              maxLength={6}
            />
            <TouchableOpacity
              style={[s.addBtn, addingFriend && s.addBtnDisabled]}
              onPress={handleAddFriend}
              disabled={addingFriend}
            >
              {addingFriend
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={s.addBtnText}>Aggiungi</Text>
              }
            </TouchableOpacity>
          </View>
        </View>

        {/* Friend list */}
        <Text style={s.sectionTitle}>I tuoi amici ({friendSummaries.length})</Text>

        {friendsUIDs.length === 0 ? (
          <View style={s.emptyCard}>
            <Text style={s.emptyEmoji}>👥</Text>
            <Text style={s.emptyTitle}>Ancora nessun amico</Text>
            <Text style={s.emptyDesc}>Condividi il tuo codice per iniziare a confrontarti e motivarti a vicenda!</Text>
          </View>
        ) : friendSummaries.length === 0 ? (
          <ActivityIndicator style={{ marginTop: 20 }} color="#3d6b4f" />
        ) : (
          friendSummaries
            .sort((a, b) => b.topStreak - a.topStreak)
            .map((friend, idx) => {
              const name = friend.displayName || friend.email.split('@')[0];
              return (
                <TouchableOpacity
                  key={friend.uid}
                  style={s.friendCard}
                  onPress={() => viewFriendDetail(friend.uid, friend.displayName, friend.email)}
                  activeOpacity={0.75}
                >
                  {/* Rank badge */}
                  {idx === 0 && friendSummaries.length > 1 && (
                    <View style={s.rankBadge}><Text style={s.rankBadgeText}>👑</Text></View>
                  )}

                  <View style={s.avatarMini}>
                    <Text style={s.avatarMiniText}>{name[0].toUpperCase()}</Text>
                  </View>

                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={s.friendCardName}>{name}</Text>
                    <View style={s.statsRow}>
                      {friend.topStreak > 0 && (
                        <View style={s.statChip}>
                          <Text style={s.statChipText}>🔥 {friend.topStreak} giorni</Text>
                        </View>
                      )}
                      <View style={s.statChip}>
                        <Text style={s.statChipText}>📋 {friend.totalPublicHabits} abitudini</Text>
                      </View>
                    </View>
                  </View>

                  {/* Today score ring */}
                  <View style={{ alignItems: 'center', gap: 2 }}>
                    <ScoreRing score={friend.todayScore} size={44} />
                    <Text style={s.todayLabel}>oggi</Text>
                  </View>
                </TouchableOpacity>
              );
            })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f0e8' },
  container: { flex: 1 },
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { color: '#8a7d6b', fontSize: 14 },

  heading: { fontSize: 28, fontWeight: '800', color: '#2c2416' },

  // Cards
  card: { backgroundColor: '#fdfaf4', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#e2d9c8', gap: 10 },
  label: { fontSize: 12, fontWeight: '700', color: '#8a7d6b', textTransform: 'uppercase', letterSpacing: 0.5 },

  // My code
  codeShareRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  codeBox: { backgroundColor: '#2c2416', borderRadius: 10, paddingHorizontal: 18, paddingVertical: 10 },
  codeText: { color: '#f5f0e8', fontWeight: '800', fontSize: 22, letterSpacing: 4 },
  shareBtn: { flex: 1, backgroundColor: '#3d6b4f', borderRadius: 10, padding: 12, alignItems: 'center' },
  shareBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  codeHint: { fontSize: 11, color: '#b0a090', lineHeight: 16 },

  // Add friend
  row: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1, minWidth: 0, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2d9c8',
    borderRadius: 10, padding: 10, fontSize: 14, fontWeight: '700',
    color: '#2c2416', letterSpacing: 2,
  },
  addBtn: { backgroundColor: '#3d6b4f', borderRadius: 10, paddingHorizontal: 14, justifyContent: 'center', minWidth: 85, alignItems: 'center' },
  addBtnDisabled: { opacity: 0.6 },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  // Section
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#2c2416', marginTop: 6 },

  // Friend card (list)
  friendCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#fdfaf4', padding: 14, borderRadius: 16,
    borderWidth: 1, borderColor: '#e2d9c8',
  },
  rankBadge: { position: 'absolute', top: -6, left: -6, backgroundColor: '#fff', borderRadius: 10, padding: 2 },
  rankBadgeText: { fontSize: 14 },
  avatarMini: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: '#2c2416', justifyContent: 'center', alignItems: 'center',
  },
  avatarMiniText: { color: '#f5f0e8', fontWeight: '800', fontSize: 18 },
  friendCardName: { fontSize: 15, fontWeight: '700', color: '#2c2416' },
  statsRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  statChip: { backgroundColor: '#ede8df', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  statChipText: { fontSize: 11, fontWeight: '600', color: '#5a4e3c' },
  todayLabel: { fontSize: 10, color: '#8a7d6b', fontWeight: '600' },

  // Empty state
  emptyCard: {
    backgroundColor: '#fdfaf4', borderRadius: 16, borderWidth: 1,
    borderColor: '#e2d9c8', padding: 30, alignItems: 'center', gap: 8, marginTop: 4,
  },
  emptyEmoji: { fontSize: 36 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#2c2416' },
  emptyDesc: { fontSize: 13, color: '#8a7d6b', textAlign: 'center', lineHeight: 19 },

  // ── Detail view ──
  backRow: { marginBottom: 6 },
  backBtn: { color: '#3d6b4f', fontWeight: '700', fontSize: 15 },

  profileHero: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: '#fdfaf4', padding: 16, borderRadius: 16,
    borderWidth: 1, borderColor: '#e2d9c8',
  },
  avatarLarge: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: '#2c2416', justifyContent: 'center', alignItems: 'center',
  },
  avatarLargeText: { color: '#f5f0e8', fontWeight: '800', fontSize: 24 },
  profileName: { fontSize: 20, fontWeight: '800', color: '#2c2416' },
  profileSub: { fontSize: 12, color: '#8a7d6b', marginTop: 2 },
  weekScoreBox: { alignItems: 'center', gap: 4 },
  weekScoreLabel: { fontSize: 10, color: '#8a7d6b', fontWeight: '600' },

  // Habit detail card
  habitDetailCard: {
    backgroundColor: '#fff', borderRadius: 14, borderWidth: 1,
    borderColor: '#e2d9c8', padding: 14, gap: 10,
  },
  habitDetailTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  colorDot: { width: 10, height: 10, borderRadius: 5 },
  habitDetailName: { fontSize: 15, fontWeight: '700', color: '#2c2416' },
  habitDetailCat: { fontSize: 11, color: '#8a7d6b', marginTop: 1 },
  todayChip: { borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 },
  todayChipText: { fontSize: 11, fontWeight: '700' },
});

const heatStyles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  cell: { alignItems: 'center', gap: 3, flex: 1 },
  dot: { width: 28, height: 28, borderRadius: 6 },
  dayLabel: { fontSize: 9, color: '#b0a090', fontWeight: '600' },
});

const ringStyles = StyleSheet.create({
  container: { borderWidth: 2.5, justifyContent: 'center', alignItems: 'center' },
  label: { fontWeight: '800' },
});

const badgeStyles = StyleSheet.create({
  container: {
    flexDirection: 'row', alignItems: 'center', gap: 2,
    backgroundColor: '#fff3e0', borderRadius: 8,
    paddingHorizontal: 7, paddingVertical: 3,
  },
  emoji: { fontSize: 12 },
  text: { fontSize: 12, fontWeight: '800', color: '#e8812a' },
});