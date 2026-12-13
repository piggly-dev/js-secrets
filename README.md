# Piggly/Secrets

![Typescript](https://img.shields.io/badge/language-typescript-blue?style=for-the-badge) ![NPM](https://img.shields.io/npm/v/@piggly/secrets?style=for-the-badge) [![Software License](https://img.shields.io/badge/license-MIT-brightgreen.svg?style=for-the-badge)](LICENSE)

An ESM/CommonJS library for managing secrets in your application. The main goal of this library is to provide terminal commands (with npx) to **generate secrets for your application from a mnemonic phrase**. To achieve it, a lot of tools are used within micro functions.

## 🚨 Breaking changes

- Starting with v0.11.0, `argon2` and `bcrypt` are optional peer dependencies and are no longer installed with the library. Install `argon2` and/or `bcrypt` to use password hashing (see [Installation](#installation)).
- Starting with v0.8.0, all deterministic secrets generated with `aes256.generateSecret` are now different from the previous version. You should use the "version: 1" flag to keep compatibility.

## Features

- Generates a mnemonic phrase on terminal, with `npx pglysecrets mnemonic`;
- Generates a key-pair from a mnemonic phrase, with `npx pglysecrets generate:ed25519`;
- Generates a secret key from a mnemonic phrase, with `npx pglysecrets generate:aes256`;
- Recovers a key-pair from a mnemonic phrase, with `npx pglysecrets recover:ed25519`;
- Recovers a secret key from a mnemonic phrase, with `npx pglysecrets recover:aes256`;
- Functions to sign and verify data with `ED25519` in `ed25519.sign` and `ed25519.verify`;
- Post-quantum key-pairs from a mnemonic phrase, with `npx pglysecrets generate:ml-dsa-65` and `npx pglysecrets generate:ed25519-ml-dsa-65` (see [Post-quantum signatures](#post-quantum-signatures));
- Functions to sign and verify data with `ML-DSA-65` (FIPS 204) in `mldsa65.sign` and `mldsa65.verify`, and with hybrid `ED25519 + ML-DSA-65` in `ed25519mldsa65.sign` and `ed25519mldsa65.verify`;
- Functions to encrypt and decrypt data with `AES-256` in `aes256.encrypt`, `aes256.decrypt`, `aes256.encryptStream` and `aes256.decryptStream`;
- Services to manage secrets and key-pairs in your application.

### Commands

#### `pglysecrets mnemonic`

Generates and shows a mnemonic.

##### Usage

```sh
pglysecrets mnemonic [options]
```

##### Options

| Option                      | Description                                                                                                                                       | Default | Required |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | -------- |
| `-s, --strength <strength>` | Strength of mnemonic.                                                                                                                             | 128     | No       |
| `-n, --language <language>` | Language of mnemonic. Available: czech, chinese_simplified, chinese_traditional, korean, french, italian, spanish, japanese, portuguese, english. | english | No       |

##### Example

```sh
pglysecrets mnemonic -s 256 -n japanese
```

#### `pglysecrets generate:ed25519`

Generates a key-pair based on a mnemonic phrase using the ed25519 algorithm.

> The name for a secret key will be `${name}.sk.key` and for a public key will be `${name}.pk.key`.
> When using the index option, the key will be stored in a JSON file with the name `${index}.index.keypairs.json`.

##### Usage

```sh
pglysecrets generate:ed25519 <name> <version> [options]
```

##### Arguments

| Argument    | Description                               | Required |
| ----------- | ----------------------------------------- | -------- |
| `<name>`    | Name of the key.                          | Yes      |
| `<version>` | Version of the key. Should be an integer. | Yes      |

##### Options

| Option                      | Description                                     | Default   | Required |
| --------------------------- | ----------------------------------------------- | --------- | -------- |
| `-p, --path <path>`         | Path to save the key.                           |           | Yes      |
| `-x, --index <index>`       | Index name. Will store the key in a JSON index. |           | No       |
| `-w, --password <password>` | Password for seed generation.                   |           | No       |
| `-l, --language <language>` | Language of mnemonic.                           | `english` | No       |

##### Example

```sh
pglysecrets generate:ed25519 myKey 1 -p /path/to/save -x keyIndex -w myPassword -l japanese
```

#### `pglysecrets recover:ed25519`

Recovers a key-pair from a mnemonic and saves it to a file. It will remove the previous key from the index when the index is set.

> The name for a secret key will be `${name}.sk.key` and for a public key will be `${name}.pk.key`.
> When using the index option, the key will be stored in a JSON file with the name `${index}.index.keypairs.json`.
> ⚠️ It will replace the previous key with the same name and version.

##### Usage

```sh
pglysecrets recover:ed25519 <name> <version> [options]
```

##### Arguments

| Argument    | Description                               | Required |
| ----------- | ----------------------------------------- | -------- |
| `<name>`    | Name of the key.                          | Yes      |
| `<version>` | Version of the key. Should be an integer. | Yes      |

##### Options

| Option                      | Description                                     | Default | Required |
| --------------------------- | ----------------------------------------------- | ------- | -------- |
| `-p, --path <path>`         | Path to save the key.                           |         | Yes      |
| `-x, --index <index>`       | Index name. Will store the key in a JSON index. |         | No       |
| `-m, --mnemonic <mnemonic>` | Mnemonic to recover the key.                    |         | Yes      |
| `-w, --password <password>` | Password for seed generation.                   |         | No       |

##### Example

```sh
pglysecrets recover:ed25519 myKey 1 -p /path/to/save -x keyIndex -m "mnemonic phrase here" -w myPassword
```

#### `pglysecrets generate:ml-dsa-65` and `pglysecrets generate:ed25519-ml-dsa-65`

Generates a post-quantum key-pair based on a mnemonic phrase. They accept the same arguments and options as `generate:ed25519`. The hybrid `ed25519-ml-dsa-65` only supports the `raw` format.

```sh
pglysecrets generate:ml-dsa-65 myKey -p /path/to/save -v 1 -f pem
pglysecrets generate:ed25519-ml-dsa-65 myKey -p /path/to/save -v 1
```

#### `pglysecrets recover:ml-dsa-65` and `pglysecrets recover:ed25519-ml-dsa-65`

Recovers a post-quantum key-pair from a mnemonic. They accept the same arguments and options as `recover:ed25519`.

```sh
pglysecrets recover:ml-dsa-65 myKey -p /path/to/save -v 1 -m "mnemonic phrase here"
```

#### `pglysecrets generate:aes256`

Generates a secret based on a mnemonic phrase using the aes256 algorithm.

> The name for a secret key will be `${name}.secret.key`.
> When using the index option, the key will be stored in a JSON file with the name `${index}.index.secrets.json`.

##### Usage

```sh
pglysecrets generate:aes256 <name> <version> [options]
```

##### Arguments

| Argument    | Description                               | Required |
| ----------- | ----------------------------------------- | -------- |
| `<name>`    | Name of the key.                          | Yes      |
| `<version>` | Version of the key. Should be an integer. | Yes      |

##### Options

| Option                      | Description                                                                                                                                       | Default | Required |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | -------- |
| `-p, --path <path>`         | Path to save the key.                                                                                                                             |         | Yes      |
| `-x, --index <index>`       | Index name. Will store the key in a JSON index.                                                                                                   |         | No       |
| `-w, --password <password>` | Password for seed generation.                                                                                                                     |         | No       |
| `-l, --language <language>` | Language of mnemonic. Available: czech, chinese_simplified, chinese_traditional, korean, french, italian, spanish, japanese, portuguese, english. | english | No       |

##### Example

```sh
pglysecrets generate:aes256 mySecret 1 -p /path/to/save -x secretIndex -w myPassword -l japanese
```

#### `pglysecrets recover:aes256`

Recovers a secret from a mnemonic and saves it to a file. It will remove the previous key from the index when the index is set.

> The name for a secret key will be `${name}.secret.key`.
> When using the index option, the key will be stored in a JSON file with the name `${index}.index.secrets.json`.
> ⚠️ It will replace the previous key with the same name and version.

##### Usage

```sh
pglysecrets recover:aes256 <name> <version> [options]
```

##### Arguments

| Argument    | Description                               | Required |
| ----------- | ----------------------------------------- | -------- |
| `<name>`    | Name of the key.                          | Yes      |
| `<version>` | Version of the key. Should be an integer. | Yes      |

##### Options

| Option                      | Description                                     | Default | Required |
| --------------------------- | ----------------------------------------------- | ------- | -------- |
| `-p, --path <path>`         | Path to save the key.                           |         | Yes      |
| `-x, --index <index>`       | Index name. Will store the key in a JSON index. |         | No       |
| `-m, --mnemonic <mnemonic>` | Mnemonic to recover the key.                    |         | Yes      |
| `-w, --password <password>` | Password for seed generation.                   |         | No       |

##### Example

```sh
pglysecrets recover:aes256 mySecret 1 -p /path/to/save -x secretIndex -m "mnemonic phrase here" -w myPassword
```

## Post-quantum signatures

`ed25519` is not resistant to quantum computers. This library offers two post-quantum options, built on [`@noble/post-quantum`](https://github.com/paulmillr/noble-post-quantum):

| Algorithm           | Import                            | Secret key | Public key | Signature | PEM |
| ------------------- | --------------------------------- | ---------- | ---------- | --------- | --- |
| `ed25519`           | `@piggly/secrets/ed25519`         | 32 B       | 32 B       | 64 B      | Yes |
| `ml-dsa-65`         | `@piggly/secrets/mldsa65`         | 32 B       | 1952 B     | 3309 B    | Yes |
| `ed25519-ml-dsa-65` | `@piggly/secrets/ed25519-mldsa65` | 32 B       | 1984 B     | 3373 B    | No  |

**Prefer the hybrid `ed25519-ml-dsa-65` for new keys.** A hybrid signature is valid only when both the `ed25519` and the `ML-DSA-65` signatures are valid, so it stays secure as long as one of the algorithms holds: `ed25519` protects against bugs in the still young ML-DSA software, and `ML-DSA-65` protects against quantum attacks.

```ts
import { ed25519mldsa65, utils } from '@piggly/secrets';

const seed = await utils.seed(utils.mnemonic());
const { pk, sk } = ed25519mldsa65.generateKeyPair(seed);

const signature = ed25519mldsa65.signFromString('hello', sk);
ed25519mldsa65.verifyFromString('hello', signature, pk); // true
```

Notes:

- `ML-DSA-65` secret keys are the 32-byte FIPS 204 seed. PEM files use the seed-only PKCS#8 format and the public keys use SPKI, both compatible with OpenSSL 3.5+ and Node.js `crypto`.
- `ML-DSA-65` signatures are hedged (randomized), so signing the same message twice gives different signatures. Both verify.
- The hybrid format is specific to this library: it signs `"piggly-secrets/ed25519-ml-dsa-65/v1" || message` with both algorithms and concatenates keys and signatures. It is not the IETF composite signatures format and has no PEM representation.
- `@noble/post-quantum` has not been independently audited yet (it was self-audited in April 2026), and like any pure JavaScript implementation it is not constant-time. This is one more reason to prefer the hybrid mode.

## Installation

This library is ready for ES module or CommonJs module and requires Node.js 22.12 or later. You must add it by using Node.Js:

```bash
npm i --save @piggly/secrets
```

The core features (`ed25519`, `mldsa65`, `ed25519mldsa65`, `aes256` and `utils`) and the `pglysecrets` CLI have no extra requirements. Some features rely on optional peer dependencies, which you install only if you use them:

| Feature                                              | Install        |
| ---------------------------------------------------- | -------------- |
| `argon2` password hashing (`@piggly/secrets/argon2`) | `npm i argon2` |
| `bcrypt` password hashing (`@piggly/secrets/bcrypt`) | `npm i bcrypt` |

The password modules load their dependency only when `hash` or `compare` is called, so importing `@piggly/secrets` never fails because of them. Calling them without the dependency installed rejects with an error naming the package to install.

## Changelog

See the [CHANGELOG](CHANGELOG.md) file for information about all code changes.

## Testing the code

This library uses **Vitest**. We carry out tests of all the main features of this application.

```bash
npm run test:once
```

## Contributions

See the [CONTRIBUTING](CONTRIBUTING.md) file for information before submitting your contribution.

## Credits

- [Caique Araujo](https://github.com/caiquearaujo)
- [All contributors](../../contributors)

## License

MIT License (MIT). See [LICENSE](LICENSE).
