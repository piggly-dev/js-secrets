import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { hkdf } from '@noble/hashes/hkdf.js';

import {
	derContext0OctetString,
	derOctetString,
	derOidMLDSA65,
	derBitString,
	derIntZero,
	derSeq,
	toPem,
} from '@/utils/pem.js';

/**
 * ML-DSA-65 (FIPS 204) post-quantum signatures.
 *
 * The secret key is the 32-byte FIPS 204 seed (ξ). The expanded signing key
 * is derived from it on demand, so the secret key has the same size as an
 * ed25519 one and can be exported to the standard seed-only PKCS#8 format.
 *
 * Signing is hedged (randomized) by default, as recommended by FIPS 204.
 */

/** Size of the secret key (seed), in bytes. */
export const SECRET_KEY_LENGTH = 32;

/** Size of the public key, in bytes. */
export const PUBLIC_KEY_LENGTH = 1952;

/** Size of a signature, in bytes. */
export const SIGNATURE_LENGTH = 3309;

/**
 * Generate a secret key from a seed.
 *
 * @param seed - The seed to generate the secret key.
 * @param opts - The options to generate the secret key.
 * @throws {Error} If the seed is less than 32 bytes long.
 * @returns The secret key (a 32-byte ML-DSA seed).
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
	const info = opts?.info ?? Buffer.from('ml-dsa-65-signing-key/v1', 'utf8');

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
	assertSecretKey(sk);

	const keys = ml_dsa65.keygen(sk);
	keys.secretKey.fill(0);

	return Buffer.from(keys.publicKey);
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
 * Sign a message.
 *
 * @param message - The message to sign.
 * @param secret - The secret key to sign the message.
 * @throws {Error} If the secret key is not 32 bytes long.
 * @returns The signature.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export function sign(message: Buffer, secret: Buffer): Buffer {
	assertSecretKey(secret);

	const keys = ml_dsa65.keygen(secret);

	try {
		return Buffer.from(ml_dsa65.sign(message, keys.secretKey));
	} finally {
		keys.secretKey.fill(0);
	}
}

/**
 * Sign a message.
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
 * Verify a signature.
 *
 * @param message - The message to verify.
 * @param signature - The signature to verify.
 * @param publicKey - The public key to verify.
 * @throws {Error} If the public key is not 1952 bytes long.
 * @throws {Error} If the signature is not 3309 bytes long.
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

	return ml_dsa65.verify(signature, message, publicKey);
}

/**
 * Verify a signature.
 *
 * @param message - The message to verify.
 * @param signature - The signature to verify.
 * @param publicKey - The public key to verify.
 * @throws {Error} If the public key is not 1952 bytes long.
 * @throws {Error} If the signature is not 3309 bytes long.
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
 * Export a public key to SPKI PEM format.
 *
 * @param pk - The public key to export.
 * @throws {Error} If the public key is not 1952 bytes long.
 * @returns The public key in SPKI PEM format.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export function publicToPem(pk: Buffer): string {
	if (pk.length !== PUBLIC_KEY_LENGTH) {
		throw new Error(`Public key must be ${PUBLIC_KEY_LENGTH} bytes long.`);
	}

	const algorithm = derSeq(derOidMLDSA65());
	const subjectPublicKey = derBitString(pk);

	return toPem('PUBLIC KEY', derSeq(algorithm, subjectPublicKey));
}

/**
 * Export a private key to PKCS#8 PEM format, using the seed-only
 * representation (`seed [0] IMPLICIT OCTET STRING (SIZE (32))`).
 * Compatible with OpenSSL 3.5+ and Node.js crypto.
 *
 * @param sk - The secret key (seed) to export.
 * @throws {Error} If the secret key is not 32 bytes long.
 * @returns The private key in PKCS#8 PEM format.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export function secretToPem(sk: Buffer): string {
	assertSecretKey(sk);

	const privateKeyAlgorithm = derSeq(derOidMLDSA65());
	const privateKey = derOctetString(derContext0OctetString(sk));

	return toPem(
		'PRIVATE KEY',
		derSeq(derIntZero(), privateKeyAlgorithm, privateKey),
	);
}

/**
 * Assert the secret key has the expected size.
 *
 * @param sk - The secret key.
 * @throws {Error} If the secret key is not 32 bytes long.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
function assertSecretKey(sk: Buffer): void {
	if (sk.length !== SECRET_KEY_LENGTH) {
		throw new Error(`Secret key must be ${SECRET_KEY_LENGTH} bytes long.`);
	}
}
