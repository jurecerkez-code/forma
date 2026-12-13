/**
 * Opterecenje dana, kao Strain u Bevelu: koliko si danas radio u aktivnim zonama
 * prema cilju koji ovisi o spremnosti i tvom uobicajenom danu.
 * Mjeri se u aktivnim zona minutama (Fitbit: minuta u sagorijevanju broji jednom,
 * u kardio zoni i vrhu dvaput), jer to je broj koji Fitbit Air salje svaki dan.
 */
import { medijan, type Spremnost } from './spremnost';

/** 150 aktivnih zona minuta tjedno, Fitbitov i WHO cilj, podijeljeno na dane. */
export const AZM_DNEVNO_MIN = 22;

export type CiljOpterecenja = { od: number; do: number; osnova: number };

const RASPON: Record<Spremnost['razina'], [number, number]> = {
  spremno: [1, 1.5],
  umjereno: [0.6, 1],
  odmori: [0, 0.4],
};

const naPet = (n: number) => Math.round(n / 5) * 5;

/** Osnova je medijan prethodnih dana (do 28), nikad ispod dnevnog dijela tjednog cilja. */
export function osnovaAzm(prethodni: number[]): number {
  const m = medijan(prethodni.filter((v) => Number.isFinite(v) && v >= 0).slice(-28));
  return Math.max(AZM_DNEVNO_MIN, m ?? 0);
}

export function ciljOpterecenja(razina: Spremnost['razina'], prethodni: number[]): CiljOpterecenja {
  const osnova = osnovaAzm(prethodni);
  const [a, b] = RASPON[razina];
  return { od: naPet(osnova * a), do: Math.max(5, naPet(osnova * b)), osnova };
}

/** Jedna recenica: koliko jako danas, s brojem iz cilja. */
export function preporukaOpterecenja(razina: Spremnost['razina'], azm: number, cilj: CiljOpterecenja, j: 'hr' | 'en' = 'hr'): string {
  if (j === 'en') {
    if (azm >= cilj.do)
      return razina === 'odmori'
        ? `That is enough for a recovery day: ${azm} zone minutes, and the upper limit is ${cilj.do}.`
        : `Today's target is done: ${azm} zone minutes. Keep the rest easy.`;
    if (razina === 'odmori') return `Recovery day: at most ${cilj.do} active zone minutes, a walk is enough.`;
    if (azm >= cilj.od) return `You are in range. ${cilj.do - azm} min left to the upper limit of ${cilj.do} min.`;
    return razina === 'spremno'
      ? `Day for a harder session: aim for ${cilj.od} to ${cilj.do} active zone minutes.`
      : `Moderate day: aim for ${cilj.od} to ${cilj.do} active zone minutes.`;
  }
  if (azm >= cilj.do) {
    return razina === 'odmori'
      ? `Za dan oporavka je dosta: ${azm} min u zonama, a gornja granica je ${cilj.do}.`
      : `Cilj za danas je ispunjen: ${azm} min u zonama. Dalje samo lagano.`;
  }
  if (razina === 'odmori') return `Dan za oporavak: najviše ${cilj.do} min u aktivnim zonama, šetnja je dovoljna.`;
  if (azm >= cilj.od) return `U rasponu si. Do gornje granice od ${cilj.do} min ima još ${cilj.do - azm} min.`;
  return razina === 'spremno'
    ? `Dan za jači trening: ciljaj ${cilj.od} do ${cilj.do} min u aktivnim zonama.`
    : `Umjeren dan: ciljaj ${cilj.od} do ${cilj.do} min u aktivnim zonama.`;
}
