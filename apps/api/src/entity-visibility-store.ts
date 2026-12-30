import { openDatabase, type SqliteDb } from './sqlite.js';
import type { EntityVisibility } from './entity-visibility.js';

/*
 * Durable visibility overrides.
 *
 * The declaration in entity-visibility.ts stays the default. This store keeps
 * only the operator's changes, so a reset restores the declared body exactly.
 * A row is a view preference; it verifies nothing and executes nothing.
 */

export type EntityVisibilityOverrides = Partial<Record<string, EntityVisibility>>;

export class EntityVisibilityStore {
  private readonly db: SqliteDb;

  constructor(path = ':memory:') {
    this.db = openDatabase(path);
    this.db.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS "EntityVisibility" (
        id TEXT PRIMARY KEY,
        visibility TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
  }

  overrides(): EntityVisibilityOverrides {
    const rows = this.db
      .prepare('SELECT id, visibility FROM "EntityVisibility"')
      .all() as Array<{ id: string; visibility: EntityVisibility }>;
    return Object.fromEntries(rows.map((row) => [row.id, row.visibility]));
  }

  set(id: string, visibility: EntityVisibility, now = new Date().toISOString()): void {
    this.db
      .prepare(
        `INSERT INTO "EntityVisibility" (id, visibility, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET visibility = excluded.visibility, updated_at = excluded.updated_at`,
      )
      .run(id, visibility, now);
  }

  reset(): void {
    this.db.exec('DELETE FROM "EntityVisibility"');
  }

  close(): void {
    this.db.close?.();
  }
}
