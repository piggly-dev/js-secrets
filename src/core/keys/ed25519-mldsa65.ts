import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { ed25519 } from '@noble/curves/ed25519.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { hkdf } from '@noble/hashes/hkdf.js';

import * as mldsa65 from '@/core/keys/mldsa65.js';

/**
 * Hybrid ed25519 + ML-DSA-65 signatures.
 *
 * A signature is valid only when BOTH the ed25519 and the ML-DSA-65
 * signatures are valid. This keeps the signature secure as long as at least
 * one of the algorithms holds: ed25519 protects against implementation bugs
 * in the (still young) ML-DSA software, and ML-DSA-65 protects against
 * quantum attacks on ed25519.
 *
 * Layout:
 * - secret key: 32-byte master key; component keys are derived with HKDF.
 * - public key: ed25519 public key (32) || ML-DSA-65 public key (1952).
 * - signature: ed25519 signature (64) || ML-DSA-65 signature (3309).
 *
 * Both components sign `DOMAIN || message`, so a component signature cannot
 * be reused as a standalone ed25519 or ML-DSA-65 signature of the same
 * message, and stripping one of the components invalidates the signature.
 *
 * This is a construction of this library. It is not the IETF LAMPS
 * composite signatures format, and has no PEM representation.
 */

/** Domain separation prefix signed by both components. */
export const DOMAIN = Buffer.from('piggly-secrets/ed25519-ml-dsa-65/v1', 'utf8');

/** Size of the secret key, in bytes. */
export const SECRET_KEY_LENGTH = 32;

/** Size of the ed25519 public key component, in bytes. */
const ED25519_PUBLIC_KEY_LENGTH = 32;

/** Size of the ed25519 signature component, in bytes. */
const ED25519_SIGNATURE_LENGTH = 64;

/** Size of the public key, in bytes. */
export const PUBLIC_KEY_LENGTH =
	ED25519_PUBLIC_KEY_LENGTH + mldsa65.PUBLIC_KEY_LENGTH;

/** Size of a signature, in bytes. */
export const SIGNATURE_LENGTH = ED25519_SIGNATURE_LENGTH + mldsa65.SIGNATURE_LENGTH;

