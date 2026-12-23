#!/bin/sh
set -e

echo "Running PostgreSQL migrations..."
node dist/database/migrate.js

echo "Seeding PostgreSQL database (if empty)..."
node dist/database/seed.js

echo "Starting Chord Masters API & React Storefront..."
exec node dist/main.js
