import { defineConfig } from 'drizzle-kit';

// Migracije se generiraju lokalno (`npm run db:generate`), a primjenjuju kroz Supabase.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  schemaFilter: ['forma'],
  strict: true,
  verbose: true,
});
