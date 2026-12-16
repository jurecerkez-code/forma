// Izdanja na GitHubu iz CHANGELOG-a: oznaka i opis za svaku verziju koja ih jos nema.
//
//   npm run izdanja               (treba gh, prijavljen preko gh auth login)
//   npm run izdanja -- --proba    (samo pokaze sto bi napravio)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const proba = process.argv.includes('--proba');
const verzije = JSON.parse(readFileSync('docs/verzije.json', 'utf8'));
const changelog = readFileSync('CHANGELOG.md', 'utf8');
const gh = (args, opcije) => execFileSync('gh', args, { encoding: 'utf8', ...opcije });

const opisi = new Map(
  changelog
    .split(/^## /m)
    .slice(1)
    .map((d) => [d.split(' ')[0], d.slice(d.indexOf('\n')).trim()]),
);
const postoje = new Set(proba ? [] : JSON.parse(gh(['release', 'list', '--limit', '200', '--json', 'tagName'])).map((r) => r.tagName));

for (const v of verzije) {
  const oznaka = `v${v.verzija}.0`;
  if (postoje.has(oznaka)) continue;
  const opis = opisi.get(v.verzija);
  if (!opis) throw new Error(`CHANGELOG nema verziju ${v.verzija}.`);
  const datum = v.datum.split('-').reverse().join('.');
  console.log(`${oznaka}  ${v.naziv}  ${v.commit.slice(0, 7)}  ${datum}.`);
  if (proba) continue;
  gh(
    ['release', 'create', oznaka, '--target', v.commit, '--title', `${v.verzija} ${v.naziv}`, '--notes-file', '-', `--latest=${v === verzije.at(-1)}`],
    { input: `Verzija od ${datum}.\n\n${opis}\n` },
  );
}
