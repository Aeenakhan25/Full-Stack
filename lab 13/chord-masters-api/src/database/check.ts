import 'reflect-metadata';
import { AppDataSource } from './data-source';

async function checkDatabase() {
  const host = process.env.DB_HOST || 'localhost';
  const port = process.env.DB_PORT || '5432';
  const dbName = process.env.DB_NAME || 'chordmasters';
  const user = process.env.DB_USER || 'postgres';

  console.log(`Checking PostgreSQL connection to ${user}@${host}:${port}/${dbName}...`);

  try {
    await AppDataSource.initialize();
    const [info] = await AppDataSource.query(
      'SELECT current_database() AS database, current_user AS user, version() AS version',
    );
    console.log('Connection successful!');
    console.log(`- Database: ${info.database}`);
    console.log(`- User:     ${info.user}`);
    console.log(`- Version:  ${String(info.version).split(',')[0]}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Database connection failed:', message);
    console.error('Checklist:');
    console.error('  1. Ensure PostgreSQL service is running.');
    console.error(`  2. Ensure database "${dbName}" exists in pgAdmin.`);
    console.error('  3. Verify DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME in .env.');
    process.exitCode = 1;
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

void checkDatabase();
