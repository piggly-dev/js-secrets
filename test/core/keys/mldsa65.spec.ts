import crypto from 'node:crypto';

import {
	safeVerifyFromString,
	PUBLIC_KEY_LENGTH,
	SECRET_KEY_LENGTH,
	SIGNATURE_LENGTH,
	verifyFromString,
	generateKeyPair,
	generatePublic,
	generateSecret,
	signFromString,
	publicToPem,
	secretToPem,
	safeVerify,
	verify,
	sign,
} from '@/core/keys/mldsa65.js';

/** Node.js >= 24.6 (OpenSSL 3.5) ships native ML-DSA. */
const nodeSupportsMLDSA = (() => {
	try {
		crypto.generateKeyPairSync('ml-dsa-65' as any);
		return true;
	} catch {
		return false;
	}
})();

const itNode = nodeSupportsMLDSA ? it : it.skip;

describe('core -> keys -> mldsa65', () => {
	const seed = Buffer.from('dP35fDThaWnNQSrj2xCqc48HGebEts9y'); // 32 bytes
	const message = Buffer.from('hello post-quantum world');

	describe('generateKeyPair', () => {
		it('should throw an error if seed is less than 32 bytes', () => {
			expect(() => generateKeyPair(Buffer.from('short seed'))).toThrow(
				'Seed must be at least 32 bytes long.',
			);
		});

		it('should generate a key pair with the FIPS 204 sizes', () => {
			const keyPair = generateKeyPair(seed);

			expect(keyPair.sk).toBeInstanceOf(Buffer);
			expect(keyPair.pk).toBeInstanceOf(Buffer);
			expect(keyPair.sk.length).toBe(SECRET_KEY_LENGTH);
			expect(keyPair.pk.length).toBe(PUBLIC_KEY_LENGTH);
			expect(SECRET_KEY_LENGTH).toBe(32);
			expect(PUBLIC_KEY_LENGTH).toBe(1952);
			expect(SIGNATURE_LENGTH).toBe(3309);
		});

		it('should be deterministic and match generateSecret / generatePublic', () => {
			const a = generateKeyPair(seed);
			const b = generateKeyPair(seed);

			expect(a.sk.equals(b.sk)).toBe(true);
			expect(a.pk.equals(b.pk)).toBe(true);
			expect(generateSecret(seed).equals(a.sk)).toBe(true);
			expect(generatePublic(a.sk).equals(a.pk)).toBe(true);
		});

		it('should keep deriving the same keys (recovery from mnemonic depends on it)', () => {
			const keyPair = generateKeyPair(seed);

			expect(keyPair.sk.toString('hex')).toBe(
				'262692ec81a854fc086084ec58054ac0d8616e936e358ce8c1c4c7933be0124f',
			);
			expect(crypto.createHash('sha256').update(keyPair.pk).digest('hex')).toBe(
				'8701b5b7ee690aac304ad8d89cf8f2ece6c23fa03eb605b65cca837415e0ef21',
			);
		});

		it('should be domain separated from ed25519 and custom info', () => {
			const sk = generateSecret(seed);

			expect(
				sk.equals(generateSecret(seed, { info: Buffer.from('other') })),
			).toBe(false);
			expect(
				sk.equals(
					generateSecret(seed, {
						info: Buffer.from('ed25519-signing-key/v1'),
					}),
				),
			).toBe(false);
		});
	});

	describe('generatePublic', () => {
		it('should throw an error if secret key is not 32 bytes', () => {
			expect(() => generatePublic(Buffer.alloc(31))).toThrow(
				'Secret key must be 32 bytes long.',
			);
		});
	});

	describe('sign / verify', () => {
		const { pk, sk } = generateKeyPair(seed);

		it('should sign and verify a message', () => {
			const signature = sign(message, sk);

			expect(signature.length).toBe(SIGNATURE_LENGTH);
			expect(verify(message, signature, pk)).toBe(true);
		});

		it('should sign and verify a string message', () => {
			const signature = signFromString('hello', sk);

			expect(verifyFromString('hello', signature, pk)).toBe(true);
			expect(verify(Buffer.from('hello'), signature, pk)).toBe(true);
		});

		it('should use hedged (randomized) signatures', () => {
			expect(sign(message, sk).equals(sign(message, sk))).toBe(false);
		});

		it('should reject a tampered message, signature or another key', () => {
			const signature = sign(message, sk);
			const tampered = Buffer.from(signature);
			tampered[10] ^= 0x01;

			expect(verify(Buffer.from('other message'), signature, pk)).toBe(false);
			expect(verify(message, tampered, pk)).toBe(false);
			expect(
				verify(message, signature, generateKeyPair(Buffer.alloc(32, 1)).pk),
			).toBe(false);
		});

		it('should throw on invalid sizes', () => {
			const signature = sign(message, sk);

			expect(() => sign(message, Buffer.alloc(16))).toThrow(
				'Secret key must be 32 bytes long.',
			);
			expect(() => verify(message, signature, Buffer.alloc(32))).toThrow(
				'Public key must be 1952 bytes long.',
			);
			expect(() => verify(message, Buffer.alloc(64), pk)).toThrow(
				'Signature must be 3309 bytes long.',
			);
		});

		it('should not throw on safe verify', () => {
			const signature = sign(message, sk);

			expect(safeVerify(message, signature, pk)).toBe(true);
			expect(safeVerify(message, Buffer.alloc(64), pk)).toBe(false);
			expect(safeVerifyFromString('x', signature, Buffer.alloc(1))).toBe(false);
		});
	});

	describe('PEM', () => {
		const { pk, sk } = generateKeyPair(seed);

		it('should export PEM files', () => {
			expect(publicToPem(pk)).toMatch(/^-----BEGIN PUBLIC KEY-----\n/);
			expect(secretToPem(sk)).toMatch(/^-----BEGIN PRIVATE KEY-----\n/);
			expect(() => publicToPem(Buffer.alloc(32))).toThrow();
			expect(() => secretToPem(Buffer.alloc(64))).toThrow();
		});

		itNode('should be interoperable with OpenSSL (Node.js crypto)', () => {
			const privateKey = crypto.createPrivateKey(secretToPem(sk));
			const publicKey = crypto.createPublicKey(publicToPem(pk));

			expect(privateKey.asymmetricKeyType).toBe('ml-dsa-65');
			expect(publicKey.asymmetricKeyType).toBe('ml-dsa-65');

			// OpenSSL derives the same public key from our seed-only private key
			expect(
				crypto
					.createPublicKey(privateKey)
					.export({ format: 'pem', type: 'spki' }),
			).toBe(publicToPem(pk));

			// OpenSSL re-exports it either unchanged, in the seed-only form
			// (OpenSSL >= 3.5.10), or in the "both" form, seed + expanded key
			// (older 3.5.x). Both are valid and must carry our seed.
			const pem = privateKey.export({ format: 'pem', type: 'pkcs8' });
			const der = privateKey.export({ format: 'der', type: 'pkcs8' });
			const seedOnly = pem === secretToPem(sk);
			const both = der.includes(Buffer.concat([Buffer.from([0x04, 0x20]), sk]));

			expect(seedOnly || both).toBe(true);

			// noble signature -> OpenSSL verify
			expect(crypto.verify(null, message, publicKey, sign(message, sk))).toBe(
				true,
			);

			// OpenSSL signature -> noble verify
			expect(verify(message, crypto.sign(null, message, privateKey), pk)).toBe(
				true,
			);
		});
	});
});
