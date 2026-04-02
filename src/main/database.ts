import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { app } from "electron";
import path from "path";
import fs from "fs";
import * as schema from "@shared/schema";

let db: ReturnType<typeof drizzle>;
let sqlite: Database.Database;

export function initDatabase(): ReturnType<typeof drizzle> {
  if (db) return db;

  const dbDir = app.getPath("userData");
  const dbPath = path.join(dbDir, "aluguel-notas.db");

  sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = DELETE");
  sqlite.pragma("synchronous = NORMAL");
  sqlite.pragma("temp_store = MEMORY");
  sqlite.pragma("cache_size = -64000");
  sqlite.pragma("busy_timeout = 3000");
  sqlite.pragma("foreign_keys = ON");

  db = drizzle(sqlite, { schema });

  // Create tables if they don't exist
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS collaborators (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      age INTEGER NOT NULL,
      cpf TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      cpf TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      street TEXT NOT NULL,
      number TEXT NOT NULL,
      complement TEXT,
      neighborhood TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      zip TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      note_number INTEGER NOT NULL,
      year INTEGER NOT NULL,
      type TEXT NOT NULL,
      client_id INTEGER NOT NULL REFERENCES clients(id),
      items TEXT NOT NULL,
      accessories TEXT NOT NULL,
      payment_methods TEXT NOT NULL,
      total_items REAL NOT NULL,
      total_accessories REAL NOT NULL,
      total_general REAL NOT NULL,
      collaborator_id INTEGER REFERENCES collaborators(id),
      pdf_path TEXT,
      contract_pdf_path TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY DEFAULT 1,
      company_name TEXT NOT NULL DEFAULT '',
      company_logo TEXT,
      -- Address
      company_zip TEXT NOT NULL DEFAULT '',
      company_street TEXT NOT NULL DEFAULT '',
      company_number TEXT NOT NULL DEFAULT '',
      company_complement TEXT NOT NULL DEFAULT '',
      company_neighborhood TEXT NOT NULL DEFAULT '',
      company_city TEXT NOT NULL DEFAULT '',
      company_state TEXT NOT NULL DEFAULT '',
      -- Contact
      company_instagram TEXT NOT NULL DEFAULT '',
      company_phones TEXT NOT NULL DEFAULT '[]', -- JSON array
      company_cnpj TEXT NOT NULL DEFAULT '',
      company_representative TEXT NOT NULL DEFAULT '',
      pdf_output_folder TEXT NOT NULL DEFAULT '',
      accessories_vestido TEXT NOT NULL DEFAULT '["Véu", "Tiara", "Brincos", "Colar", "Bolsa", "Luvas", "Cinto", "Broche"]',
      accessories_terno TEXT NOT NULL DEFAULT '["Gravata", "Colete", "Suspensório", "Abotoaduras", "Lenço", "Cinto", "Sapato"]',
      payment_method_options TEXT NOT NULL DEFAULT '["Pix", "Crédito", "Débito", "Dinheiro", "Transferência"]',
      note_number_sequence INTEGER NOT NULL DEFAULT 1
    );

    INSERT OR IGNORE INTO settings (id) VALUES (1);
  `);

  // Auto-migrate: add columns that may be missing from older database versions
  const noteMigrations = [
    "ALTER TABLE notes ADD COLUMN collaborator_id INTEGER REFERENCES collaborators(id)",
    "ALTER TABLE notes ADD COLUMN contract_pdf_path TEXT",
    "ALTER TABLE notes ADD COLUMN date_event TEXT",
    "ALTER TABLE notes ADD COLUMN date_prova TEXT",
    "ALTER TABLE notes ADD COLUMN date_from TEXT",
    "ALTER TABLE notes ADD COLUMN date_to TEXT",
    // backup
    "ALTER TABLE settings ADD COLUMN backup_schedule_days INTEGER DEFAULT 0",
    "ALTER TABLE settings ADD COLUMN backup_last_at TEXT",
  ];
  for (const query of noteMigrations) {
    try {
      sqlite.exec(query);
    } catch {
      /* column already exists */
    }
  }

  // Create indexes (after migrations so all columns exist)
  sqlite.exec(`
    CREATE INDEX IF NOT EXISTS idx_clients_name ON clients(name);
    CREATE INDEX IF NOT EXISTS idx_clients_cpf ON clients(cpf);
    CREATE INDEX IF NOT EXISTS idx_notes_created_at ON notes(created_at);
    CREATE INDEX IF NOT EXISTS idx_notes_client_id ON notes(client_id);
    CREATE INDEX IF NOT EXISTS idx_notes_type ON notes(type);
    CREATE INDEX IF NOT EXISTS idx_notes_collaborator_id ON notes(collaborator_id);
    CREATE INDEX IF NOT EXISTS idx_collaborators_name ON collaborators(name);
  `);

  return db;
}

export function getDb(): ReturnType<typeof drizzle> {
  if (!db) throw new Error("Database not initialized");
  return db;
}

export function getSqlite(): Database.Database {
  if (!sqlite) throw new Error("Database not initialized");
  return sqlite;
}

export function reopenDatabase(): void {
  try { sqlite?.close() } catch { /* ignore */ }
  // @ts-ignore
  db = undefined
  // @ts-ignore
  sqlite = undefined
  initDatabase()
}
