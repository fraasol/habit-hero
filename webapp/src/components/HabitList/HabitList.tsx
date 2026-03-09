// src/components/HabitList/HabitList.tsx
import type { Habit } from '../../types';
import styles from './HabitList.module.css';

interface HabitListProps {
  habits: Habit[];
  onDelete: (id: string) => void;
}

export function HabitList({ habits, onDelete }: HabitListProps) {
  if (habits.length === 0) {
    return (
      <div className={styles.empty}>
        <p>Nessuna abitudine ancora. Aggiungine una! 👆</p>
      </div>
    );
  }

  return (
    <ul className={styles.list}>
      {habits.map(habit => (
        <li key={habit.id} className={styles.item}>
          <div className={styles.colorDot} style={{ background: habit.color }} />
          <div className={styles.info}>
            <span className={styles.name}>{habit.name}</span>
            <span className={styles.category}>{habit.category}</span>
          </div>
          <button
            className={styles.deleteBtn}
            onClick={() => onDelete(habit.id)}
          >
            ✕
          </button>
        </li>
      ))}
    </ul>
  );
}