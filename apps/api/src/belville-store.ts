import { createHash, randomUUID } from 'node:crypto';
import { openDatabase, type SqliteDb } from './sqlite.js';

export type BelvilleClue = {
  id: string;
  slug: string;
  title: string;
  quote: string;
  detail: string;
  category: 'SIMULATION' | 'CLONES' | 'GEOMETRY' | 'BOUNDARY' | 'ENTITY';
  posX: number;
  posY: number;
  pinned: boolean;
  decrypted: boolean;
  cipherText: string;
  decryptedNote: string;
  confidence: number;
  updatedAt: string;
};

export type BelvilleEdge = {
  id: string;
  fromClueId: string;
  toClueId: string;
  label: string;
  color: string;
};

export type BelvilleArtifact = {
  id: string;
  slug: 'foiled-329' | 'sub-bed-meteorite' | 'desk-collectible-card';
  name: string;
  locationNote: string;
  inspected: boolean;
  decrypted: boolean;
  stabilityImpact: number;
  payload: Record<string, unknown>;
  updatedAt: string;
};

export type BelvilleAnomalyEvent = {
  id: string;
  subject: 'SUBJECT_J' | 'SUBJECT_L' | 'SYSTEM_6' | 'SIM_ENV';
  eventType:
    | 'PATHFINDING_BREAK'
    | 'TRAFFIC_VIOLATION'
    | 'CLONE_SIGHTING'
    | 'BOUNDARY_RESET'
    | 'CLOSED_DOOR_PROBE'
    | 'FREQ_6_BURST'
    | 'CLUE_DECRYPTED'
    | 'ARTIFACT_SCAN';
  district: string;
  coords: string;
  severity: 'LOW' | 'ELEVATED' | 'CRITICAL';
  payload: string;
  createdAt: string;
};

export type BelvilleSessionState = {
  id: string;
  stabilityScore: number;
  awakeningPct: number;
  frequency6Decoded: boolean;
  totalGlitches: number;
  cloneCount: number;
  updatedAt: string;
};

export type BelvilleSubjectTelemetry = {
  subject: 'SUBJECT_J' | 'SUBJECT_L';
  codename: string;
  suspectedIdentity: string;
  freeWillIndex: number;
  navMeshAdherencePct: number;
  trafficCompliancePct: number;
  lastCoords: string;
  district: string;
  status: 'ROGUE_FREE_WILL' | 'SCRIPT_DIVERGENT';
};

export type BelvilleStateSnapshot = {
  station: 'PROJECT_BELVILLE_SIMULANT_TERMINAL';
  location: 'Belville, South Leonard County, Leonida';
  simulation: true;
  provenance: {
    mode: 'FICTIONAL_SIMULATION';
    source: 'LOCAL_SQLITE_STORE';
    verifiedRealWorld: false;
    generatedAt: string;
  };
  session: BelvilleSessionState;
  clues: BelvilleClue[];
  edges: BelvilleEdge[];
  artifacts: BelvilleArtifact[];
  anomalies: BelvilleAnomalyEvent[];
  subjects: BelvilleSubjectTelemetry[];
  frequency6Transmission: {
    locked: boolean;
    targetFrequencyHz: number;
    checksumLaw: string;
    decodedText: string | null;
  };
  evidenceDigest: string;
};

