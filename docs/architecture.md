# KryptoLabs · Civitas server architecture

[Open the full-size map](civitas-stack.svg) · [Local deployment](../local/README.md) · [Application entry point](../local.cjs)

![Civitas network and data flow](civitas-stack.svg)

This page describes the KryptoLabs test deployment. The local backend reads governance history from the operator's own Mainnet DB Sync database. The upstream implementation described later in the repository README uses a different data model.

## From block to browser

```mermaid
flowchart TD
    M[Mainnet] --> S[Unix socket proxy]
    S --> D[DB Sync 13.9]
    D --> PG[(PostgreSQL 16)]
    M --> CLI[Cardano CLI]
    P[Preview] --> CLI
    M --> O[Half-hourly observer]
    O --> PG
    PG -->|Read-only views| API[Civitas · Node.js]
    CLI -->|Independent ledger samples| API
    CSV[Historical comparison CSV] --> API
    API -->|Loopback 8787| T[SSH local forwarding]
    T --> UI[React dashboard]
    classDef main fill:#163b68,color:#fff,stroke:#6bb1ff
    classDef prev fill:#67391b,color:#fff,stroke:#ffb166
    class M main
    class P prev
```

| View | Data origin | Refresh |
|---|---|---|
| Governance actions, DReps, pools and committee | PostgreSQL, Mainnet only | About five minutes |
| Ledger status | Mainnet and Preview CLI queries | About 90 seconds |
| Beyond MVG | Historical CSV and local governance data | Fixed comparison baseline, with separate ongoing observations |
| Peer map | Kernel TCP statistics and local IP geolocation | About 15 seconds |
| Pool labels | Mainnet relay registrations and DNS resolution | About six hours |

The database snapshot and ledger query have different timestamps. During startup the node can be current while DB Sync is still replaying blocks.

## Network map and monitoring

```mermaid
flowchart LR
    M[Mainnet] --> K[Kernel TCP statistics]
    P[Preview] --> K
    L[Leios] --> K
    K --> C[Map collector]
    G[Local GeoIP] --> C
    R[Mainnet pool relays] --> C
    C -->|City, RTT and possible pool names| A[Node map]
    L --> E[Peer exporter]
    E --> X[Alloy]
    H[Host and Leios metrics] --> X
    X -->|Metrics| TS[(Prometheus)]
    P -->|Direct scrape| TS
    L -->|Node log| X
    X -->|Log events| LS[(Loki)]
    style M fill:#163b68,color:#fff,stroke:#6bb1ff
    style P fill:#67391b,color:#fff,stroke:#ffb166
    style L fill:#204b38,color:#fff,stroke:#a4e793
```

The [map collector](../local/map/collect.py) measures established TCP connections. A shared relay may represent several pools. IP locations are approximate, and connections without coordinates still count in the latency statistics. The dashboard receives location labels and per-connection measurements, without raw peer IP addresses. Grafana is retired. The map is independent of Prometheus and Loki.

## Proposal documents and vote rationales

```mermaid
flowchart TD
    DB[DB Sync anchors] --> V[Hash verification]
    W[Allowlisted HTTPS and IPFS gateways] --> V
    V -->|Matching content| J[Extract bounded text fields]
    V -->|Mismatch| X[Reject]
    J --> Cache[(Local text cache)]
    Cache --> Web[Civitas text view]
    Cache --> AI[Qwen3 8B · isolated inference]
    AI --> Policy[Local review policy]
    Policy --> Flags[(SQLite review results)]
```

[Document processing](../local/anchors.py) checks content against the on-chain hash. A match establishes integrity only. The model flags content for review and has no authority to authorize a download or approve publication. The scheduled job handles up to eight documents per cycle. See [Qwen notes](../local/QWEN.md).

## Service boundaries

| Responsibility | Systemd service or timer | Intended Linux identity |
|---|---|---|
| Mainnet | `cardano-node` | `kl-main` |
| Preview | `cardano-preview` | `kl-preview` |
| Leios | `cardano-leios-w49a` | `kl-leios` |
| Socket proxy | `mvg-mainnet.socket` → `mvg-mainnet.service` | `kl-proxy` |
| Chain indexing | `mvg-sync` | `cardanodbsync` |
| Database | PostgreSQL cluster | `postgres` |
| Web application | `civitas-local` | `kl-web` |
| Connection map | `civitas-map` | `kl-map` |
| Governance observations | `mvg-observer.timer` | `kl-observer` |
| Documents and classification | `kl-anchors.timer`, `kl-qwen.timer` | `kl-anchors`, `kl-qwen` |
| Metrics and logs | `kl-prometheus`, `kl-loki`, `kl-alloy`, `kl-peers` | `kl-prom`, `kl-loki`, `kl-alloy`, `kl-peers` |

The main network boundary permits inbound SSH with public-key authentication and the two public Cardano listeners. Preview initiates outbound connections. Database, web, log and metrics endpoints bind to loopback. Off-chain document retrieval and DNS resolution still involve external providers.

The diagrams describe data flow and intended service boundaries. They contain no live host address, login credentials, keys or peer inventory. Deployment-specific service overrides remain on the host. A cold boot is a separate acceptance test.
