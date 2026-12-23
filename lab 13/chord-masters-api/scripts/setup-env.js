const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const envPath = path.join(rootDir, '.env');
const examplePath = path.join(rootDir, '.env.example');

if (!fs.existsSync(examplePath)) {
  console.error('Error: .env.example not found.');
  process.exit(1);
}

if (fs.existsSync(envPath)) {
  console.log('.env already exists at:', envPath);
  console.log('Update DB_PASSWORD and DB_NAME in .env if needed, then run: npm run db:check');
  process.exit(0);
}

fs.copyFileSync(examplePath, envPath);
console.log('Created .env from .env.example at:', envPath);
console.log('Next step: open .env and set DB_PASSWORD to your PostgreSQL password, then run: npm run db:check');
