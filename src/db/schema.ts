import { numeric, pgSchema, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';

// Sve Forma tablice zive u svojoj semi, ne u public.
export const forma = pgSchema('forma');

export const profiles = forma.table('profiles', {
  id: uuid('id').primaryKey(),
  name: text('name'),
  sex: text('sex', { enum: ['male', 'female'] }),
  birthYear: smallint('birth_year'),
  heightCm: smallint('height_cm'),
  weightKg: numeric('weight_kg', { precision: 5, scale: 1 }),
  activity: text('activity', { enum: ['sedentary', 'light', 'moderate', 'high', 'athlete'] }),
  regime: text('regime', { enum: ['cut', 'maintain', 'gain_muscle'] }),
  trainingDays: smallint('training_days'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type Profile = typeof profiles.$inferSelect;
