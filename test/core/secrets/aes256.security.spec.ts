import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { Transform } from 'node:stream';
import crypto from 'node:crypto';

import {
	deriveGCMEncryptionKey,
	deriveCTREncryptionKey,
	decryptCTRStream,
	decryptGCMStream,
	encryptCTRStream,
	encryptGCMStream,
	generateSecret,
	decryptCTR,
	decryptGCM,
	encryptCTR,
	encryptGCM,
} from '@/core/secrets/aes256.js';

type Mode = {
	dec: (secret: Buffer, blob: Buffer, keys?: Buffer[], aad?: Buffer) => Buffer;
	decStream: (secret: Buffer, keys?: Buffer[], aad?: Buffer) => Transform;
	enc: (secret: Buffer, message: Buffer, keys?: Buffer[], aad?: Buffer) => Buffer;
	encStream: (secret: Buffer, keys?: Buffer[], aad?: Buffer) => Transform;
	ivLength: number;
	name: string;
	tagLength: number;
};

const GCM: Mode = {
	dec: decryptGCM,
	decStream: decryptGCMStream,
	enc: encryptGCM,
	encStream: encryptGCMStream,
	ivLength: 12,
	name: 'GCM',
	tagLength: 16,
};

const CTR: Mode = {
	dec: decryptCTR,
	decStream: decryptCTRStream,
	enc: encryptCTR,
	encStream: encryptCTRStream,
	ivLength: 16,
	name: 'CTR',
	tagLength: 32,
};

/** Split a buffer in chunks of `size` bytes. */
function chunked(data: Buffer, size: number): Buffer[] {
	const chunks: Buffer[] = [];

	for (let i = 0; i < data.length; i += size) {
		chunks.push(data.subarray(i, i + size));
	}

	return chunks;
}

/**
 * Run data through a transform, feeding it in chunks of `size` bytes.
 * Resolves with everything the transform emitted, even when it fails.
 */
async function run(
	transform: Transform,
	data: Buffer,
	size: number = 64 * 1024,
): Promise<{ error?: Error; output: Buffer }> {
	const out: Buffer[] = [];

	try {
		await pipeline(
			Readable.from(chunked(data, size)),
			transform,
			new Writable({
				write(chunk, _, callback) {
					out.push(chunk);
					callback();
				},
			}),
		);

		return { output: Buffer.concat(out) };
	} catch (error) {
		return { error: error as Error, output: Buffer.concat(out) };
	}
}

/** Flip one bit of a copy of the buffer. */
function flip(data: Buffer, index: number): Buffer {
	const copy = Buffer.from(data);
	copy[index] ^= 0x01;
	return copy;
}

