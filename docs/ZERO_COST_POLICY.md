# Permanent operating policy

Nukta must work on a local computer with no service key, billing activation, subscription, hosted inference, metered storage, paid authentication or analytics. Free tiers and trials are excluded. Never transmit private inputs, embeddings, recordings, logs, learning records, conversations, results or databases to an outside provider. Never automatically train a shared model.

Allow only the [approved loopback paths](NETWORK_AUDIT.md) in normal operation. Bundle assets locally. Treat models as optional. Missing, invalid, remote or unsupported engines must produce an honest local fallback or a clear capability error. Never auto-install weights or use a remote substitute. No public deployment, external synchronization or automatic knowledge sharing.

Free dependency setup is a separate development operation. Optional weights require explicit informed approval after installed-model detection, license, size, hardware and disk disclosure. Only the operator may initiate a reviewed acquisition. Keep research corpus building outside runtime. Use synthetic test accounts and no private network payloads.

Before merging a new dependency, inspect its code paths, declare its purpose and license, review optional telemetry and update network regression tests. Before redistribution, verify source, notices, fonts, model and data rights against the actual artifact. A zero service fee does not grant redistribution permission.
