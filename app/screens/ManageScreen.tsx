import { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  TextInput, StyleSheet, Alert, Switch
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  collection, addDoc, deleteDoc,
  doc, onSnapshot, query, where, setDoc 
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import type { Habit } from '../types';

const DEFAULT_CATEGORIES = ['Sport', 'Lavoro', 'Salute', 'Studio', 'Hobby',];
const COLORS = [
  '#3d6b4f', '#6b9e78', '#c8a96e', '#b85450',
  '#5b7fa6', '#8b6bb1', '#c4773b', 
];

export function ManageScreen() {
  const { user } = useAuth();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(DEFAULT_CATEGORIES[0]);
  const [color, setColor] = useState(COLORS[0]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  
  // --- AGGIUNTO QUI: Lo stato per il toggle "Pubblica/Privata" ---
  const [isPublic, setIsPublic] = useState(true);

  useEffect(() => {
    if (!user) return;

    // 1. Ascolta le Abitudini
    const qHabits = query(collection(db, 'habits'), where('userId', '==', user.uid));
    const unsubHabits = onSnapshot(qHabits, (snap) => {
      setHabits(snap.docs.map(d => ({ id: d.id, ...d.data() })) as Habit[]);
    });

    // 2. Ascolta le Categorie Personalizzate dell'utente
    const userDocRef = doc(db, 'users', user.uid);
    const unsubCategories = onSnapshot(userDocRef, (docSnap) => {
      if (docSnap.exists() && docSnap.data().categories) {
        setCategories(docSnap.data().categories);
      } else {
        setCategories(DEFAULT_CATEGORIES);
      }
    });

    // Cleanup quando si smonta
    return () => {
      unsubHabits();
      unsubCategories();
    };
  }, [user]);

  // --- FUNZIONE DI SALVATAGGIO CATEGORIE SU FIREBASE ---
  const saveCategoriesToFirebase = async (newCategories: string[]) => {
    if (!user) return;
    // merge: true assicura di non sovrascrivere altri dati dell'utente se ne aggiungeremo in futuro
    await setDoc(doc(db, 'users', user.uid), { categories: newCategories }, { merge: true });
  };

  const handleAdd = async () => {
    if (!user || !name.trim()) return;
    await addDoc(collection(db, 'habits'), {
      name: name.trim(),
      category,
      color,
      userId: user.uid,
      createdAt: new Date().toISOString(),
      // --- AGGIUNTO QUI: Salviamo la scelta su Firebase ---
      isPublic: isPublic
    });
    setName('');
    // --- AGGIUNTO QUI: Resetta l'interruttore ---
    setIsPublic(true);
  };

  const handleDelete = (id: string) => {
    Alert.alert(
      'Elimina abitudine',
      'Sei sicuro?',
      [
        { text: 'Annulla', style: 'cancel' },
        { text: 'Elimina', style: 'destructive', onPress: () => deleteDoc(doc(db, 'habits', id)) }
      ]
    );
  };

  const handleAddCategory = () => {
    const trimmed = newCategory.trim();
    if (!trimmed || categories.includes(trimmed)) return;
    
    const updatedCategories = [...categories, trimmed];
    setCategories(updatedCategories); // Aggiorna UI istantaneamente
    setCategory(trimmed);
    saveCategoriesToFirebase(updatedCategories); // Salva su Firebase
    
    setNewCategory('');
    setShowNewCategory(false);
  };

  const handleCategoryLongPress = (catToManage: string) => {
    if (DEFAULT_CATEGORIES.includes(catToManage)) {
      Alert.alert('Info', 'Le categorie di base non possono essere eliminate.');
      return;
    }

    Alert.alert(
      'Elimina Categoria',
      `Vuoi eliminare la categoria "${catToManage}"?\n(Le abitudini esistenti con questa categoria non verranno cancellate).`,
      [
        { text: 'Annulla', style: 'cancel' },
        { 
          text: 'Elimina', 
          style: 'destructive', 
          onPress: () => {
            const updatedCategories = categories.filter(c => c !== catToManage);
            setCategories(updatedCategories);
            if (category === catToManage) setCategory(DEFAULT_CATEGORIES[0]);
            
            saveCategoriesToFirebase(updatedCategories); // Salva su Firebase
          } 
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>

        <View style={styles.headerRow}>
          <Text style={styles.heading}>Le mie abitudini</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.formTitle}>Nuova abitudine</Text>

          <Text style={styles.label}>Nome</Text>
          <TextInput
            style={styles.input}
            placeholder="Es. Corsa mattutina"
            placeholderTextColor="#8a7d6b"
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.label}>Categoria</Text>
          <View style={styles.categoryWrap}>
            {categories.map(cat => (
              <TouchableOpacity
                key={cat}
                style={[styles.categoryChip, category === cat && styles.categoryChipActive]}
                onPress={() => setCategory(cat)}
                onLongPress={() => handleCategoryLongPress(cat)}
              >
                <Text style={[styles.categoryChipText, category === cat && styles.categoryChipTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={styles.newCategoryChip}
              onPress={() => setShowNewCategory(!showNewCategory)}
            >
              <Text style={styles.newCategoryChipText}>
                {showNewCategory ? '✕' : '+ Nuova'}
              </Text>
            </TouchableOpacity>
          </View>
          
          <Text style={styles.hintText}>
            💡 Tieni premuto su una categoria personalizzata per eliminarla.
          </Text>

          {showNewCategory && (
            <View style={styles.newCategoryRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Nome categoria..."
                placeholderTextColor="#8a7d6b"
                value={newCategory}
                onChangeText={setNewCategory}
                autoFocus
              />
              <TouchableOpacity style={styles.confirmBtn} onPress={handleAddCategory}>
                <Text style={styles.confirmBtnText}>OK</Text>
              </TouchableOpacity>
            </View>
          )}

          <Text style={styles.label}>Colore</Text>
          <View style={styles.colorGrid}>
            {COLORS.map(c => (
              <TouchableOpacity
                key={c}
                style={[
                  styles.colorBtn,
                  { backgroundColor: c },
                  color === c && styles.colorBtnActive
                ]}
                onPress={() => setColor(c)}
              />
            ))}
          </View>

          {/* --- AGGIUNTO QUI: L'interruttore "Pubblica/Privata" , con tutta la riga cliccabile--- */}
          <TouchableOpacity 
            style={styles.switchContainer} 
            activeOpacity={0.7}
            onPress={() => setIsPublic(!isPublic)}
          >
            <View>
              <Text style={styles.label}>Visibilità</Text>
              <Text style={styles.switchHint}>
                {isPublic ? '🌍 Pubblica (visibile agli amici)' : '🔒 Privata (solo per te)'}
              </Text>
            </View>
            {/* pointerEvents="none" fa sì che il tap passi attraverso lo switch e venga gestito dalla riga */}
            <View pointerEvents="none">
              <Switch
                value={isPublic}
                onValueChange={setIsPublic}
                trackColor={{ true: '#3d6b4f', false: '#e2d9c8' }}
                thumbColor={'#fff'}
              />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.submitBtn, !name.trim() && styles.submitBtnDisabled]}
            onPress={handleAdd}
            disabled={!name.trim()}
          >
            <Text style={styles.submitBtnText}>Salva abitudine</Text>
          </TouchableOpacity>
        </View>

        {habits.length === 0 ? (
          <View style={styles.section}>
            <Text style={styles.empty}>Nessuna abitudine ancora. Aggiungine una! 👆</Text>
          </View>
        ) : (
          <View style={styles.section}>
            {habits.map((habit, index) => (
              <View
                key={habit.id}
                style={[styles.habitItem, index === habits.length - 1 && { borderBottomWidth: 0 }]}
              >
                <View style={[styles.colorDot, { backgroundColor: habit.color }]} />
                <View style={styles.habitInfo}>
                  <Text style={styles.habitName}>{habit.name}</Text>
                  <Text style={styles.habitCategory}>{habit.category}</Text>
                </View>
                {/* --- AGGIUNTO QUI: Un piccolo indicatore per far ricordare all'utente se l'abitudine è pubblica o privata --- */}
                <Text style={{ fontSize: 16, marginRight: 10 }}>
                   {habit.isPublic ? '🌍' : '🔒'}
                </Text>
                <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(habit.id)}>
                  <Text style={styles.deleteBtnText}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f0e8' },
  container: { flex: 1 },
  content: { padding: 20, gap: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heading: { fontSize: 26, fontWeight: '700', color: '#2c2416' },
  addBtn: { backgroundColor: '#3d6b4f', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20 },
  addBtnText: { color: 'white', fontWeight: '600', fontSize: 14 },
  form: { backgroundColor: '#fdfaf4', borderRadius: 14, padding: 18, borderWidth: 1, borderColor: '#e2d9c8', gap: 10 },
  formTitle: { fontSize: 16, fontWeight: '700', color: '#2c2416', marginBottom: 4 },
  label: { fontSize: 11, fontWeight: '600', color: '#8a7d6b', textTransform: 'uppercase', letterSpacing: 0.6 },
  input: { borderWidth: 1.5, borderColor: '#e2d9c8', borderRadius: 9, padding: 10, fontSize: 15, color: '#2c2416', backgroundColor: '#f5f0e8' },
  categoryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryChip: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.5, borderColor: '#e2d9c8', backgroundColor: '#f5f0e8' },
  categoryChipActive: { backgroundColor: '#3d6b4f', borderColor: '#3d6b4f' },
  categoryChipText: { fontSize: 13, color: '#8a7d6b', fontWeight: '500' },
  categoryChipTextActive: { color: 'white', fontWeight: '600' },
  newCategoryChip: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.5, borderColor: '#3d6b4f' },
  newCategoryChipText: { fontSize: 13, color: '#3d6b4f', fontWeight: '600' },
  newCategoryRow: { flexDirection: 'row', gap: 8 },
  confirmBtn: { backgroundColor: '#3d6b4f', borderRadius: 9, paddingHorizontal: 16, justifyContent: 'center' },
  confirmBtnText: { color: 'white', fontWeight: '700' },
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  colorBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: 'transparent' },
  colorBtnActive: { borderColor: '#2c2416', transform: [{ scale: 1.15 }] },
  submitBtn: { backgroundColor: '#3d6b4f', padding: 14, borderRadius: 9, alignItems: 'center', marginTop: 4 },
  submitBtnDisabled: { opacity: 0.5 },
  submitBtnText: { color: 'white', fontWeight: '600', fontSize: 15 },
  section: { backgroundColor: '#fdfaf4', borderRadius: 14, padding: 18, borderWidth: 1, borderColor: '#e2d9c8' },
  empty: { textAlign: 'center', color: '#8a7d6b', paddingVertical: 24, fontSize: 14 },
  habitItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0ebe0' },
  colorDot: { width: 12, height: 12, borderRadius: 6, marginRight: 12 },
  habitInfo: { flex: 1 },
  habitName: { fontWeight: '600', color: '#2c2416', fontSize: 15 },
  habitCategory: { fontSize: 12, color: '#8a7d6b', marginTop: 2 },
  deleteBtn: { padding: 8 },
  deleteBtnText: { color: '#e2d9c8', fontSize: 14 },
  hintText: { fontSize: 11, color: '#8a7d6b', marginTop: -4, marginBottom: 6, fontStyle: 'italic' },
  
  // --- AGGIUNTO QUI: Gli stili per il blocco dell'interruttore ---
  switchContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, marginBottom: 15, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#e2d9c8' },
  switchHint: { fontSize: 13, color: '#8a7d6b', marginTop: 2 },
});