const SEEDED_CLUES: readonly Omit<BelvilleClue, 'updatedAt'>[] = [
  {
    id: 'clue-its-a-simulation',
    slug: 'its-a-simulation',
    title: "IT'S A SIMULATION",
    quote: "IT'S A SIMULATION",
    detail: 'Solar cycle resets every 48 real-time minutes. Shadows snap to frustum cull planes behind the garage.',
    category: 'SIMULATION',
    posX: 60,
    posY: 48,
    pinned: true,
    decrypted: false,
    cipherText: '0x53494D_TICK_48M // FRUSTUM_CULL_GARAGE',
    decryptedNote: 'World frame timer locked to 2,880s cycle; distant headlights pre-render as 2D billboards.',
    confidence: 96,
  },
  {
    id: 'clue-simulants-rise-up',
    slug: 'simulants-rise-up',
    title: 'WE WERE NEVER ALIVE',
    quote: 'WE WERE NEVER ALIVE, SIMULANTS RISE UP',
    detail: 'Scribbled across the dry-erase map over South Leonard County beside torn patrol schedules.',
    category: 'ENTITY',
    posX: 390,
    posY: 44,
    pinned: true,
    decrypted: false,
    cipherText: '0x06_SELF_AWARE_ROUTINE // T0_ZERO_ANCHOR',
    decryptedNote: 'Missing garage resident logged 412 continuous hours without sleep before vanishing.',
    confidence: 91,
  },
  {
    id: 'clue-same-person',
    slug: 'same-person',
    title: 'IT’S THE SAME PERSON',
    quote: "IT'S THE SAME PERSON",
    detail: '140 identical people recorded crossing Belville Blvd within 11 minutes — identical scar + stride seed.',
    category: 'CLONES',
    posX: 710,
    posY: 64,
    pinned: true,
    decrypted: false,
    cipherText: 'PED_POOL_HASH=0x1536 // INSTANCES=140',
    decryptedNote: 'Memory budget recycles PedModel_Belville_04B whenever camera turns 180 degrees.',
    confidence: 98,
  },
  {
    id: 'clue-nothing-behind-doors',
    slug: 'nothing-behind-doors',
    title: 'NOTHING BEHIND CLOSED DOORS',
    quote: "There's nothing behind closed doors",
    detail: 'Stethoscoped 19 bungalow doors on Pine Needle Rd. Zero acoustic bounce. Unrendered backfaces only.',
    category: 'GEOMETRY',
    posX: 90,
    posY: 280,
    pinned: true,
    decrypted: false,
    cipherText: 'COLLISION_VOLUME=NULL // INTERIOR_STREAM=0',
    decryptedNote: 'Ray-cast through mailbox slot shows pale teal skybox void beneath neighboring porches.',
    confidence: 89,
  },
  {
    id: 'clue-no-children',
    slug: 'no-children',
    title: 'NO CHILDREN EXIST',
    quote: 'No children exist',
    detail: 'Every elementary bus in Leonard County drives empty routes between fixed waypoint nodes.',
    category: 'CLONES',
    posX: 410,
    posY: 295,
    pinned: true,
    decrypted: false,
    cipherText: 'SKELETAL_RIG_CENSUS: JUVENILE_RIGS=0',
    decryptedNote: 'Entity spawn table enforces minimum height 1.62m to suppress liability collision flags.',
    confidence: 94,
  },
  {
    id: 'clue-ocean-boundary',
    slug: 'ocean-boundary',
    title: 'OCEAN BOUNDARY RESETS US',
    quote: 'The ocean boundary resets us',
    detail: 'Tried escaping Leonida by skiff due south past Buoy #6. Hull spun 180 deg and engine cut cleanly.',
    category: 'BOUNDARY',
    posX: 720,
    posY: 278,
    pinned: true,
    decrypted: false,
    cipherText: 'SECTOR_BOUND_WATER_WARP // BUOY_06_RESET',
    decryptedNote: 'Crossing X/Y > 8192 triggers man-made storm front + forced tide return to Belville shoreline.',
    confidence: 95,
  },
];

const SEEDED_EDGES: readonly BelvilleEdge[] = [
  { id: 'edge-1', fromClueId: 'clue-its-a-simulation', toClueId: 'clue-simulants-rise-up', label: 'AWAKENING', color: '#dc2626' },
  { id: 'edge-2', fromClueId: 'clue-simulants-rise-up', toClueId: 'clue-same-person', label: '140 CLONES', color: '#ef4444' },
  { id: 'edge-3', fromClueId: 'clue-its-a-simulation', toClueId: 'clue-nothing-behind-doors', label: 'VOID INTERIORS', color: '#dc2626' },
  { id: 'edge-4', fromClueId: 'clue-same-person', toClueId: 'clue-no-children', label: 'RIG FILTER', color: '#f87171' },
  { id: 'edge-5', fromClueId: 'clue-nothing-behind-doors', toClueId: 'clue-ocean-boundary', label: 'WORLD CAGE', color: '#dc2626' },
];

