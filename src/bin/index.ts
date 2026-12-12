#!/usr/bin/env node
import { Command } from 'commander';

import {
	generateEd25519MLDSA65KeyPairCommand,
	recoverEd25519MLDSA65KeyPairCommand,
	generateMLDSA65KeyPairCommand,
	recoverMLDSA65KeyPairCommand,
} from '@/bin/commands/keys/mldsa65.js';
import {
	generateMnemonicSecretCommand,
	generateAES256SecretCommand,
	recoverAES256SecretCommand,
} from '@/bin/commands/secrets/aes256.js';
import {
	generateEd25519KeyPairCommand,
	recoverEd25519KeyPairCommand,
} from '@/bin/commands/keys/ed25519.js';
import { generateMnemonic } from '@/bin/commands/mnemonic.js';

const program = new Command();

const commands = [
	generateMnemonic,
	generateEd25519KeyPairCommand,
	recoverEd25519KeyPairCommand,
	generateMLDSA65KeyPairCommand,
	recoverMLDSA65KeyPairCommand,
	generateEd25519MLDSA65KeyPairCommand,
	recoverEd25519MLDSA65KeyPairCommand,
	generateAES256SecretCommand,
	recoverAES256SecretCommand,
	generateMnemonicSecretCommand,
];

commands.forEach(c => c(program));

program.parse();
