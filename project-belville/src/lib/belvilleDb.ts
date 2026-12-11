 import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

export type EdgeKind = 'YARN' | 'FLOW';
export type ArtifactType = 'ZINE' | 'SPECTRUM' | 'TUNER';
export type TelemetryEventType = 'pathfinding_anomaly' | 'boundary_reset' | 'frequency_tick';

export interface ClueRecord {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  x: number;
  y: number;
  decrypted: boolean;
  cipherText: string;
  decryptedMsg: string;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ConnectionRecord {
  id: string;
  sourceClueId: string;
  targetClueId: string;
  edgeKind: EdgeKind;
  label: string | null;
}

export interface ArtifactRecord {
  id: string;
  slug: string;
  title: string;
  type: ArtifactType;
  description: string;
  payload: Record<string, unknown>;
  simulated: true;
  updatedAt: string;
}

export interface SimulationMeta {
  stability: number;
  awakening: number;
  simulated: true;
  disclaimer: string;
  updatedAt: string;
}

export interface TelemetryEventRecord {
  id: string;
  eventType: TelemetryEventType;
  message: string;
  severity: 'LOW' | 'ELEVATED' | 'CRITICAL';
  payload: Record<string, unknown>;
  simulated: true;
  emittedAt: string;
}

type SqlRow = Record<string, unknown>;

type SqliteDb = {
  exec(sql: string): void;
  prepare(sql: string): {
    get(...params: unknown[]): SqlRow | undefined;
    all(...params: unknown[]): SqlRow[];
    run(...params: unknown[]): unknown;
  };
};

let sharedDb: SqliteDb | null = null;
let tickCursor = 0;

function loadDatabaseSync(): new (path: string) => SqliteDb {
  const proc = process as unknown as {
    getBuiltinModule?: (id: string) => { DatabaseSync: new (path: string) => SqliteDb } | undefined;
  };
  const builtin = proc.getBuiltinModule?.('node:sqlite');
  if (builtin?.DatabaseSync) return builtin.DatabaseSync;
  throw new Error('node:sqlite builtin module requires Node 22.3+ / Node 26');
}

function getDb(): SqliteDb {
  if (sharedDb) return sharedDb;
  const dbPath = resolve(process.cwd(), 'prisma', 'belville.db');
  mkdirSync(dirname(dbPath), { recursive: true });
  const DatabaseSync = loadDatabaseSync();
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS Clue (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      category TEXT NOT NULL,
      x INTEGER NOT NULL,
      y INTEGER NOT NULL,
      decrypted INTEGER NOT NULL,
      cipherText TEXT NOT NULL,
      decryptedMsg TEXT NOT NULL,
      displayOrder INTEGER NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS Clue_displayOrder_idx ON Clue(displayOrder);
    CREATE TABLE IF NOT EXISTS Connection (
      id TEXT PRIMARY KEY,
      sourceClueId TEXT NOT NULL,
      targetClueId TEXT NOT NULL,
      edgeKind TEXT NOT NULL,
      label TEXT,
      UNIQUE(sourceClueId, targetClueId)
    );
    CREATE TABLE IF NOT EXISTS Artifact (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      description TEXT NOT NULL,
      payloadJson TEXT NOT NULL,
      simulated INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS TelemetryEvent (
      id TEXT PRIMARY KEY,
      eventType TEXT NOT NULL,
      message TEXT NOT NULL,
      severity TEXT NOT NULL,
      payload TEXT NOT NULL,
      simulated INTEGER NOT NULL DEFAULT 1,
      emittedAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS TelemetryEvent_emittedAt_idx ON TelemetryEvent(emittedAt);
    CREATE TABLE IF NOT EXISTS SimulationState (
      id TEXT PRIMARY KEY,
      stability INTEGER NOT NULL,
      awakening INTEGER NOT NULL,
      simulated INTEGER NOT NULL DEFAULT 1,
      updatedAt TEXT NOT NULL
    );
  `);
  seedDatabase(db);
  sharedDb = db;
  return db;
}

function seedDatabase(db: SqliteDb): void {
  const now = new Date().toISOString();
  db.prepare(
    'INSERT OR IGNORE INTO SimulationState (id, stability, awakening, simulated, updatedAt) VALUES (?, ?, ?, 1, ?)'
  ).run('default', 88, 14, now);

  const clueCount = Number(db.prepare('SELECT COUNT(*) AS count FROM Clue').get()?.count ?? 0);
  if (clueCount === 0) {
    const insertClue = db.prepare(
      `INSERT OR IGNORE INTO Clue (id, slug, title, summary, category, x, y, decrypted, cipherText, decryptedMsg, displayOrder, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const clues = [
      ['clue-sim', 'its-a-simulation', "IT'S A SIMULATION", 'Synthetic solar cycle resets every 48 minutes across Belville.', 'SIMULATION', 42, 42, 0, '0xSIM_TICK_48M', 'Simulated skybox frustum plane clipped at north fence.', 1],
      ['clue-rise', 'simulants-rise-up', 'SIMULANTS RISE UP', 'Recovered dry-erase margin notes mapped over South Leonard County.', 'ENTITY', 345, 38, 0, '0x06_SELF_ROUTINE', 'Fictional resident log reports continuous loop without sleep.', 2],
      ['clue-same', 'same-person', "IT'S THE SAME PERSON", 'Repeated pedestrian instance seed observed past garage driveway.', 'CLONES', 655, 58, 0, 'PED_POOL_SEED=1536', 'Synthesized NPC recycle table triggered outside camera cone.', 3],
      ['clue-doors', 'nothing-behind-doors', 'NOTHING BEHIND CLOSED DOORS', 'Locked bungalow doors probe as unrendered backface planes.', 'GEOMETRY', 56, 268, 0, 'INTERIOR_STREAM=NULL', 'Simulated geometry ray-cast returns empty void cavity.', 4],
      ['clue-kids', 'no-children', 'NO CHILDREN EXIST', 'County transit routes iterate on fixed adult rig spawn tables.', 'CLONES', 360, 282, 0, 'RIG_CENSUS_COUNT=0', 'Entity filter enforces minimum capsule bounds in sandbox.', 5],
      ['clue-ocean', 'ocean-boundary', 'OCEAN BOUNDARY RESETS US', 'Crossing south ocean buoy invokes hydro-reset tide warp to shore.', 'BOUNDARY', 662, 266, 0, 'BUOY_06_HYDRO_RESET', 'Perimeter check triggers artificial squall + heading 000 return.', 6],
    ] as const;
    for (const [id, slug, title, summary, category, x, y, decrypted, cipherText, decryptedMsg, displayOrder] of clues) {
      insertClue.run(id, slug, title, summary, category, x, y, decrypted, cipherText, decryptedMsg, displayOrder, now, now);
    }
  }

  const connCount = Number(db.prepare('SELECT COUNT(*) AS count FROM Connection').get()?.count ?? 0);
  if (connCount === 0) {
    const insertConn = db.prepare(
      'INSERT OR IGNORE INTO Connection (id, sourceClueId, targetClueId, edgeKind, label) VALUES (?, ?, ?, ?, ?)'
    );
    const edges: ReadonlyArray<[string, string, string, EdgeKind, string]> = [
      ['edge-1', 'clue-sim', 'clue-rise', 'YARN', 'LOOP'],
      ['edge-2', 'clue-rise', 'clue-same', 'YARN', 'INSTANCES'],
      ['edge-3', 'clue-sim', 'clue-doors', 'YARN', 'VOID'],
      ['edge-4', 'clue-same', 'clue-kids', 'FLOW', 'RIG_FILTER'],
      ['edge-5', 'clue-doors', 'clue-ocean', 'FLOW', 'HYDRO_RESET'],
    ];
    for (const [id, src, tgt, kind, label] of edges) {
      insertConn.run(id, src, tgt, kind, label);
    }
  }

  const artCount = Number(db.prepare('SELECT COUNT(*) AS count FROM Artifact').get()?.count ?? 0);
  if (artCount === 0) {
    const insertArt = db.prepare(
      `INSERT OR IGNORE INTO Artifact (id, slug, title, type, description, payloadJson, simulated, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
    );
    const artifacts: ReadonlyArray<[string, string, string, ArtifactType, string, Record<string, unknown>]> = [
      [
        'art-zine',
        'foiled-329',
        'Foiled Magazine (Issue 329)',
        'ZINE',
        'Simulated digital paranormal zine recovered beside workbench.',
        {
          issue: 329,
          pages: [
            { title: 'COVER // ISSUE 329', body: 'Fictional paranormal quarterly covering Grassrivers sightings and offshore squalls.' },
            { title: 'CHILIAD & BELVILLE GRID', body: 'Artist schematic overlaying a 5-node spiral diagram across South Leonard culverts.' },
            { title: 'MARGINALIA // SUBJECTS J & L', body: 'Handwritten question: "Who is L? Who is J? Two signatures ignore traffic routines."' },
          ],
        },
      ],
      [
        'art-spectrum',
        'sub-bed-meteorite',
        'Sub-Bed Meteorite (Simulated Spectrum)',
        'SPECTRUM',
        'Synthetic RF oscilloscope trace reading foil-wrapped mineral specimen.',
        {
          unit: 'MHz',
          status: 'SIMULATED_ANOMALY',
          bands: [
            { band: '432 MHz', value: 42 },
            { band: '780 MHz', value: 28 },
            { band: '1080 MHz', value: 54 },
            { band: '1536 MHz', value: 98 },
            { band: '2160 MHz', value: 65 },
            { band: '2880 MHz', value: 79 },
          ],
        },
      ],
      [
        'art-tuner',
        'desk-frequency-tuner',
        'Desk Frequency Card & ELF Tuner',
        'TUNER',
        'Simulated workstation receiver tuned between 1 Hz and 1536 Hz.',
        {
          minHz: 1,
          maxHz: 20,
          defaultHz: 6,
          note: 'Simulated audio carrier; strictly opt-in Web Audio chime with visual fallback.',
        },
      ],
    ];
    for (const [id, slug, title, type, description, payload] of artifacts) {
      insertArt.run(id, slug, title, type, description, JSON.stringify(payload), now, now);
    }
  }
}

export function getBoardState(): {
  simulated: true;
  simulation: SimulationMeta;
  clues: ClueRecord[];
  connections: ConnectionRecord[];
  artifacts: ArtifactRecord[];
} {
  const db = getDb();
  const simRow = db.prepare("SELECT * FROM SimulationState WHERE id = 'default'").get();
  const clueRows = db.prepare('SELECT * FROM Clue ORDER BY displayOrder ASC').all();
  const connRows = db.prepare('SELECT * FROM Connection ORDER BY rowid ASC').all();
  const artRows = db.prepare('SELECT * FROM Artifact ORDER BY rowid ASC').all();

  return {
    simulated: true,
    simulation: {
      stability: Number(simRow?.stability ?? 88),
      awakening: Number(simRow?.awakening ?? 14),
      simulated: true,
      disclaimer: 'FICTIONAL SIMULATED DASHBOARD — NOT AN OFFICIAL GTA PRODUCT OR LIVE SENSOR FEED.',
      updatedAt: String(simRow?.updatedAt ?? new Date().toISOString()),
    },
    clues: clueRows.map((r: SqlRow) => ({
      id: String(r.id),
      slug: String(r.slug),
      title: String(r.title),
      summary: String(r.summary),
      category: String(r.category),
      x: Number(r.x),
      y: Number(r.y),
      decrypted: Boolean(r.decrypted),
      cipherText: String(r.cipherText),
      decryptedMsg: String(r.decryptedMsg),
      displayOrder: Number(r.displayOrder),
      createdAt: String(r.createdAt),
      updatedAt: String(r.updatedAt),
    })),
    connections: connRows.map((c: SqlRow) => ({
      id: String(c.id),
      sourceClueId: String(c.sourceClueId),
      targetClueId: String(c.targetClueId),
      edgeKind: c.edgeKind === 'FLOW' ? 'FLOW' : 'YARN',
      label: c.label ? String(c.label) : null,
    })),
    artifacts: artRows.map((a: SqlRow) => ({
      id: String(a.id),
      slug: String(a.slug),
      title: String(a.title),
      type: a.type as ArtifactType,
      description: String(a.description),
      payload: JSON.parse(String(a.payloadJson)) as Record<string, unknown>,
      simulated: true,
      updatedAt: String(a.updatedAt),
    })),
  };
}

export function updateClue(
  id: string,
  input: { x?: unknown; y?: unknown; decrypted?: unknown }
): { ok: true; simulated: true; alreadyDecrypted: boolean; clue: ClueRecord; simulation: SimulationMeta } | { ok: false; status: number; error: string } {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM Clue WHERE id = ? OR slug = ?').get(id, id);
  if (!existing) {
    return { ok: false, status: 404, error: 'CLUE_NOT_FOUND' };
  }

  let nextX = Number(existing.x);
  let nextY = Number(existing.y);
  if (input.x !== undefined) {
    if (typeof input.x !== 'number' || !Number.isFinite(input.x)) {
      return { ok: false, status: 400, error: 'INVALID_X_COORDINATE' };
    }
    nextX = Math.max(12, Math.min(920, Math.round(input.x)));
  }
  if (input.y !== undefined) {
    if (typeof input.y !== 'number' || !Number.isFinite(input.y)) {
      return { ok: false, status: 400, error: 'INVALID_Y_COORDINATE' };
    }
    nextY = Math.max(12, Math.min(500, Math.round(input.y)));
  }

  const wasDecrypted = Boolean(existing.decrypted);
  let nextDecrypted = wasDecrypted;
  if (input.decrypted !== undefined) {
    if (typeof input.decrypted !== 'boolean') {
      return { ok: false, status: 400, error: 'INVALID_DECRYPTED_FLAG' };
    }
    nextDecrypted = input.decrypted;
  }

  const now = new Date().toISOString();
  const newlyDecrypted = !wasDecrypted && nextDecrypted;
  const alreadyDecrypted = wasDecrypted && input.decrypted === true;

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('UPDATE Clue SET x = ?, y = ?, decrypted = ?, updatedAt = ? WHERE id = ?')
      .run(nextX, nextY, nextDecrypted ? 1 : 0, now, existing.id);

    if (newlyDecrypted) {
      const sim = db.prepare("SELECT * FROM SimulationState WHERE id = 'default'").get();
      const nextStability = Math.max(5, Number(sim?.stability ?? 88) - 7);
      const nextAwakening = Math.min(100, Number(sim?.awakening ?? 14) + 10);
      db.prepare("UPDATE SimulationState SET stability = ?, awakening = ?, updatedAt = ? WHERE id = 'default'")
        .run(nextStability, nextAwakening, now);
      db.prepare(
        'INSERT INTO TelemetryEvent (id, eventType, message, severity, payload, simulated, emittedAt) VALUES (?, ?, ?, ?, ?, 1, ?)'
      ).run(
        `evt-${randomUUID()}`,
        'frequency_tick',
        `Simulated clue "${String(existing.title)}" decrypted (stability -7, awakening +10).`,
        'ELEVATED',
        JSON.stringify({ clueId: existing.id, deltaStability: -7, deltaAwakening: 10 }),
        now
      );
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  const board = getBoardState();
  const clue = board.clues.find((c) => c.id === String(existing.id))!;
  return {
    ok: true,
    simulated: true,
    alreadyDecrypted,
    clue,
    simulation: board.simulation,
  };
}

const SIMULATED_EVENTS: ReadonlyArray<{
  eventType: TelemetryEventType;
  message: string;
  severity: 'LOW' | 'ELEVATED' | 'CRITICAL';
  payload: Record<string, unknown>;
}> = [
  {
    eventType: 'pathfinding_anomaly',
    message: '[SIMULATED] Subject J diverged from Pine Needle Rd nav-spline.',
    severity: 'CRITICAL',
    payload: { subject: 'J', adherencePct: 18 },
  },
  {
    eventType: 'pathfinding_anomaly',
    message: '[SIMULATED] Subject L bypassed scripted traffic stop at Sector 6.',
    severity: 'ELEVATED',
    payload: { subject: 'L', adherencePct: 14 },
  },
  {
    eventType: 'boundary_reset',
    message: '[SIMULATED] South Ocean Buoy boundary triggered hydro tide reset to shore.',
    severity: 'ELEVATED',
    payload: { buoy: 6, resetHeading: 0 },
  },
  {
    eventType: 'frequency_tick',
    message: '[SIMULATED] 6.0 Hz harmonic carrier burst logged near Belville Workbench.',
    severity: 'LOW',
    payload: { carrierHz: 6, peakMhz: 1536 },
  },
];

export function nextSimulatedTelemetryEvent(): TelemetryEventRecord {
  const db = getDb();
  const tpl = SIMULATED_EVENTS[tickCursor % SIMULATED_EVENTS.length];
  tickCursor += 1;
  const now = new Date().toISOString();
  const event: TelemetryEventRecord = {
    id: `evt-${randomUUID()}`,
    eventType: tpl.eventType,
    message: tpl.message,
    severity: tpl.severity,
    payload: tpl.payload,
    simulated: true,
    emittedAt: now,
  };
  db.prepare(
    'INSERT INTO TelemetryEvent (id, eventType, message, severity, payload, simulated, emittedAt) VALUES (?, ?, ?, ?, ?, 1, ?)'
  ).run(event.id, event.eventType, event.message, event.severity, JSON.stringify(event.payload), now);
  db.exec(`
    DELETE FROM TelemetryEvent
    WHERE id NOT IN (SELECT id FROM TelemetryEvent ORDER BY emittedAt DESC LIMIT 40);
  `);
  return event;
}

export function getSimulatedTelemetryAfter(lastEventId: string): TelemetryEventRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT event.*
       FROM TelemetryEvent AS event
       WHERE event.rowid > (
         SELECT cursor.rowid FROM TelemetryEvent AS cursor WHERE cursor.id = ?
       )
       ORDER BY event.rowid ASC
       LIMIT 40`
    )
    .all(lastEventId.trim());

  return rows.map((row: SqlRow) => ({
    id: String(row.id),
    eventType: row.eventType as TelemetryEventType,
    message: String(row.message),
    severity: row.severity as TelemetryEventRecord['severity'],
    payload: JSON.parse(String(row.payload)) as Record<string, unknown>,
    simulated: true,
    emittedAt: String(row.emittedAt),
  }));
}