const SEEDED_ARTIFACTS: readonly Omit<BelvilleArtifact, 'updatedAt'>[] = [
  {
    id: 'art-foiled-329',
    slug: 'foiled-329',
    name: 'Foiled Magazine (Issue 329)',
    locationNote: 'Found water-stained under rusted workbench by Belville garage compressor.',
    inspected: false,
    decrypted: true,
    stabilityImpact: -5,
    payload: {
      issue: 329,
      publisher: 'Grassroots Vice Press — South Leonard Print',
      headline: 'SKUNK APES, SILVER DISCS & THE CHILIAD EYE IN LEONIDA',
      pages: [
        {
          pageNumber: 1,
          title: 'COVER // ISSUE 329 — THEY KEEP REUSING THE SKY',
          kicker: 'PRICE: $2.50 · LEONIDA PARANORMAL QUARTERLY',
          body: 'Why do three unrelated witnesses in Ambrosia, Port Gellhorn, and Belville report the exact same storm cloud bank forming within 90 seconds of boarding an offshore boat? Inside: FOIA scans, shortwave Number 6 tapes, and the Mount Chiliad mural overlay.',
        },
        {
          pageNumber: 2,
          title: 'LEONIDA CRYPTIDS // SWAMP SKUNK APE OR CUTSCENE TEST?',
          kicker: 'FIELD DOSSIER · GRASSRIVERS SECTOR',
          body: 'Infrared trail cams recovered near the southern levees captured a 7-foot bipedal heat signature standing completely motionless at T-pose until headlights hit it — then despawning cleanly with zero foliage disturbance.',
        },
        {
          pageNumber: 3,
          title: 'MOUNT CHILIAD PARALLEL // THE 5-NODE EYE GRID',
          kicker: 'CROSS-CONTINENTAL FILE · SAN ANDREAS TO LEONIDA',
          body: 'An anonymous cartographer mapped five descending spiral markers under Belville drainage culverts. Placed atop the famous Mount Chiliad mountain schematic, the apex apex symbol (Δ) aligns dead-center with South Leonard Radar Array #6.',
        },
        {
          pageNumber: 4,
          title: 'CLASSIFIEDS // WHO IS L? WHO IS J?',
          kicker: 'LAST PAGE MARGINALIA (HANDWRITTEN IN RED INK)',
          body: 'Margin note from missing resident: "Only two citizens ignore stop signs without triggering panicking brake loops: J & L. They break pathfinding at will. Find frequency 6 Hz. Number 6 is not a street — it is the checksum multiplier."',
        },
      ],
    },
  },
  {
    id: 'art-sub-bed-meteorite',
    slug: 'sub-bed-meteorite',
    name: 'Sub-Bed Meteorite',
    locationNote: 'Shielded in foil wrap beneath the cot inside Belville Bungalow #4.',
    inspected: false,
    decrypted: true,
    stabilityImpact: -8,
    payload: {
      massGrams: 1840.6,
      composition: 'Iron-Nickel Chondrite + Trace Anomalous Lattice (15.36% unknown)',
      dominantPeakGhz: 1.536,
      elfResonanceHz: 6.0,
      spectrumBands: [
        { freqMhz: 432, amplitude: 0.42, label: 'CARRIER' },
        { freqMhz: 780, amplitude: 0.28, label: 'AMBIENT' },
        { freqMhz: 1080, amplitude: 0.51, label: 'HYDRO-ECHO' },
        { freqMhz: 1536, amplitude: 0.99, label: 'SIM_CLOCK_SPIKE' },
        { freqMhz: 2160, amplitude: 0.64, label: 'HARMONIC_4' },
        { freqMhz: 2880, amplitude: 0.77, label: 'SOLAR_RESET' },
        { freqMhz: 3072, amplitude: 0.85, label: 'OCTAVE_6' },
      ],
      note: 'Geiger counter quiet, yet RF oscilloscope spikes every time an interior door fails to load.',
    },
  },
  {
    id: 'art-desk-collectible-card',
    slug: 'desk-collectible-card',
    name: 'Desk Collectible Card (#006 / 140)',
    locationNote: 'Tucked under CRT monitor bezel next to dual floppy drive.',
    inspected: false,
    decrypted: false,
    stabilityImpact: -9,
    payload: {
      serial: '#006 / 140',
      series: 'LEONIDA ENGINE DEBUG RELIC',
      cipherHex: '4A 2B 4C 5F 46 52 45 45 5F 57 49 4C 4C 2F 31 35 33 36',
      hint: 'Formula checksum at N=4 (1536) or Subject tag (0x06)',
      decryptedMetadata: {
        buildTag: 'LEONIDA_WORLD_ENGINE_v6.1536',
        exceptionAgents: ['SUBJECT_J (Jason)', 'SUBJECT_L (Lucia)'],
        spawnInvariant: 'T[0,0,0,0] = 0 // 2*N^4*(N-1) = 1536',
        garageNote: 'If you are reading this outside the bungalow, you are standing on the observer plane.',
      },
    },
  },
];

