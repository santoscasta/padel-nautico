/** Por qué el nivel ha cambiado eso en un partido. Se deduce de los cambios guardados: nada nuevo que almacenar. */
import type { Teams } from '@/lib/domain/match';
import { expected, type LevelChange } from '@/lib/domain/rating';

/** A partir de aquí una pareja es claramente favorita: unas cuatro décimas de nivel de diferencia. */
const FAVOURITE = 0.6;
/** Entre lo que se mueve un nivel estable (32) y uno provisional (48). */
const FAST = 40;

function against(won: boolean, chance: number): string {
  const verb = won ? 'Ganasteis a' : 'Perdisteis contra';
  if (chance > FAVOURITE) return `${verb} una pareja con menos nivel, así que ${won ? 'subes poco' : 'bajas más'}.`;
  if (chance < 1 - FAVOURITE) return `${verb} una pareja con más nivel, así que ${won ? 'subes más' : 'bajas poco'}.`;
  return `${verb} una pareja de un nivel parecido al vuestro.`;
}

/** Null si quien mira no jugó, si hubo empate o si falta el cambio de alguien. */
export function whyLevel(levels: ReadonlyArray<LevelChange>, teams: Teams, me: string): string | null {
  const mine = levels.find((l) => l.memberId === me);
  if (!mine || mine.outcome === 'empata') return null;
  const own = teams.a.includes(me) ? teams.a : teams.b;
  const mean = (team: ReadonlyArray<string>) => {
    const found = levels.filter((l) => team.includes(l.memberId));
    return found.length === team.length ? found.reduce((sum, l) => sum + l.before, 0) / found.length : null;
  };
  const [ours, theirs] = [mean(own), mean(own === teams.a ? teams.b : teams.a)];
  if (ours === null || theirs === null) return null;
  const won = mine.outcome === 'gana';
  if (mine.before === mine.after) {
    return won ? 'Ya tienes el nivel más alto de la escala, así que no sube.' : 'Ya tienes el nivel más bajo de la escala, así que no baja.';
  }
  const chance = expected(ours, theirs);
  const speed = Math.abs(mine.after - mine.before) / (won ? 1 - chance : chance);
  return [against(won, chance), speed > FAST && 'Tu nivel era provisional y por eso cambia más deprisa.'].filter(Boolean).join(' ');
}
