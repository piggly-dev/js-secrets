import crypto from 'node:crypto';

import type * as Argon2 from 'argon2';

/**
 * Lazily load `argon2`, an optional peer dependency, so importing this
 * library does not require it unless argon2 hashing is actually used.
 *
 * @throws {Error} If `argon2` is not installed.
 * @returns The `argon2` module.
 */
async function load(): Promise<typeof Argon2> {
	try {
		const mod = await import('argon2');
		return ((mod as any).default ?? mod) as typeof Argon2;
	} catch (error) {
		throw new Error(
			'The optional peer dependency "argon2" is not installed. Run `npm i argon2` to use argon2 hashing.',
			{ cause: error },
		);
	}
}

/**
 * Compare a plain text password with a hashed password.
 *
 * @param plain - The plain text password to compare.
 * @param hash - The hashed password to compare.
 * @param opts - The options to compare the password.
 * @param opts.supress_errors - Supress errors if true.
 * @throws {Error} If the password cannot be compared. Only if `opts.supress_errors` is false.
 * @returns True if the password is correct, false otherwise.
 * @since 1.0.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export async function compare(
	plain: string,
	hash: string,
	opts: Partial<{ supress_errors: boolean }> = { supress_errors: true },
): Promise<boolean> {
	const argon2 = await load();

	try {
		return await argon2.verify(hash, plain);
	} catch (error) {
		if (opts?.supress_errors) {
			return false;
		}

		throw error;
	}
}

/**
 * Hash a plain text password.
 *
 * Default options:
 * - type: argon2id
 * - memoryCost: 128 * 1024
 * - timeCost: 3
 * - parallelism: 1
 * - hashLength: 32
 * - salt: random bytes(16)
 *
 * @param plain - The plain text password to hash.
 * @param options - The options to hash the password.
 * @throws {Error} If the password cannot be hashed.
 * @returns The hashed password.
 * @since 1.0.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export async function hash(
	plain: string,
	options?: Argon2.HashOptions,
): Promise<string> {
	const argon2 = await load();

	return argon2.hash(plain, {
		...options,
		hashLength: options?.hashLength ?? 32,
		memoryCost: options?.memoryCost ?? 128 * 1024,
		parallelism: options?.parallelism ?? 1,
		salt: options?.salt ?? crypto.randomBytes(16),
		timeCost: options?.timeCost ?? 3,
		type: options?.type ?? argon2.argon2id,
	});
}