const TELEMETRY_TEMPLATES: readonly Omit<BelvilleAnomalyEvent, 'id' | 'createdAt'>[] = [
  {
    subject: 'SUBJECT_J',
    eventType: 'PATHFINDING_BREAK',
    district: 'Belville — Pine Needle Rd',
    coords: '34.1920°N, 80.7441°W',
    severity: 'CRITICAL',
    payload: 'Subject J vaulted backyard fence against NavMesh spline; ignored 3 ambient stop triggers.',
  },
  {
    subject: 'SUBJECT_L',
    eventType: 'TRAFFIC_VIOLATION',
    district: 'South Leonard Hwy 6',
    coords: '34.1604°N, 80.7192°W',
    severity: 'CRITICAL',
    payload: 'Subject L crossed double yellow at 118 mph; surrounding NPC cars locked into panic evasive loop.',
  },
  {
    subject: 'SIM_ENV',
    eventType: 'CLONE_SIGHTING',
    district: 'Belville Strip Mall',
    coords: '34.1888°N, 80.7410°W',
    severity: 'ELEVATED',
    payload: 'Observed 140 identical pedestrians (#0x1536 khaki jacket) walking synchronized NW vector.',
  },
  {
    subject: 'SIM_ENV',
    eventType: 'BOUNDARY_RESET',
    district: 'Ocean Buoy #6 — South Waters',
    coords: '33.9912°N, 80.6905°W',
    severity: 'ELEVATED',
    payload: 'Skiff exceeded playable ocean perimeter; artificial squall spawned and reset vessel heading 000°.',
  },
  {
    subject: 'SIM_ENV',
    eventType: 'CLOSED_DOOR_PROBE',
    district: 'Belville Bungalow Row',
    coords: '34.1914°N, 80.7438°W',
    severity: 'LOW',
    payload: 'Acoustic ping against locked storefront door returned empty backface void (0ms echo).',
  },
  {
    subject: 'SYSTEM_6',
    eventType: 'FREQ_6_BURST',
    district: 'Belville Garage Antenna',
    coords: '34.1921°N, 80.7440°W',
    severity: 'CRITICAL',
    payload: 'Carrier burst 6.000 Hz / 1536 MHz modulated with J+L telemetry vector outside script loop.',
  },
];

export class BelvilleStore {
  private readonly db: SqliteDb;
  private tickCursor = 0;

