// src/components/HabitForm/HabitForm.tsx
import { useState } from 'react';
import type { Habit } from '../../types';
import styles from './HabitForm.module.css';

const DEFAULT_CATEGORIES = ['Sport', 'Lavoro', 'Salute', 'Studio', 'Hobby', 'Altro'];

const COLORS = [
  '#3d6b4f', '#6b9e78', '#c8a96e', '#b85450',
  '#5b7fa6', '#8b6bb1', '#c4773b', '#4a9e9e'
];

interface HabitFormProps {
  onAdd: (habit: Omit<Habit, 'id' | 'userId' | 'createdAt'>) => void;
}

export function HabitForm({ onAdd }: HabitFormProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState(DEFAULT_CATEGORIES[0]);
  const [color, setColor] = useState(COLORS[0]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategory, setNewCategory] = useState('');

  const handleAddCategory = () => {
    const trimmed = newCategory.trim();
    if (!trimmed || categories.includes(trimmed)) return;
    setCategories([...categories, trimmed]);
    setCategory(trimmed);
    setNewCategory('');
    setShowNewCategory(false);
  };

  const handleSubmit = () => {
    if (!name.trim()) return;
    onAdd({ name: name.trim(), category, color });
    setName('');
    setCategory(categories[0]);
    setColor(COLORS[0]);
  };

  return (
    <div className={styles.form}>
      <h3 className={styles.title}>Nuova abitudine</h3>

      <div className={styles.field}>
        <label className={styles.label}>Nome</label>
        <input
          className={styles.input}
          type="text"
          placeholder="Es. Corsa mattutina"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
        />
      </div>

      <div className={styles.field}>
        <label className={styles.label}>Categoria</label>
        <div className={styles.categoryRow}>
          <select
            className={styles.select}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {categories.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          <button
            className={styles.newCategoryBtn}
            onClick={() => setShowNewCategory(!showNewCategory)}
          >
            {showNewCategory ? '✕' : '+ Nuova'}
          </button>
        </div>
        {showNewCategory && (
          <div className={styles.newCategoryRow}>
            <input
              className={styles.input}
              type="text"
              placeholder="Nome categoria..."
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddCategory()}
              autoFocus
            />
            <button className={styles.confirmBtn} onClick={handleAddCategory}>
              Aggiungi
            </button>
          </div>
        )}
      </div>

      <div className={styles.field}>
        <label className={styles.label}>Colore</label>
        <div className={styles.colorGrid}>
          {COLORS.map(c => (
            <button
              key={c}
              className={styles.colorBtn}
              style={{
                backgroundColor: c,
                outline: color === c ? `3px solid ${c}` : '3px solid transparent',
                outlineOffset: '2px',
                transform: color === c ? 'scale(1.18)' : 'scale(1)'
              }}
              onClick={() => setColor(c)}
            />
          ))}
        </div>
      </div>

      <button className={styles.submitBtn} onClick={handleSubmit}>
        Aggiungi abitudine
      </button>
    </div>
  );
}