/**
 * Generate a secret key from a seed.
 *
 * @param seed - The seed to generate the secret key.
 * @param opts - The options to generate the secret key.
 * @throws {Error} If the seed is less than 32 bytes long.
 * @returns The secret key.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export function generateSecret(
	seed: Buffer,
	opts?: Partial<{ info: Buffer; salt: Buffer }>,
): Buffer {
	if (seed.length < 32) {
		throw new Error('Seed must be at least 32 bytes long.');
	}

	const salt = opts?.salt ?? Buffer.alloc(0);
	const info =
		opts?.info ?? Buffer.from('ed25519-ml-dsa-65-signing-key/v1', 'utf8');

	return Buffer.from(hkdf(sha256, seed, salt, info, SECRET_KEY_LENGTH));
}

/**
 * Generate a public key from a secret key.
 *
 * @param sk - The secret key to generate the public key.
 * @throws {Error} If the secret key is not 32 bytes long.
 * @returns The public key.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export function generatePublic(sk: Buffer): Buffer {
	const { ed, pq } = deriveComponents(sk);

	try {
		return Buffer.concat([ed25519.getPublicKey(ed), mldsa65.generatePublic(pq)]);
	} finally {
		ed.fill(0);
		pq.fill(0);
	}
}

/**
 * Generate a key pair.
 *
 * @param seed - The seed to generate the key pair.
 * @param opts - The options to generate the key pair.
 * @throws {Error} If the seed is less than 32 bytes long.
 * @returns The key pair.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export function generateKeyPair(
	seed: Buffer,
	opts?: Partial<{ info: Buffer; salt: Buffer }>,
): { pk: Buffer; sk: Buffer } {
	const sk = generateSecret(seed, opts);

	return {
		pk: generatePublic(sk),
		sk,
	};
}

/**
 * Sign a message with both ed25519 and ML-DSA-65.
 *
 * @param message - The message to sign.
 * @param secret - The secret key to sign the message.
 * @throws {Error} If the secret key is not 32 bytes long.
 * @returns The signature.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export function sign(message: Buffer, secret: Buffer): Buffer {
	const { ed, pq } = deriveComponents(secret);
	const bound = Buffer.concat([DOMAIN, message]);

	try {
		return Buffer.concat([ed25519.sign(bound, ed), mldsa65.sign(bound, pq)]);
	} finally {
		ed.fill(0);
		pq.fill(0);
	}
}

/**
 * Sign a message with both ed25519 and ML-DSA-65.
 *
 * @param message - The message to sign.
 * @param secret - The secret key to sign the message.
 * @throws {Error} If the secret key is not 32 bytes long.
 * @returns The signature.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export function signFromString(message: string, secret: Buffer): Buffer {
	return sign(Buffer.from(message, 'utf8'), secret);
}

/**
 * Verify a signature. Both the ed25519 and the ML-DSA-65 signatures
 * must be valid.
 *
 * @param message - The message to verify.
 * @param signature - The signature to verify.
 * @param publicKey - The public key to verify.
 * @throws {Error} If the public key is not 1984 bytes long.
 * @throws {Error} If the signature is not 3373 bytes long.
 * @throws {Error} If cannot verify for any reason.
 * @returns True if the signature is valid, false otherwise.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export function verify(
	message: Buffer,
	signature: Buffer,
	publicKey: Buffer,
): boolean {
	if (publicKey.length !== PUBLIC_KEY_LENGTH) {
		throw new Error(`Public key must be ${PUBLIC_KEY_LENGTH} bytes long.`);
	}

	if (signature.length !== SIGNATURE_LENGTH) {
		throw new Error(`Signature must be ${SIGNATURE_LENGTH} bytes long.`);
	}

	const bound = Buffer.concat([DOMAIN, message]);

	const edValid = ed25519.verify(
		signature.subarray(0, ED25519_SIGNATURE_LENGTH),
		bound,
		publicKey.subarray(0, ED25519_PUBLIC_KEY_LENGTH),
	);

	const pqValid = ml_dsa65.verify(
		signature.subarray(ED25519_SIGNATURE_LENGTH),
		bound,
		publicKey.subarray(ED25519_PUBLIC_KEY_LENGTH),
	);

	return edValid && pqValid;
}

/**
 * Verify a signature. Both the ed25519 and the ML-DSA-65 signatures
 * must be valid.
 *
 * @param message - The message to verify.
 * @param signature - The signature to verify.
 * @param publicKey - The public key to verify.
 * @throws {Error} If the public key is not 1984 bytes long.
 * @throws {Error} If the signature is not 3373 bytes long.
 * @throws {Error} If cannot verify for any reason.
 * @returns True if the signature is valid, false otherwise.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export function verifyFromString(
	message: string,
	signature: Buffer,
	publicKey: Buffer,
): boolean {
	return verify(Buffer.from(message, 'utf8'), signature, publicKey);
}

/**
 * Verify a signature without throwing.
 *
 * @param message - The message to verify.
 * @param signature - The signature to verify.
 * @param publicKey - The public key to verify.
 * @returns True if the signature is valid, false otherwise.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export function safeVerify(
	message: Buffer,
	signature: Buffer,
	publicKey: Buffer,
): boolean {
	try {
		return verify(message, signature, publicKey);
	} catch {
		return false;
	}
}

/**
 * Verify a signature without throwing.
 *
 * @param message - The message to verify.
 * @param signature - The signature to verify.
 * @param publicKey - The public key to verify.
 * @returns True if the signature is valid, false otherwise.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export function safeVerifyFromString(
	message: string,
	signature: Buffer,
	publicKey: Buffer,
): boolean {
	try {
		return verifyFromString(message, signature, publicKey);
	} catch {
		return false;
	}
}

/**
 * Derive the ed25519 and ML-DSA-65 component secret keys
 * from the hybrid secret key.
 *
 * @param sk - The hybrid secret key.
 * @throws {Error} If the secret key is not 32 bytes long.
 * @returns The component secret keys.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
function deriveComponents(sk: Buffer): { ed: Buffer; pq: Buffer } {
	if (sk.length !== SECRET_KEY_LENGTH) {
		throw new Error(`Secret key must be ${SECRET_KEY_LENGTH} bytes long.`);
	}

	const derive = (label: string) =>
		Buffer.from(
			hkdf(
				sha256,
				sk,
				Buffer.alloc(0),
				Buffer.from(`ed25519-ml-dsa-65/${label}`, 'utf8'),
				32,
			),
		);

	return { ed: derive('ed25519'), pq: derive('ml-dsa-65') };
}
