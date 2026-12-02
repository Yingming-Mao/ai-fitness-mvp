import { DatabaseSync } from 'node:sqlite';
import { closeSync, openSync } from 'node:fs';

type Connection = {
  userId: string;
  fitnessUserId: string;
  email: string;
  token: string;
  expiresAt: string;
};

let database: DatabaseSync | undefined;
function db() {
  if (database) return database;
  const path = process.env.FITNESS_CONNECTION_DB;
  if (!path) throw new Error('Configure a persistent FITNESS_CONNECTION_DB.');
  closeSync(openSync(path, 'a', 0o600));
  const connection = new DatabaseSync(path);
  connection.exec(`CREATE TABLE IF NOT EXISTS connections (
    user_id TEXT PRIMARY KEY, fitness_user_id TEXT NOT NULL,
    email TEXT NOT NULL, token TEXT NOT NULL, expires_at TEXT NOT NULL
  )`);
  return (database = connection);
}

export function findConnection(userId: string) {
  return db().prepare(`SELECT user_id AS userId, fitness_user_id AS fitnessUserId,
    email, token, expires_at AS expiresAt FROM connections WHERE user_id = ?`).get(userId) as Connection | undefined;
}

export function saveConnection(row: Connection) {
  db().prepare(`INSERT INTO connections (user_id, fitness_user_id, email, token, expires_at)
    VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET
    fitness_user_id=excluded.fitness_user_id, email=excluded.email,
    token=excluded.token, expires_at=excluded.expires_at`
  ).run(row.userId, row.fitnessUserId, row.email, row.token, row.expiresAt);
}

export function deleteConnection(userId: string) {
  db().prepare('DELETE FROM connections WHERE user_id = ?').run(userId);
}
