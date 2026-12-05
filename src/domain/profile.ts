export type ProfilBrojevi = {
  godina: number;
  visinaCm: number;
  tezinaKg: number;
  danaTjedno: number;
};

// A cleared input becomes 0 or NaN, and the engine throws on that.
// Goals only exist when all four numbers are really filled in.
export function imaPodatkeZaCiljeve(p: ProfilBrojevi): boolean {
  return (
    Number.isFinite(p.godina) &&
    Number.isFinite(p.visinaCm) &&
    Number.isFinite(p.tezinaKg) &&
    Number.isFinite(p.danaTjedno) &&
    p.godina > 0 &&
    p.visinaCm > 0 &&
    p.tezinaKg > 0 &&
    p.danaTjedno > 0
  );
}
