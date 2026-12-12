import {
	createGenerateKeyPairCommand,
	createRecoverKeyPairCommand,
} from '@/bin/commands/keys/keypair.js';

/**
 * Generate a key-pair based on a mnemonic phrase. It will use the ed25519 algorithm.
 *
 * @since 1.0.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export const generateEd25519KeyPairCommand = createGenerateKeyPairCommand('ed25519');

/**
 * Recover a key-pair from a mnemonic and save it to a file. It will remove the
 * previous key from index when index is set.
 *
 * @since 1.0.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export const recoverEd25519KeyPairCommand = createRecoverKeyPairCommand('ed25519');
