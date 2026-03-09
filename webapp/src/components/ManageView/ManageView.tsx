// src/components/ManageView/ManageView.tsx
// Questo è il cuore della logica Firebase!
// useEffect: esegue codice quando il componente viene montato
// (es. caricare dati dal db quando apri la pagina)
import { useState, useEffect } from 'react';
import {
  collection, addDoc, deleteDoc,
  doc, onSnapshot, query, where
} from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { HabitForm } from '../HabitForm/HabitForm';
import { HabitList } from '../HabitList/HabitList';
import type { Habit } from '../../types';
import styles from './ManageView.module.css';

export function ManageView() {
  const { user } = useAuth();
  const [habits, setHabits] = useState<Habit[]>([]);

  useEffect(() => {
    if (!user) return;

    // onSnapshot è come un "ascoltatore" su Firestore:
    // ogni volta che i dati cambiano, aggiorna automaticamente lo stato
    const q = query(
      collection(db, 'habits'),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Habit[];
      setHabits(data);
    });

    return unsubscribe; // smette di ascoltare quando esci dalla pagina
  }, [user]);

  const handleAdd = async (habitData: Omit<Habit, 'id' | 'userId' | 'createdAt'>) => {
    if (!user) return;
    await addDoc(collection(db, 'habits'), {
      ...habitData,
      userId: user.uid,
      createdAt: new Date().toISOString()
    });
    // non serve aggiornare lo stato manualmente:
    // onSnapshot lo fa in automatico!
  };

  const handleDelete = async (id: string) => {
    await deleteDoc(doc(db, 'habits', id));
  };

  return (
    <div className={styles.container}>
      <h2 className={styles.heading}>Le mie abitudini</h2>
      <HabitForm onAdd={handleAdd} />
      <HabitList habits={habits} onDelete={handleDelete} />
    </div>
  );
}