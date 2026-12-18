import 'reflect-metadata';
import { AppDataSource } from './data-source';

async function runMigrations() {
  console.log('Running PostgreSQL migrations...');

  try {
    await AppDataSource.initialize();
    const migrations = await AppDataSource.runMigrations();

    if (migrations.length === 0) {
      console.log('Database schema is already up to date (0 pending migrations).');
    } else {
      console.log(`Applied ${migrations.length} migration(s):`);
      for (const m of migrations) {
        console.log(`  - ${m.name}`);
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Migration failed:', message);
    process.exitCode = 1;
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

void runMigrations();