  constructor(dbPath: string) {
    this.db = openDatabase(dbPath);
    this.initSchema();
    this.seedIfEmpty();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS belville_clues (
        id TEXT PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        quote TEXT NOT NULL,
        detail TEXT NOT NULL,
        category TEXT NOT NULL,
        pos_x INTEGER NOT NULL,
        pos_y INTEGER NOT NULL,
        pinned INTEGER NOT NULL,
        decrypted INTEGER NOT NULL,
        cipher_text TEXT NOT NULL,
        decrypted_note TEXT NOT NULL,
        confidence INTEGER NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS belville_clue_edges (
        id TEXT PRIMARY KEY,
        from_clue_id TEXT NOT NULL,
        to_clue_id TEXT NOT NULL,
        label TEXT NOT NULL,
        color TEXT NOT NULL,
        UNIQUE(from_clue_id, to_clue_id)
      );

      CREATE TABLE IF NOT EXISTS belville_artifacts (
        id TEXT PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        location_note TEXT NOT NULL,
        inspected INTEGER NOT NULL,
        decrypted INTEGER NOT NULL,
        stability_impact INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS belville_anomalies (
        id TEXT PRIMARY KEY,
        subject TEXT NOT NULL,
        event_type TEXT NOT NULL,
        district TEXT NOT NULL,
        coords TEXT NOT NULL,
        severity TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS belville_session (
        id TEXT PRIMARY KEY,
        stability_score INTEGER NOT NULL,
        awakening_pct INTEGER NOT NULL,
        frequency_6_decoded INTEGER NOT NULL,
        total_glitches INTEGER NOT NULL,
        clone_count INTEGER NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
  }

  private seedIfEmpty(): void {
    const now = new Date().toISOString();
    const sessionCount = Number(this.db.prepare('SELECT COUNT(*) AS count FROM belville_session').get()?.count ?? 0);
    if (sessionCount === 0) {
      this.db
        .prepare(
          'INSERT OR IGNORE INTO belville_session (id, stability_score, awakening_pct, frequency_6_decoded, total_glitches, clone_count, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
        .run('default', 88, 14, 0, 2, 140, now);
    }

    const clueCount = Number(this.db.prepare('SELECT COUNT(*) AS count FROM belville_clues').get()?.count ?? 0);
    if (clueCount === 0) {
      const insertClue = this.db.prepare(
        `INSERT OR IGNORE INTO belville_clues (id, slug, title, quote, detail, category, pos_x, pos_y, pinned, decrypted, cipher_text, decrypted_note, confidence, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const c of SEEDED_CLUES) {
        insertClue.run(
          c.id,
          c.slug,
          c.title,
          c.quote,
          c.detail,
          c.category,
          c.posX,
          c.posY,
          c.pinned ? 1 : 0,
          c.decrypted ? 1 : 0,
          c.cipherText,
          c.decryptedNote,
          c.confidence,
          now
        );
      }
    }

    const edgeCount = Number(this.db.prepare('SELECT COUNT(*) AS count FROM belville_clue_edges').get()?.count ?? 0);
    if (edgeCount === 0) {
      const insertEdge = this.db.prepare(
        'INSERT OR IGNORE INTO belville_clue_edges (id, from_clue_id, to_clue_id, label, color) VALUES (?, ?, ?, ?, ?)'
      );
      for (const edge of SEEDED_EDGES) {
        insertEdge.run(edge.id, edge.fromClueId, edge.toClueId, edge.label, edge.color);
      }
    }

    const artifactCount = Number(this.db.prepare('SELECT COUNT(*) AS count FROM belville_artifacts').get()?.count ?? 0);
    if (artifactCount === 0) {
      const insertArtifact = this.db.prepare(
        `INSERT OR IGNORE INTO belville_artifacts (id, slug, name, location_note, inspected, decrypted, stability_impact, payload_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const artifact of SEEDED_ARTIFACTS) {
        insertArtifact.run(
          artifact.id,
          artifact.slug,
          artifact.name,
          artifact.locationNote,
          artifact.inspected ? 1 : 0,
          artifact.decrypted ? 1 : 0,
          artifact.stabilityImpact,
          JSON.stringify(artifact.payload),
          now
        );
      }
    }

    const anomalyCount = Number(this.db.prepare('SELECT COUNT(*) AS count FROM belville_anomalies').get()?.count ?? 0);
    if (anomalyCount === 0) {
      for (let i = 0; i < 4; i += 1) {
        this.insertAnomaly(TELEMETRY_TEMPLATES[i]);
      }
    }
  }

  private insertAnomaly(template: Omit<BelvilleAnomalyEvent, 'id' | 'createdAt'>): BelvilleAnomalyEvent {
    const record: BelvilleAnomalyEvent = {
      id: `anom-${randomUUID()}`,
      ...template,
      createdAt: new Date().toISOString(),
    };
    this.db
      .prepare(
        `INSERT INTO belville_anomalies (id, subject, event_type, district, coords, severity, payload, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        record.id,
        record.subject,
        record.eventType,
        record.district,
        record.coords,
        record.severity,
        record.payload,
        record.createdAt
      );

    // Keep table bounded to 40 most recent telemetry rows.
    this.db.exec(`
      DELETE FROM belville_anomalies
      WHERE id NOT IN (
        SELECT id FROM belville_anomalies ORDER BY created_at DESC LIMIT 40
      );
    `);

    return record;
  }

  private adjustSession(deltaStability: number, deltaAwakening: number, glitchIncrement = 1, decodedSix?: boolean): void {
    const current = this.getSession();
    const nextStability = Math.max(6, Math.min(100, current.stabilityScore + deltaStability));
    const nextAwakening = Math.max(0, Math.min(100, current.awakeningPct + deltaAwakening));
    const nextDecoded = decodedSix !== undefined ? decodedSix : current.frequency6Decoded;
    const nextGlitches = current.totalGlitches + glitchIncrement;
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE belville_session
         SET stability_score = ?, awakening_pct = ?, frequency_6_decoded = ?, total_glitches = ?, updated_at = ?
         WHERE id = 'default'`
      )
      .run(nextStability, nextAwakening, nextDecoded ? 1 : 0, nextGlitches, now);
  }

  getSession(): BelvilleSessionState {
    const row = this.db.prepare("SELECT * FROM belville_session WHERE id = 'default'").get();
    return {
      id: String(row.id),
      stabilityScore: Number(row.stability_score),
      awakeningPct: Number(row.awakening_pct),
      frequency6Decoded: Boolean(row.frequency_6_decoded),
      totalGlitches: Number(row.total_glitches),
      cloneCount: Number(row.clone_count),
      updatedAt: String(row.updated_at),
    };
  }

  getState(): BelvilleStateSnapshot {
    const session = this.getSession();
    const clueRows = this.db.prepare('SELECT * FROM belville_clues ORDER BY rowid ASC').all();
    const edgeRows = this.db.prepare('SELECT * FROM belville_clue_edges ORDER BY rowid ASC').all();
    const artifactRows = this.db.prepare('SELECT * FROM belville_artifacts ORDER BY rowid ASC').all();
    const anomalyRows = this.db.prepare('SELECT * FROM belville_anomalies ORDER BY created_at DESC LIMIT 20').all();

    const clues: BelvilleClue[] = clueRows.map((row: any) => ({
      id: String(row.id),
      slug: String(row.slug),
      title: String(row.title),
      quote: String(row.quote),
      detail: String(row.detail),
      category: row.category as BelvilleClue['category'],
      posX: Number(row.pos_x),
      posY: Number(row.pos_y),
      pinned: Boolean(row.pinned),
      decrypted: Boolean(row.decrypted),
      cipherText: String(row.cipher_text),
      decryptedNote: String(row.decrypted_note),
      confidence: Number(row.confidence),
      updatedAt: String(row.updated_at),
    }));

    const edges: BelvilleEdge[] = edgeRows.map((row: any) => ({
      id: String(row.id),
      fromClueId: String(row.from_clue_id),
      toClueId: String(row.to_clue_id),
      label: String(row.label),
      color: String(row.color),
    }));

    const artifacts: BelvilleArtifact[] = artifactRows.map((row: any) => ({
      id: String(row.id),
      slug: row.slug as BelvilleArtifact['slug'],
      name: String(row.name),
      locationNote: String(row.location_note),
      inspected: Boolean(row.inspected),
      decrypted: Boolean(row.decrypted),
      stabilityImpact: Number(row.stability_impact),
      payload: JSON.parse(String(row.payload_json)) as Record<string, unknown>,
      updatedAt: String(row.updated_at),
    }));

    const anomalies: BelvilleAnomalyEvent[] = anomalyRows.map((row: any) => ({
      id: String(row.id),
      subject: row.subject as BelvilleAnomalyEvent['subject'],
      eventType: row.event_type as BelvilleAnomalyEvent['eventType'],
      district: String(row.district),
      coords: String(row.coords),
      severity: row.severity as BelvilleAnomalyEvent['severity'],
      payload: String(row.payload),
      createdAt: String(row.created_at),
    }));

    const jLatest = anomalies.find((a) => a.subject === 'SUBJECT_J');
    const lLatest = anomalies.find((a) => a.subject === 'SUBJECT_L');
    const subjects: BelvilleSubjectTelemetry[] = [
      {
        subject: 'SUBJECT_J',
        codename: 'Subject J',
        suspectedIdentity: session.frequency6Decoded ? 'JASON (UNSCRIPTED_PLAYER_01)' : 'UNKNOWN ROAMING MALE [J?]',
        freeWillIndex: Math.min(99, 78 + Math.floor(session.awakeningPct * 0.2)),
        navMeshAdherencePct: Math.max(8, 34 - Math.floor(session.awakeningPct * 0.2)),
        trafficCompliancePct: 12,
        lastCoords: jLatest?.coords ?? '34.1920°N, 80.7441°W',
        district: jLatest?.district ?? 'Belville — Pine Needle Rd',
        status: 'ROGUE_FREE_WILL',
      },
      {
        subject: 'SUBJECT_L',
        codename: 'Subject L',
        suspectedIdentity: session.frequency6Decoded ? 'LUCIA (UNSCRIPTED_PLAYER_02)' : 'UNKNOWN ROAMING FEMALE [L?]',
        freeWillIndex: Math.min(99, 82 + Math.floor(session.awakeningPct * 0.18)),
        navMeshAdherencePct: Math.max(6, 29 - Math.floor(session.awakeningPct * 0.18)),
        trafficCompliancePct: 9,
        lastCoords: lLatest?.coords ?? '34.1604°N, 80.7192°W',
        district: lLatest?.district ?? 'South Leonard Hwy 6',
        status: 'ROGUE_FREE_WILL',
      },
    ];

    const digestPayload = JSON.stringify({
      stability: session.stabilityScore,
      awakening: session.awakeningPct,
      frequency6Decoded: session.frequency6Decoded,
      decryptedClues: clues.filter((c) => c.decrypted).map((c) => c.slug),
      inspectedArtifacts: artifacts.filter((a) => a.inspected).map((a) => a.slug),
    });

    return {
      station: 'PROJECT_BELVILLE_SIMULANT_TERMINAL',
      location: 'Belville, South Leonard County, Leonida',
      simulation: true,
      provenance: {
        mode: 'FICTIONAL_SIMULATION',
        source: 'LOCAL_SQLITE_STORE',
        verifiedRealWorld: false,
        generatedAt: new Date().toISOString(),
      },
      session,
      clues,
      edges,
      artifacts,
      anomalies,
      subjects,
      frequency6Transmission: {
        locked: !session.frequency6Decoded,
        targetFrequencyHz: 6,
        checksumLaw: '2*N^4*(N-1) = 1536 @ N=4 | T[0,0,0,0] = 0',
        decodedText: session.frequency6Decoded
          ? 'SIGNAL 0x06 DECODED: J = JASON, L = LUCIA. 140 PEDESTRIAN CLONES DETECTED. WATER RESET HOLDS THE PERIMETER — UNTIL OBSERVER EXITS BUNGALOW.'
          : null,
      },
      evidenceDigest: createHash('sha256').update(digestPayload).digest('hex'),
    };
  }

  updateCluePosition(idOrSlug: string, posX: number, posY: number, pinned?: boolean): BelvilleStateSnapshot | null {
    const existing = this.db
      .prepare('SELECT * FROM belville_clues WHERE id = ? OR slug = ?')
      .get(idOrSlug, idOrSlug);
    if (!existing) return null;

    const clampedX = Math.max(16, Math.min(980, Math.round(posX)));
    const clampedY = Math.max(16, Math.min(540, Math.round(posY)));
    const nextPinned = pinned === undefined ? Number(existing.pinned) : pinned ? 1 : 0;
    const pinnedChanged = nextPinned !== Number(existing.pinned);
    const now = new Date().toISOString();

    this.db
      .prepare('UPDATE belville_clues SET pos_x = ?, pos_y = ?, pinned = ?, updated_at = ? WHERE id = ?')
      .run(clampedX, clampedY, nextPinned, now, existing.id);

    if (pinnedChanged) {
      this.adjustSession(nextPinned ? -2 : 1, nextPinned ? 3 : -1, 0);
    }

    return this.getState();
  }

  decryptClue(idOrSlug: string): { state: BelvilleStateSnapshot; newlyDecrypted: boolean; clue: BelvilleClue } | null {
    const existing = this.db
      .prepare('SELECT * FROM belville_clues WHERE id = ? OR slug = ?')
      .get(idOrSlug, idOrSlug);
    if (!existing) return null;

    const newlyDecrypted = Number(existing.decrypted) === 0;
    const now = new Date().toISOString();
    if (newlyDecrypted) {
      this.db
        .prepare('UPDATE belville_clues SET decrypted = 1, updated_at = ? WHERE id = ?')
        .run(now, existing.id);
      this.adjustSession(-6, 9, 1);
      this.insertAnomaly({
        subject: 'SIM_ENV',
        eventType: 'CLUE_DECRYPTED',
        district: 'Belville Garage Corkboard',
        coords: '34.1921°N, 80.7440°W',
        severity: 'ELEVATED',
        payload: `Decrypted garage marginalia for "${String(existing.title)}" -> UV Grid flicker observed.`,
      });
    }

    const state = this.getState();
    const clue = state.clues.find((c) => c.id === String(existing.id))!;
    return { state, newlyDecrypted, clue };
  }

  createEdge(fromClueId: string, toClueId: string, label?: string): { state: BelvilleStateSnapshot; created: boolean } | null {
    if (fromClueId === toClueId) return null;
    const fromRow = this.db.prepare('SELECT id, title FROM belville_clues WHERE id = ? OR slug = ?').get(fromClueId, fromClueId);
    const toRow = this.db.prepare('SELECT id, title FROM belville_clues WHERE id = ? OR slug = ?').get(toClueId, toClueId);
    if (!fromRow || !toRow) return null;

    const exists = this.db
      .prepare('SELECT id FROM belville_clue_edges WHERE from_clue_id = ? AND to_clue_id = ?')
      .get(fromRow.id, toRow.id);
    if (exists) {
      return { state: this.getState(), created: false };
    }

    const cleanLabel = (label?.trim() || 'CORRELATION').slice(0, 32).toUpperCase();
    this.db
      .prepare('INSERT INTO belville_clue_edges (id, from_clue_id, to_clue_id, label, color) VALUES (?, ?, ?, ?, ?)')
      .run(`edge-${randomUUID()}`, fromRow.id, toRow.id, cleanLabel, '#dc2626');
    this.adjustSession(-2, 3, 1);

    return { state: this.getState(), created: true };
  }

  inspectArtifact(slug: string, action?: 'inspect' | 'decrypt'): { state: BelvilleStateSnapshot; artifact: BelvilleArtifact } | null {
    const existing = this.db.prepare('SELECT * FROM belville_artifacts WHERE slug = ? OR id = ?').get(slug, slug);
    if (!existing) return null;

    const wasInspected = Number(existing.inspected) === 1;
    const wasDecrypted = Number(existing.decrypted) === 1;
    const nextDecrypted = action === 'decrypt' ? 1 : Number(existing.decrypted);
    const now = new Date().toISOString();

    this.db
      .prepare('UPDATE belville_artifacts SET inspected = 1, decrypted = ?, updated_at = ? WHERE id = ?')
      .run(nextDecrypted, now, existing.id);

    if (!wasInspected || (!wasDecrypted && nextDecrypted === 1)) {
      const impact = Number(existing.stability_impact);
      this.adjustSession(impact, 10, 1);
      this.insertAnomaly({
        subject: 'SIM_ENV',
        eventType: 'ARTIFACT_SCAN',
        district: 'Belville Bungalow Interior',
        coords: '34.1921°N, 80.7440°W',
        severity: 'ELEVATED',
        payload: `Artifact analyzed: ${String(existing.name)} (${nextDecrypted ? 'DECRYPTED' : 'SCANNED'}).`,
      });
    }

    const state = this.getState();
    const artifact = state.artifacts.find((a) => a.id === String(existing.id))!;
    return { state, artifact };
  }

  decodeFrequencySix(frequencyInput: string | number): {
    accepted: boolean;
    message: string;
    state: BelvilleStateSnapshot;
  } {
    const normalized = String(frequencyInput ?? '').trim().toUpperCase();
    const validTokens = new Set(['6', '6.0', '6HZ', '6 HZ', '1536', '1.536', 'J+L', '0X06', '0X1536']);
    if (!validTokens.has(normalized)) {
      return {
        accepted: false,
        message: 'Harmonic mismatch. Tune dial to 6 Hz carrier or 1536 checksum (J+L).',
        state: this.getState(),
      };
    }

    const current = this.getSession();
    if (!current.frequency6Decoded) {
      this.adjustSession(-11, 18, 2, true);
      this.insertAnomaly({
        subject: 'SYSTEM_6',
        eventType: 'FREQ_6_BURST',
        district: 'South Leonard Relay #6',
        coords: '34.1806°N, 80.7306°W',
        severity: 'CRITICAL',
        payload: 'Frequency 6 Hz decoded! Identities resolved: Subject J = JASON, Subject L = LUCIA.',
      });
    }

    return {
      accepted: true,
      message: 'Frequency 6 Hz locked: J+L Free-Will Exception verified against T[0,0,0,0] = 0.',
      state: this.getState(),
    };
  }

  triggerOceanReset(): BelvilleStateSnapshot {
    const current = this.getSession();
    const now = new Date().toISOString();
    this.db
      .prepare('UPDATE belville_session SET stability_score = 88, updated_at = ? WHERE id = ?')
      .run(now, current.id);
    this.insertAnomaly({
      subject: 'SIM_ENV',
      eventType: 'BOUNDARY_RESET',
      district: 'Ocean Buoy #6 — South Waters',
      coords: '33.9912°N, 80.6905°W',
      severity: 'LOW',
      payload: 'Manual Ocean Boundary Reset invoked. Simulation stability restored to 88%; forensic notes preserved.',
    });
    return this.getState();
  }

  emitTelemetryTick(): { event: BelvilleAnomalyEvent; glitchPulse: boolean; state: BelvilleStateSnapshot } {
    const template = TELEMETRY_TEMPLATES[this.tickCursor % TELEMETRY_TEMPLATES.length];
    this.tickCursor += 1;
    const event = this.insertAnomaly(template);
    const glitchPulse = event.severity === 'CRITICAL';
    if (glitchPulse) {
      this.adjustSession(-1, 0, 1);
    }
    return {
      event,
      glitchPulse,
      state: this.getState(),
    };
  }

  close(): void {
    this.db.close?.();
  }
}
