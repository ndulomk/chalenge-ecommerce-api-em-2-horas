import { db } from '@/config/database.js';
import { logger } from '@/utils/logger.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class DatabaseLifecycle {
  private static instance: DatabaseLifecycle;
  private isConnected = false;

  private constructor() {}

  static getInstance(): DatabaseLifecycle {
    if (!DatabaseLifecycle.instance) {
      DatabaseLifecycle.instance = new DatabaseLifecycle();
    }
    return DatabaseLifecycle.instance;
  }

  async initialize(): Promise<void> {
    if (this.isConnected) {
      logger.warn('Database already initialized');
      return;
    }

    try {
      logger.info('Initializing database connection...');
      await db.connect();
      
      await this.runMigrations();
      
      this.isConnected = true;
      logger.info('Database initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize database:', error);
      throw new Error(`Database initialization failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private async runMigrations(): Promise<void> {
    try {
      logger.info('Running database migrations...');
      
      const migrationPath = path.resolve(__dirname, '..', 'db', 'schema.sql');
      console.log(migrationPath)
      if (!fs.existsSync(migrationPath)) {
        logger.warn(`Migration file not found at: ${migrationPath}`);
        return;
      }

      const migrationSQL = fs.readFileSync(migrationPath, 'utf-8');
      
      await db.runMigration(migrationSQL);
      
      logger.info('Database migrations completed successfully');
    } catch (error) {
      logger.error('Migration failed:', error);
      throw new Error(`Migration execution failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async shutdown(): Promise<void> {
    if (!this.isConnected) {
      logger.warn('Database not connected, nothing to shutdown');
      return;
    }

    try {
      logger.info('Shutting down database connection...');
      await db.disconnect();
      this.isConnected = false;
      logger.info('Database connection closed successfully');
    } catch (error) {
      logger.error('Error shutting down database:', error);
      throw new Error(`Database shutdown failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  getConnectionStatus(): boolean {
    return this.isConnected;
  }
}

export const dbLifecycle = DatabaseLifecycle.getInstance();