describe('core -> secrets -> aes256 (security)', () => {
	const secret = Buffer.alloc(32, 0x11);
	const keys = [Buffer.alloc(32, 0x22), Buffer.alloc(32, 0x33)];
	const aad = Buffer.from('file-id:42');
	const message = Buffer.from('the quick brown fox jumps over the lazy dog');
	const big = crypto.randomBytes(256 * 1024 + 7);

	describe.each([GCM, CTR])('AES-256-$name', mode => {
		const overhead = mode.ivLength + mode.tagLength;

		describe('buffer', () => {
			it.each([
				['an empty message', Buffer.alloc(0)],
				['a short message', message],
				['a large message', big],
			])('should round-trip %s', (_, data) => {
				const blob = mode.enc(secret, data, keys, aad);

				expect(blob.length).toBe(overhead + data.length);
				expect(mode.dec(secret, blob, keys, aad).equals(data)).toBe(true);
			});

			it('should round-trip without keys and without aad', () => {
				expect(mode.dec(secret, mode.enc(secret, message)).equals(message)).toBe(
					true,
				);
			});

			it('should use a fresh IV (and ciphertext) on every encryption', () => {
				const a = mode.enc(secret, message, keys);
				const b = mode.enc(secret, message, keys);

				expect(
					a.subarray(0, mode.ivLength).equals(b.subarray(0, mode.ivLength)),
				).toBe(false);
				expect(a.equals(b)).toBe(false);
			});

			it('should not leak the plaintext in the ciphertext', () => {
				expect(mode.enc(secret, message, keys).includes(message)).toBe(false);
			});

			it.each([
				['the IV', 0],
				['the ciphertext', mode.ivLength + 3],
				['the tag', mode.ivLength + message.length + 1],
				['the last byte', mode.ivLength + message.length + mode.tagLength - 1],
			])('should reject a blob with a tampered %s', (_, index) => {
				const blob = mode.enc(secret, message, keys, aad);

				expect(() => mode.dec(secret, flip(blob, index), keys, aad)).toThrow();
			});

			it('should reject truncated or extended blobs', () => {
				const blob = mode.enc(secret, message, keys, aad);

				expect(() =>
					mode.dec(secret, blob.subarray(0, -1), keys, aad),
				).toThrow();
				expect(() => mode.dec(secret, blob.subarray(1), keys, aad)).toThrow();
				expect(() =>
					mode.dec(secret, Buffer.concat([blob, Buffer.from([0])]), keys, aad),
				).toThrow();
				expect(() =>
					mode.dec(secret, Buffer.alloc(overhead), keys, aad),
				).toThrow();
			});

			it('should reject the wrong secret or keys', () => {
				const blob = mode.enc(secret, message, keys);

				expect(() => mode.dec(Buffer.alloc(32, 0x12), blob, keys)).toThrow();
				expect(() => mode.dec(secret, blob, [keys[0]])).toThrow();
				expect(() => mode.dec(secret, blob, [keys[1], keys[0]])).toThrow();
				expect(() => mode.dec(secret, blob, [...keys, keys[0]])).toThrow();
				expect(() => mode.dec(secret, blob)).toThrow();
			});

			it('should bind the aad', () => {
				const withAad = mode.enc(secret, message, keys, aad);
				const withoutAad = mode.enc(secret, message, keys);

				expect(() => mode.dec(secret, withAad, keys)).toThrow();
				expect(() =>
					mode.dec(secret, withAad, keys, Buffer.from('file-id:43')),
				).toThrow();
				expect(() => mode.dec(secret, withoutAad, keys, aad)).toThrow();
			});

			it('should reject short secrets and keys', () => {
				const blob = mode.enc(secret, message, keys);

				expect(() => mode.enc(Buffer.alloc(31), message)).toThrow(
					'Secret must be at least 32 bytes long.',
				);
				expect(() => mode.enc(secret, message, [Buffer.alloc(31)])).toThrow(
					'Keys must be at least 32 bytes long.',
				);
				expect(() => mode.dec(Buffer.alloc(31), blob)).toThrow(
					'Secret must be at least 32 bytes long.',
				);
				expect(() => mode.dec(secret, blob, [Buffer.alloc(31)])).toThrow(
					'Keys must be at least 32 bytes long.',
				);
			});
		});

		describe('stream', () => {
			it.each([1, 7, 12, 13, 16, 17, 32, 33, 4096])(
				'should round-trip when fed in chunks of %i bytes',
				async size => {
					const data = big.subarray(0, 10_000);
					const encrypted = await run(mode.encStream(secret, keys), data, size);

					expect(encrypted.error).toBeUndefined();
					expect(encrypted.output.length).toBe(overhead + data.length);

					const decrypted = await run(
						mode.decStream(secret, keys),
						encrypted.output,
						size,
					);

					expect(decrypted.error).toBeUndefined();
					expect(decrypted.output.equals(data)).toBe(true);
				},
			);

			it('should round-trip a large stream', async () => {
				const encrypted = await run(mode.encStream(secret, keys), big);
				const decrypted = await run(
					mode.decStream(secret, keys),
					encrypted.output,
				);

				expect(decrypted.output.equals(big)).toBe(true);
			});

			it('should be interoperable with the buffer API', async () => {
				const fromStream = await run(mode.encStream(secret, keys), message);
				expect(mode.dec(secret, fromStream.output, keys).equals(message)).toBe(
					true,
				);

				const fromBuffer = await run(
					mode.decStream(secret, keys),
					mode.enc(secret, message, keys),
				);
				expect(fromBuffer.output.equals(message)).toBe(true);
			});

			it.each([
				['the IV', 0],
				['the ciphertext', mode.ivLength + 3],
				['the tag', mode.ivLength + message.length + 1],
			])('should fail on a tampered %s', async (_, index) => {
				const blob = mode.enc(secret, message, keys);
				const result = await run(
					mode.decStream(secret, keys),
					flip(blob, index),
					5,
				);

				expect(result.error).toBeDefined();
			});

			it('should fail on a truncated stream', async () => {
				const blob = mode.enc(secret, message, keys);

				for (const cut of [1, mode.tagLength, blob.length - 1]) {
					const result = await run(
						mode.decStream(secret, keys),
						blob.subarray(0, blob.length - cut),
					);

					expect(result.error).toBeDefined();
				}
			});

			it('should fail with the wrong secret', async () => {
				const blob = mode.enc(secret, message, keys);
				const result = await run(
					mode.decStream(Buffer.alloc(32, 0x12), keys),
					blob,
				);

				expect(result.error).toBeDefined();
			});
		});
	});

	describe.each([GCM, CTR])('AES-256-$name stream edge cases', mode => {
		it('should round-trip with aad (stream -> stream and buffer -> stream)', async () => {
			const encrypted = await run(mode.encStream(secret, keys, aad), message);
			const decrypted = await run(
				mode.decStream(secret, keys, aad),
				encrypted.output,
			);

			expect(decrypted.error).toBeUndefined();
			expect(decrypted.output.equals(message)).toBe(true);

			const fromBuffer = await run(
				mode.decStream(secret, keys, aad),
				mode.enc(secret, message, keys, aad),
			);

			expect(fromBuffer.error).toBeUndefined();
			expect(fromBuffer.output.equals(message)).toBe(true);
		});

		it('should produce a decryptable blob for an empty stream', async () => {
			const encrypted = await run(mode.encStream(secret, keys), Buffer.alloc(0));

			expect(encrypted.output.length).toBe(mode.ivLength + mode.tagLength);
			expect(mode.dec(secret, encrypted.output, keys).length).toBe(0);
		});

		it('should reject short secrets and keys', () => {
			expect(() => mode.encStream(Buffer.alloc(31))).toThrow(
				'Secret must be at least 32 bytes long.',
			);
			expect(() => mode.encStream(secret, [Buffer.alloc(31)])).toThrow(
				'Keys must be at least 32 bytes long.',
			);
			expect(() => mode.decStream(Buffer.alloc(31))).toThrow(
				'Secret must be at least 32 bytes long.',
			);
			expect(() => mode.decStream(secret, [Buffer.alloc(31)])).toThrow(
				'Keys must be at least 32 bytes long.',
			);
		});
	});

	describe('AES-256-CTR stream specifics', () => {
		it('should not release any plaintext before the MAC is verified', async () => {
			const blob = encryptCTR(secret, big, keys);
			const result = await run(
				decryptCTRStream(secret, keys),
				flip(blob, blob.length - 1),
				1024,
			);

			expect(result.error?.message).toBe('Invalid MAC');
			expect(result.output.length).toBe(0);
		});
	});

	describe('wire format (independent implementation)', () => {
		const hkdf = (info: string) =>
			Buffer.from(
				crypto.hkdfSync(
					'sha256',
					Buffer.alloc(0),
					Buffer.concat([secret, ...keys]),
					Buffer.from(info),
					32,
				),
			);

		it('GCM: key = HKDF-SHA256(secret || keys, "aes-256-gcm/enc/v1"), blob = iv(12) || ct || tag(16)', () => {
			const key = hkdf('aes-256-gcm/enc/v1');
			expect(deriveGCMEncryptionKey(secret, keys).equals(key)).toBe(true);

			const iv = Buffer.alloc(12, 0x44);
			const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
			cipher.setAAD(aad);
			const ct = Buffer.concat([cipher.update(message), cipher.final()]);
			const blob = Buffer.concat([iv, ct, cipher.getAuthTag()]);

			expect(decryptGCM(secret, blob, keys, aad).equals(message)).toBe(true);
		});

		it('CTR: enc/mac keys via HKDF, blob = iv(16) || ct || HMAC-SHA256(iv || aad || ct)', () => {
			const k_enc = hkdf('aes-256-ctr/enc/v1');
			const k_mac = hkdf('hmac-sha256/mac/v1');
			const derived = deriveCTREncryptionKey(secret, keys);

			expect(derived.k_enc.equals(k_enc)).toBe(true);
			expect(derived.k_mac.equals(k_mac)).toBe(true);

			const iv = Buffer.alloc(16, 0x55);
			const cipher = crypto.createCipheriv('aes-256-ctr', k_enc, iv);
			const ct = Buffer.concat([cipher.update(message), cipher.final()]);
			const tag = crypto
				.createHmac('sha256', k_mac)
				.update(iv)
				.update(aad)
				.update(ct)
				.digest();

			expect(
				decryptCTR(secret, Buffer.concat([iv, ct, tag]), keys, aad).equals(
					message,
				),
			).toBe(true);
		});
	});

	describe('generateSecret', () => {
		const seed = Buffer.from('dP35fDThaWnNQSrj2xCqc48HGebEts9y');

		it('should keep deriving the same secrets (recovery from mnemonic depends on it)', () => {
			expect(generateSecret(seed).toString('hex')).toBe(
				Buffer.from(
					crypto.hkdfSync(
						'sha256',
						seed,
						Buffer.alloc(0),
						Buffer.from('aes-256-secret/v1'),
						32,
					),
				).toString('hex'),
			);
			expect(generateSecret(seed, { version: 1 }).toString('hex')).toBe(
				crypto.createHash('sha256').update(seed).digest('hex'),
			);
		});

		it('should honor length and salt, and be random without a seed', () => {
			expect(generateSecret(seed, { length: 64 }).length).toBe(64);
			expect(
				generateSecret(seed).equals(
					generateSecret(seed, { salt: Buffer.from('s') }),
				),
			).toBe(false);
			expect(generateSecret().equals(generateSecret())).toBe(false);
		});
	});
});
