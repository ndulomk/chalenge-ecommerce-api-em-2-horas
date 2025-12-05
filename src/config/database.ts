import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { logger } from '@/utils/logger.js';

export type SQLiteValue = string | number | boolean | null | Buffer | Date;
export type SQLiteParams = readonly SQLiteValue[];

export interface QueryResult<T> {
  rows: T[];
  rowCount: number;
}

export interface DatabaseConnection {
  query<T = Record<string, SQLiteValue>>(
    text: string,
    params?: SQLiteParams
  ): Promise<QueryResult<T>>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  getConnection(): Database.Database;
  transaction<T>(callback: () => T): T;
  runMigration(sql: string): Promise<void>;
}

class SQLiteDatabase implements DatabaseConnection {
  private db: Database.Database | null = null;
  private readonly dbPath: string;

  constructor() {
    const envPath = process.env.SQLITE_PATH || './data/database.sqlite';
    this.dbPath = path.resolve(process.cwd(), envPath);
    
    const dbDir = path.dirname(this.dbPath);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
  }

  async connect(): Promise<void> {
    if (this.db) {
      logger.warn('Database already connected');
      return;
    }

    try {
      this.db = new Database(this.dbPath, {
        verbose: process.env.NODE_ENV === 'development' 
          ? (message?: unknown) => {
              logger.debug(`SQL: ${String(message)}`);
            }
          : undefined,
        fileMustExist: false
      });

      this.db.pragma('journal_mode = WAL');
      this.db.pragma('foreign_keys = ON');
      this.db.pragma('busy_timeout = 5000');
      this.db.pragma('synchronous = NORMAL');

      const testResult = this.db.prepare('SELECT 1 as test').get() as { test: number } | undefined;
      if (!testResult || testResult.test !== 1) {
        throw new Error('Database connection test failed');
      }

      logger.info(`Connected to SQLite database at ${this.dbPath}`);
    } catch (error) {
      this.db = null;
      logger.error('Failed to connect to SQLite database:', error);
      throw new Error(`Database connection failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async disconnect(): Promise<void> {
    if (!this.db) {
      logger.warn('Database not connected, nothing to disconnect');
      return;
    }

    try {
      this.db.close();
      this.db = null;
      logger.info('Disconnected from SQLite database');
    } catch (error) {
      logger.error('Error disconnecting from database:', error);
      throw new Error(`Database disconnect failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  getConnection(): Database.Database {
    if (!this.db) {
      throw new Error('Database not connected. Call connect() first.');
    }
    return this.db;
  }

  private ensureConnected(): Database.Database {
    if (!this.db) {
      throw new Error('Database not connected. Call connect() first.');
    }
    return this.db;
  }

  private executeStatement(
    stmt: Database.Statement,
    params?: SQLiteParams
  ): unknown[] | Database.RunResult {
    if (!params || params.length === 0) {
      return stmt.all();
    }
    return stmt.all(...params);
  }

  private executeModification(
    stmt: Database.Statement,
    params?: SQLiteParams
  ): Database.RunResult {
    if (!params || params.length === 0) {
      return stmt.run();
    }
    return stmt.run(...params);
  }

  private isQueryReturningRows(query: string): boolean {
    const normalized = query.trim().toUpperCase();
    return normalized.startsWith('SELECT') || normalized.includes('RETURNING');
  }

  async query<T = Record<string, SQLiteValue>>(
    text: string,
    params?: SQLiteParams
  ): Promise<QueryResult<T>> {
    const connection = this.ensureConnected();

    try {
      const stmt = connection.prepare(text);
      const returnsRows = this.isQueryReturningRows(text);

      if (returnsRows) {
        const rows = this.executeStatement(stmt, params) as unknown[];
        return {
          rows: rows as T[],
          rowCount: rows.length
        };
      }

      const result = this.executeModification(stmt, params);
      return {
        rows: [] as T[],
        rowCount: result.changes
      };
    } catch (error) {
      logger.error('Database query error:', {
        query: text,
        params,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new Error(`Query execution failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  transaction<T>(callback: () => T): T {
    const connection = this.ensureConnected();

    try {
      const transaction = connection.transaction(callback);
      return transaction();
    } catch (error) {
      logger.error('Transaction failed:', error);
      throw new Error(`Transaction execution failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async runMigration(sql: string): Promise<void> {
    const connection = this.ensureConnected();

    try {
      connection.exec(sql);
      logger.info('Migration executed successfully');
    } catch (error) {
      logger.error('Migration failed:', error);
      throw new Error(`Migration execution failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

export const db = new SQLiteDatabase();
export default db;