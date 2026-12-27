# Civitas on KryptoLabs

This branch uses local.cjs and frontend/src/Local.jsx. The upstream server.js, legacy UI, Render configuration and upstream smoke tests are retained for reference and do not implement this deployment. Do not start server.js for local analytics.

The systemd unit is an example for the existing mvg_mainnet installation. It requires the five mvg_report views listed in views.sql, PostgreSQL client, cardano-cli and a local Mainnet socket. Apply views.sql only on first installation as a database administrator, then set the civitas_ro password interactively with psql and provide PGPASSFILE outside the repo with mode 0600. Set CARDANO_NODE_SOCKET_PATH and MVG_AUDIT if using different locations. Never commit credentials. The audit CSV uses semicolon separators and comes from the earlier historical comparison in mvg-grafana/audit12.

Use Node 22, npm --prefix frontend ci --ignore-scripts, npm run build and npm start. The systemd service binds only 127.0.0.1:8787. Access with SSH local port forwarding to the same address. Refresh interval is five minutes, membership samples are taken every half hour. A failed refresh retains the last complete snapshot and raises a warning.

Votes include replacements. Counts per proposal use the latest ballot per credential. CC hot keys are mapped to cold keys when known. Current pool stake and DRep stake at epoch boundaries do not represent weighted outcomes. Display names are labels, not proof of identity. Older DRep names are marked. No wallet, submission, polling service, externally fetched metadata, historical actor snapshots or third-party voting summaries are provided.

## Network scope
Mainnet DB reads run in one repeatable-read, read-only transaction. Node samples are independent. /api/ledger?network=preview uses the local Preview CLI and socket under ~/preview with testnet magic 2. /api/ledger?network=mainnet uses the mainnet socket. Node samples refresh every 90 seconds. /preview has no DB history. Check both nodes and rejected network requests with python3 local/check.py 8787. Top ten uses the epoch-boundary sum for eligible DReps with positive ADA excluding both special options.
