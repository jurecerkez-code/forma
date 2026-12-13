-- Vlastita jela na racunu: popis jela sa sastojcima, gramima i vrijednostima na
-- 100 g. Cijeli popis se sprema odjednom, noviji pobjeduje, kao vlastiti program.
alter table forma.profiles add column if not exists jela jsonb;
alter table forma.profiles add column if not exists jela_updated_at timestamptz;
alter table forma.profiles drop constraint if exists profiles_jela_check;
alter table forma.profiles add constraint profiles_jela_check
  check (jela is null or (jsonb_typeof(jela) = 'object' and octet_length(jela::text) <= 262144));
