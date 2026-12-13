-- Jezik sucelja na racunu: hr ili en. Bira se na prijavi i u Profilu, a pamti
-- se ovdje da ga odjava (koja brise kolacice) ne vrati na pocetni.
alter table forma.profiles add column if not exists jezik text;
alter table forma.profiles drop constraint if exists profiles_jezik_check;
alter table forma.profiles add constraint profiles_jezik_check check (jezik is null or jezik in ('hr', 'en'));
