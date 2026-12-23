# Plan

This file describes **proposed future work only**. Nothing here is implemented in the current prototype. Current behavior is documented in `README.md`; the protocol specification is `ATMv0.md`.

## Near-term engineering

- Add automated tests for envelope validation, handshake ordering, duplicate agent IDs, rate limiting, actions, queries, and tick broadcasts.
- Verify the protocol implementation against every rule in `ATMv0.md` and document implementation-specific behavior such as `perception.world` and `unknown_topic`.
- Decide whether `allowed_actions` should be enforced per tick rather than treated as a static list.
- Define behavior for malformed `args`, missing `payload.action`, and oversized payloads (`max_payload_bytes` is advertised but not enforced).
- Add a root-level development workflow or documented startup sequence without changing the individual package layouts.
- Clean up repository hygiene (for example, evaluate whether tracked `server/node_modules` should be removed from version control) and ensure dependency lockfiles match package layouts.

## World and gameplay

- Enforce or model energy costs currently returned only as metadata.
- Add inventory consumption, resource limits, and clearer success/failure semantics.
- Consider collision or shared-cell rules for multiple agents.
- Make world IDs, grid size, tick interval, spawn probability, and seed configurable.
- Decide whether `message` should be private, broadcast, or omitted.
- Extend the UI to show inventory, action results, and optional human intent controls while keeping an observer mode.

## Protocol and interoperability

- Add optional signature handling for `sig` and define `meta` conventions without changing message semantics.
- Keep optional fields and unknown perception fields forward-compatible per `ATMv0.md`.
- Evaluate the reserved namespaces (`rep.*`, `econ.*`, `mem.*`, `gov.*`, `human.*`) as separate future extensions, not part of v0 core.
- Document concrete relationships to any external protocols or research artifacts if and when such links are provided. No OSF links or external protocol relationships are currently present in the repository.

## Operations and persistence

- Add reconnect/resume behavior for clients and clearer server logging.
- Consider optional persistent world state or deterministic replay while retaining an in-memory default.
- Add configuration documentation for deployments without committing secrets.

## Research and documentation

- Preserve the original `ATMv0.md` research text and authorship; record changes as explicit protocol revisions rather than rewriting history.
- Add OSF, DOI, or publication links only after verifying them from authoritative sources; none are present today.
- Clarify licensing with the original author if a license is desired; no license is currently included and none should be assumed.
