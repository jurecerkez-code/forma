import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Spaja klase i rjesava sukobe Tailwinda, da komponenta primi className izvana bez dupliranja. */
export function cn(...klase: ClassValue[]) {
  return twMerge(clsx(klase));
}
