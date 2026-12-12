import crypto from 'node:crypto';

import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { ed25519 } from '@noble/curves/ed25519.js';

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
	safeVerify,
	DOMAIN,
	verify,
	sign,
} from '@/core/keys/ed25519-mldsa65.js';
import * as mldsa65 from '@/core/keys/mldsa65.js';

describe('core -> keys -> ed25519-mldsa65', () => {
	const seed = Buffer.from('dP35fDThaWnNQSrj2xCqc48HGebEts9y'); // 32 bytes
	const message = Buffer.from('hello hybrid world');
	const { pk, sk } = generateKeyPair(seed);

	const edPk = () => pk.subarray(0, 32);
	const pqPk = () => pk.subarray(32);

	describe('generateKeyPair', () => {
		it('should throw an error if seed is less than 32 bytes', () => {
			expect(() => generateKeyPair(Buffer.from('short seed'))).toThrow(
				'Seed must be at least 32 bytes long.',
			);
		});

		it('should generate keys with the expected sizes', () => {
			expect(sk.length).toBe(SECRET_KEY_LENGTH);
			expect(pk.length).toBe(PUBLIC_KEY_LENGTH);
			expect(SECRET_KEY_LENGTH).toBe(32);
			expect(PUBLIC_KEY_LENGTH).toBe(32 + 1952);
			expect(SIGNATURE_LENGTH).toBe(64 + 3309);
		});

		it('should be deterministic and match generateSecret / generatePublic', () => {
			const other = generateKeyPair(seed);

			expect(other.sk.equals(sk)).toBe(true);
			expect(other.pk.equals(pk)).toBe(true);
			expect(generateSecret(seed).equals(sk)).toBe(true);
			expect(generatePublic(sk).equals(pk)).toBe(true);
		});

		it('should keep deriving the same keys (recovery from mnemonic depends on it)', () => {
			expect(sk.toString('hex')).toBe(
				'736bd6b780707ae4dd6709a7a6294ce10b340bfd123673bff3b8d86047b4fa91',
			);
			expect(crypto.createHash('sha256').update(pk).digest('hex')).toBe(
				'93148877bfb17b1e5c91e1a49076d4ab9fed69f0a24b56f2ce5a73a44f218c4d',
			);
		});

		it('should not reuse the standalone ed25519 or ML-DSA-65 keys', () => {
			expect(sk.equals(mldsa65.generateSecret(seed))).toBe(false);
			expect(
				pqPk().equals(mldsa65.generatePublic(mldsa65.generateSecret(seed))),
			).toBe(false);
		});
	});

	describe('sign / verify', () => {
		it('should sign and verify a message', () => {
			const signature = sign(message, sk);

			expect(signature.length).toBe(SIGNATURE_LENGTH);
			expect(verify(message, signature, pk)).toBe(true);
		});

		it('should sign and verify a string message', () => {
			const signature = signFromString('hello', sk);

			expect(verifyFromString('hello', signature, pk)).toBe(true);
		});

		it('should reject a tampered message', () => {
			expect(verify(Buffer.from('other'), sign(message, sk), pk)).toBe(false);
		});

		it.each([
			['ed25519', 10],
			['ML-DSA-65', 64 + 10],
		])('should reject when only the %s component is tampered', (_, index) => {
			const signature = sign(message, sk);
			signature[index] ^= 0x01;

			expect(verify(message, signature, pk)).toBe(false);
		});

		it('should require both components (no stripping or mixing keys)', () => {
			const other = generateKeyPair(Buffer.alloc(32, 9));
			const signature = sign(message, sk);

			// ed25519 key from one pair, ML-DSA-65 key from another
			const mixedPk = Buffer.concat([edPk(), other.pk.subarray(32)]);
			expect(verify(message, signature, mixedPk)).toBe(false);

			// signature components from different signers
			const mixedSig = Buffer.concat([
				signature.subarray(0, 64),
				sign(message, other.sk).subarray(64),
			]);
			expect(verify(message, mixedSig, pk)).toBe(false);
		});

		it('should bind components to the hybrid domain', () => {
			const signature = sign(message, sk);
			const edSig = signature.subarray(0, 64);
			const pqSig = signature.subarray(64);

			// components are not valid standalone signatures of the message...
			expect(ed25519.verify(edSig, message, edPk())).toBe(false);
			expect(ml_dsa65.verify(pqSig, message, pqPk())).toBe(false);

			// ...only of DOMAIN || message
			const bound = Buffer.concat([DOMAIN, message]);
			expect(ed25519.verify(edSig, bound, edPk())).toBe(true);
			expect(ml_dsa65.verify(pqSig, bound, pqPk())).toBe(true);
		});

		it('should throw on invalid sizes', () => {
			const signature = sign(message, sk);

			expect(() => sign(message, Buffer.alloc(64))).toThrow(
				'Secret key must be 32 bytes long.',
			);
			expect(() => verify(message, signature, Buffer.alloc(32))).toThrow(
				'Public key must be 1984 bytes long.',
			);
			expect(() => verify(message, Buffer.alloc(64), pk)).toThrow(
				'Signature must be 3373 bytes long.',
			);
		});

		it('should not throw on safe verify', () => {
			const signature = sign(message, sk);

			expect(safeVerify(message, signature, pk)).toBe(true);
			expect(safeVerify(message, Buffer.alloc(64), pk)).toBe(false);
			expect(safeVerifyFromString('x', signature, Buffer.alloc(1))).toBe(false);
		});
	});
});
