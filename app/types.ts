// src/types.ts
export interface Habit {
  id: string;
  userId: string;      // ← a quale utente appartiene
  name: string;
  category: string;
  color: string;
  createdAt: string;
  isPublic?: boolean; // <-- NUOVO CAMPO
}

export interface HabitLog {
  id: string;
  habitId: string;
  userId: string;      // ← a quale utente appartiene
  date: string;        // formato "YYYY-MM-DD"
  completed: boolean;
}
