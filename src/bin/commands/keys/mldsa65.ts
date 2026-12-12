import {
	createGenerateKeyPairCommand,
	createRecoverKeyPairCommand,
} from '@/bin/commands/keys/keypair.js';

/**
 * Generate a key-pair based on a mnemonic phrase. It will use the
 * ML-DSA-65 (FIPS 204) post-quantum algorithm.
 *
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export const generateMLDSA65KeyPairCommand =
	createGenerateKeyPairCommand('ml-dsa-65');

/**
 * Recover a ML-DSA-65 key-pair from a mnemonic and save it to a file.
 *
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export const recoverMLDSA65KeyPairCommand = createRecoverKeyPairCommand('ml-dsa-65');

/**
 * Generate a key-pair based on a mnemonic phrase. It will use the hybrid
 * ed25519 + ML-DSA-65 algorithm. Only the raw format is available.
 *
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export const generateEd25519MLDSA65KeyPairCommand = createGenerateKeyPairCommand(
	'ed25519-ml-dsa-65',
	false,
);

/**
 * Recover a hybrid ed25519 + ML-DSA-65 key-pair from a mnemonic and save it
 * to a file. Only the raw format is available.
 *
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export const recoverEd25519MLDSA65KeyPairCommand = createRecoverKeyPairCommand(
	'ed25519-ml-dsa-65',
	false,
);
