# Umbra • CS-301L

Use the examination paper as the operating agreement. This repository is an inherited application for fictional optical campaigns. All station coordinates, archive readings and observer identities are synthetic. Use a private repository and an isolated lab environment. Keep the original snapshot identifiable.

## Run on a laptop

Install Node.js 22.12 or newer in the 22 line, or Node.js 24, with npm. Run these commands in the directory containing package.json.

    npm ci
    npm run build
    npm test
    npm start

Open http://127.0.0.1:3000/ in a browser. This profile uses a local SQL.js database in umbra.sqlite. Run one local process per database file. Use separate browser sessions to operate the same campaign.

| Console | Local-only password |
| --- | --- |
| director | director-local |
| observer | observer-local |
| analyst | analyst-local |

Enter a short lowercase campaign name and choose Open. Select sites or run Optimise. Save the plan and lock the saved selection. Use Observe from an observer session and Reconstruct from an analyst session. Sign back in after restarting the local service. Use a new campaign name for a fresh run.

Run these checks from another terminal while the server is active.

    npm run smoke
    npm run field
    npm run load

The field command prints the campaign identifier. Use it in the browser or locate the corresponding JSON in exports. Supply the actual filename to the replay command. The second argument is an optional decision number.

    node scripts/replay.cjs exports/NAME.json 4

To use a named campaign once, run the following command with an unused identifier.

    node scripts/field.cjs data/meridian.json my-run

## Data and builds

- data/sky.json is the scenario loaded when the server starts. Keep input sets with their matching releases.
- data/nights.json is the synthetic weather archive. The supplied reference files can be recreated with node scripts/generate.cjs and npm run train. These commands replace the corresponding data files. Use a separate working copy for experiments.
- npm run evaluate prints model measurements from the built code. Run npm run build after source changes. Restart the service after changing inputs.
- npm run check checks formatting and TypeScript. npm test runs the tests against the compiled modules.
- src contains the NestJS application and scientific services. web contains the React client. The same server delivers both.
- scripts contains the command-line clients. Set BASE_URL to use another server. Postman accepts the collection in ops. Configure base, campaign and the private password locally.

## Network profile

Install Docker with Compose v2. Start in a fresh copy or stop the single-process server. Run the setup command once. It creates an untracked .env with random credentials and will not replace an existing file.

    node scripts/setup.cjs
    docker compose config --quiet
    docker compose up -d --build --wait
    docker compose ps

Open http://127.0.0.1:8080/ and sign in with the matching role password from .env. Keep local login values separate from the network environment. Grafana runs at http://127.0.0.1:3100/ with user admin and GRAFANA_PASSWORD. Open the Umbra dashboard. Prometheus runs at http://127.0.0.1:9090/. PostgreSQL initialises the schema on first use of the named volume. Use docker compose down to stop the stack while retaining the database.

Set BASE_URL in the second shell to http://127.0.0.1:8080 using export BASE_URL=http://127.0.0.1:8080 in bash or $env:BASE_URL="http://127.0.0.1:8080" in PowerShell. Then run the following commands.

    node --env-file=.env scripts/rehearsal.cjs
    node --env-file=.env scripts/field.cjs
    node --env-file=.env scripts/load.cjs

## Release environment

The workflow runs on GitHub Actions. Use a private repository with package publishing permission. The main branch publishes to GHCR. Configure an isolated, trusted Linux runner labelled umbra with Docker Compose, curl, permission to pull the private package and the observatory environment configured for approval. Set RELEASE_DIR to a private directory outside the checkout containing a separately generated .env. Set ENABLE_RELEASE to yes only on the intended repository. The release script uses the umbra Compose project and the local ports above. Do not run it on a shared production host.

Keep the .github directory when importing the project. Never commit a local .env, tokens, database files or exported private data. Use the exam paper for submission rules.
