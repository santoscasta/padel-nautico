/** Nivel del socio. Se guarda como ELO; se compara y se enseña en décimas (34 = 3,4). */

export const ELO_MIN = 800;
export const ELO_MAX = 2000;
export const PROVISIONAL_MATCHES = 10;
export const LEVEL_MIN = 10;
export const LEVEL_MAX = 70;

export type Tenths = number;
export type LevelRange = Readonly<{ min: Tenths; max: Tenths }>;

export const clampElo = (elo: number): number =>
  Math.round(Math.min(ELO_MAX, Math.max(ELO_MIN, elo)) * 10_000) / 10_000;

export const levelOf = (elo: number): Tenths => 10 + Math.floor((elo - ELO_MIN) / 20 + 0.5 + 1e-9);

export const eloOf = (tenths: Tenths): number => ELO_MIN + (tenths - 10) * 20;

/** Posición exacta en la escala de 1 a 7, para dibujar la regla. */
export const levelExact = (elo: number): number => 1 + (elo - ELO_MIN) / 200;

export const formatTenths = (t: Tenths): string => `${Math.floor(t / 10)},${t % 10}`;

export const formatLevel = (elo: number): string => formatTenths(levelOf(elo));

export function formatLevelFine(elo: number): string {
  const hundredths = Math.floor((elo - ELO_MIN) / 2 + 0.5 + 1e-9) + 100;
  return `${Math.floor(hundredths / 100)},${String(hundredths % 100).padStart(2, '0')}`;
}

export const isProvisional = (rated: number): boolean => rated < PROVISIONAL_MATCHES;

export const LEVEL_BANDS = [
  { from: 60, name: 'Competición', text: 'Compites con regularidad a buen nivel.' },
  { from: 50, name: 'Avanzado', text: 'Dominas los golpes y eliges cómo jugar cada punto.' },
  { from: 40, name: 'Medio alto', text: 'Controlas la red y sabes defender.' },
  { from: 30, name: 'Medio', text: 'Te colocas bien, usas la pared y subes a la red.' },
  { from: 20, name: 'Básico', text: 'Mantienes peloteos y empiezas a usar la pared.' },
  { from: 0, name: 'Iniciación', text: 'Estás aprendiendo a mantener la bola en juego.' },
] as const;

export function levelBand(elo: number): Readonly<{ name: string; text: string }> {
  const t = levelOf(elo);
  return LEVEL_BANDS.find((b) => t >= b.from) ?? LEVEL_BANDS[LEVEL_BANDS.length - 1];
}

export type RangeKind = 'parecido' | 'amplio' | 'cualquiera';

export function rangeAround(elo: number, kind: RangeKind): LevelRange {
  if (kind === 'cualquiera') return { min: LEVEL_MIN, max: LEVEL_MAX };
  const width = kind === 'parecido' ? 5 : 10;
  const t = levelOf(elo);
  return { min: Math.max(LEVEL_MIN, t - width), max: Math.min(LEVEL_MAX, t + width) };
}

/** Con qué opción se eligió ese margen, o null si el nivel de quien organiza ha cambiado desde entonces. */
export const rangeKindOf = (elo: number, r: LevelRange): RangeKind | null =>
  (['parecido', 'amplio', 'cualquiera'] as const).find((kind) => {
    const { min, max } = rangeAround(elo, kind);
    return min === r.min && max === r.max;
  }) ?? null;

export const isAnyLevel = (r: LevelRange): boolean => r.min === LEVEL_MIN && r.max === LEVEL_MAX;

export const inRange = (elo: number, r: LevelRange): boolean => {
  const t = levelOf(elo);
  return t >= r.min && t <= r.max;
};

export type Question = Readonly<{
  text: string;
  answers: ReadonlyArray<Readonly<{ text: string; points: number }>>;
}>;

const q = (text: string, ...answers: Array<[string, number]>): Question => ({
  text,
  answers: answers.map(([t, points]) => ({ text: t, points })),
});

export const QUESTIONS: ReadonlyArray<Question> = [
  q('¿Cuánto tiempo llevas jugando al pádel?',
    ['Estoy empezando', 0], ['Menos de un año', 3], ['De uno a tres años', 6], ['Más de tres años', 9]),
  q('¿Cada cuánto juegas ahora?',
    ['Casi nunca', 0], ['Una o dos veces al mes', 2], ['Una vez por semana', 5], ['Dos o más veces por semana', 8]),
  q('¿Qué haces cuando la bola rebota en la pared de cristal?',
    ['Intento darle antes', 0], ['La devuelvo si viene fácil', 3], ['La devuelvo casi siempre', 7], ['Elijo dónde la pongo', 10]),
  q('¿Cómo te manejas en la red?',
    ['Prefiero quedarme atrás', 0], ['Voleo las bolas fáciles', 3], ['Voleo con control y hago bandejas', 7],
    ['Decido el punto con bandeja, víbora o remate', 10]),
  q('¿Has competido?',
    ['No', 0], ['Torneos sociales o entre amigos', 2], ['Liga por equipos o torneos federados', 5],
    ['Compito a menudo en categorías altas', 8]),
];

/** Devuelve el ELO inicial, o null si las respuestas no son válidas. */
export function eloFromAnswers(answers: ReadonlyArray<number>): number | null {
  if (answers.length !== QUESTIONS.length) return null;
  const points = answers.map((a, i) => QUESTIONS[i].answers[a]?.points);
  if (points.some((p) => p === undefined)) return null;
  return eloOf(10 + points.reduce<number>((sum, p) => sum + (p ?? 0), 0));
}
