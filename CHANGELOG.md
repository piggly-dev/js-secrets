# Changelog

## `v0.1.0` at `2024-06-10`

- Initial release.

## `v0.2.0` at `2024-06-10`

- Add current version flag to `SecretManagerService` and `KeyPairManagerService`;
- Types exports.

## `v0.3.0` at `2024-06-10`

- Add sourceMap to build.

## `v0.4.0` at `2024-06-10`

- Add `.js` extension to `.d.ts` files.

## `v0.5.0` at `2024-06-10`

- Change behavior for Services manager.

## `v0.6.0` at `2025-09-06`

- Overall enhancements to the library.

## `v0.7.0` at `2026-01-01`

- Dependencies udpated.

## `v0.8.0` at `2026-01-02`

- Dependencies udpated.
- Migrate from `bip39` to `@scure/bip39`;
- Using `hkdf` from `@noble/hashes` when generating secrets.

> **Note:** Starting with v0.8.0, all deterministic secrets generated with `aes256.generateSecret` are now different from the previous version. You should use the "version: 1" flag to keep compatibility.

## `v0.8.1` at `2026-01-03`

- Dependencies udpated.
- Add `generate:secret` command to generate a secret from a mnemonic phrase.

## `v0.9.0` at `2026-06-04`

- Dependencies udpated.

## `v0.10.0` at `2026-12-12`

- Add post-quantum signatures with `ML-DSA-65` (FIPS 204) in `@piggly/secrets/mldsa65` and hybrid `ED25519 + ML-DSA-65` in `@piggly/secrets/ed25519-mldsa65`, including PEM (PKCS#8/SPKI) export for `ML-DSA-65`;
- Add `generate:ml-dsa-65`, `recover:ml-dsa-65`, `generate:ed25519-ml-dsa-65` and `recover:ed25519-ml-dsa-65` commands;
- Fix `AES-256` streams: IV emission for empty streams in `encryptGCMStream` and `encryptCTRStream`, MAC verification order in `decryptCTRStream`, and key length validation in `deriveGCMEncryptionKey`;
- Node.js 22.12 or later is required.

## `v0.11.0` at `2026-12-13`

- `argon2` and `bcrypt` are now optional peer dependencies, loaded only when `hash` or `compare` is called;
- Build with `tsc` instead of Babel and run tests with Vitest instead of Jest.

> **Note:** If you use `argon2` or `bcrypt` hashing, you must now install them yourself. See the Installation section of the README.
