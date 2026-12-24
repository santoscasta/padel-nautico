import { Pool } from 'pg';

type Row = Record<string, unknown>;
/** Lo que se usa de `pg`; las pruebas pasan un Postgres embebido. */
export type Db = Readonly<{ query(sql: string, params?: unknown[]): Promise<{ rows: Row[] }> }>;

const MAX_CONNECTIONS = 10;
const CONNECT_MS = 5000;
let pool: Pool | null = null;

export function getDb(): Db {
  if (pool) return pool;
  if (!process.env.DATABASE_URL) throw new Error('Falta DATABASE_URL');
  pool = new Pool({ connectionString: process.env.DATABASE_URL, max: MAX_CONNECTIONS, connectionTimeoutMillis: CONNECT_MS });
  // Una conexión en reposo que se corta no debe tumbar el servidor; el grupo abre otra.
  pool.on('error', (e) => console.error('[base de datos]', e.message));
  return pool;
}
