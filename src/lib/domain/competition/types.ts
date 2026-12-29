/** Competición: liga interna o torneo social. El agregado se guarda entero como JSON. */
import type { LevelRange } from '../level';
import type { SameKind } from '../commands';
import type { SetScore } from '../score';
import type { Day } from '../time';

export type Format = 'liga' | 'torneo';
export type CompetitionStatus = 'inscripcion' | 'en_juego' | 'terminada' | 'cancelada';
export type PairStatus = 'propuesta' | 'inscrita' | 'reserva' | 'retirada';
export type FixtureStatus = 'futuro' | 'sin_fecha' | 'con_fecha' | 'jugado' | 'por_decidir' | 'decidido';

export type Competition = Readonly<{
  id: string;
  format: Format;
  name: string;
  kind: SameKind;
  range: LevelRange;
  maxPairs: number;
  /** La inscripción se cierra a las 23:59 de este día. */
  closesOn: Day;
  /** Lunes. */
  startsOn: Day;
  roundWeeks: 1 | 2;
  status: CompetitionStatus;
  reason: string | null;
  /** Parejas ganadoras: una por grupo (liga) o una sola (torneo). Null si nadie gana. */
  winners: ReadonlyArray<string | null>;
  /** Liga: semilla del sorteo de cada grupo; null mientras el grupo no ha acabado. */
  drawSeeds: ReadonlyArray<number | null>;
  /** Ya se avisó a los administradores del cierre. */
  closeNotified: boolean;
  createdBy: string;
  createdAt: number;
  publishedAt: number | null;
  version: number;
}>;

export type Pair = Readonly<{
  id: string;
  /** Quien propone y su pareja; la segunda es null mientras el enlace no se ha usado. */
  players: readonly [string, string | null];
  status: PairStatus;
  inviteCode: string | null;
  proposedBy: string;
  createdAt: number;
  acceptedAt: number | null;
  /** Puesto por nivel (1 = la de más nivel) y grupo (desde 0, solo liga). */
  seed: number | null;
  group: number | null;
  retiredAt: number | null;
  /** Liga: se retiró con menos de la mitad jugada y no cuenta nada de lo suyo. */
  annulled: boolean;
}>;

export type Result = Readonly<{
  winner: string | null;
  /** Vistos desde «home». */
  sets: ReadonlyArray<SetScore>;
  unplayed: boolean;
}>;

export type Fixture = Readonly<{
  id: string;
  /** Desde 1. */
  round: number;
  group: number | null;
  /** Orden dentro de la ronda; en el cuadro, el ganador de p va a floor(p / 2). */
  position: number;
  home: string | null;
  away: string | null;
  bye: boolean;
  /** Domingo (o el día al que se amplió). */
  deadline: Day;
  extensions: number;
  status: FixtureStatus;
  /** Desde cuándo está así. */
  since: number;
  /** El partido vivo, o el que se jugó si está «jugado». */
  matchId: string | null;
  matchAt: number | null;
  /** Ya hay un resultado apuntado en el partido. */
  reported: boolean;
  firstProposer: string | null;
  /** Límite del que ya se mandó el recordatorio. */
  remindedFor: Day | null;
  decideBy: number | null;
  result: Result | null;
}>;

export type CompetitionState = Readonly<{
  competition: Competition;
  pairs: ReadonlyArray<Pair>;
  fixtures: ReadonlyArray<Fixture>;
}>;

export type Ctx = Readonly<{ now: number; admins: ReadonlyArray<string> }>;
/** ELO de cada socio en el momento de generar los cruces. */
export type Elos = Readonly<Record<string, number>>;

type FixtureData = Readonly<{ fixtureId: string; round: number; deadline: Day }>;
type DateData = FixtureData & Readonly<{ matchId: string; matchAt: number }>;

/** Cómo se resolvió un cruce sin jugar: lo decide un administrador o se cierra solo al pasar el plazo. */
export type DecisionOutcome = 'mas_dias' | 'gana' | 'sin_jugar' | 'plazo';

export type NoticeData = {
  pareja_propuesta: { pairId: string; by: string };
  pareja_aceptada: { pairId: string; by: string; reserve: boolean };
  pareja_rechazada: { pairId: string; by: string };
  pareja_retirada: { pairId: string; by: string | null };
  pareja_inscrita: { pairId: string };
  inscripcion_cerrada: { closesOn: Day; pairs: number };
  cruces_publicados: { pairId: string; fixtureId: string | null; deadline: Day | null };
  rival_nuevo: FixtureData & Readonly<{ pairId: string }>;
  fecha_propuesta: DateData & Readonly<{ by: string }>;
  fecha_descartada: DateData & Readonly<{ by: string | null }>;
  cruce_sin_fecha: FixtureData;
  cruce_decidido: FixtureData & Readonly<{ outcome: DecisionOutcome; winner: string | null }>;
  por_decidir: FixtureData & Readonly<{ decideBy: number }>;
  competicion_terminada: { winners: ReadonlyArray<string | null> };
  competicion_cancelada: { reason: string };
};

export type NoticeKind = keyof NoticeData;

export type Notice = {
  [K in NoticeKind]: Readonly<{
    kind: K;
    to: ReadonlyArray<string>;
    data: Readonly<{ competitionId: string; competition: string } & NoticeData[K]>;
  }>;
}[NoticeKind];

export type Step = Readonly<{
  state: CompetitionState;
  notices: ReadonlyArray<Notice>;
  /** Partidos vivos que hay que cancelar. */
  cancelMatches: ReadonlyArray<string>;
}>;
