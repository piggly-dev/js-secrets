/* eslint-disable no-console */
import { Command } from 'commander';
import chalk from 'chalk';

import type { AvailableKeyPairAlgorithm } from '@/types/index.js';

import { generateKeyPair, recoverKeyPair } from '@/core/index.js';
import { parseFileName, parseAbspath } from '@/utils/index.js';
import { remove } from '@/utils/indexes.js';
import { exists } from '@/utils/file.js';

/**
 * Create the command to generate a key-pair based on a mnemonic phrase.
 *
 * @param algorithm - The key pair algorithm.
 * @param pem - Whether the algorithm supports the PEM format.
 * @returns The command factory.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export function createGenerateKeyPairCommand(
	algorithm: AvailableKeyPairAlgorithm,
	pem: boolean = true,
) {
	return (program: Command) => {
		program
			.command(`generate:${algorithm}`)
			.description(
				`Generates a key-pair based on a mnemonic phrase. It will use the ${algorithm} algorithm.`,
			)
			.argument('<name>', 'Name of the key.')
			.option(
				'-p, --path <path>',
				'Path to save the key. Default is current directory. If relative, it will be relative to current directory.',
			)
			.option('-w, --password <password>', 'Password for seed generation.')
			.option(
				'-l, --language <language>',
				'Language of mnemonic. Only english is available.',
				'english',
			)
			.option(
				'-s, --strength <strength>',
				'Strength of mnemonic. Default is 128.',
				'128',
			)
			.option(
				'-v, --version <version>',
				'Version of the key. Should be an integer. Default is 1.',
				'1',
			)
			.option(
				'-x, --index <index>',
				'Index name. Will store the key in a JSON index. If not provided, index will not be created.',
			)
			.option(
				'-f, --format <format>',
				pem
					? 'Format of the key: pem or raw. Default is raw.'
					: 'Format of the key: only raw is available.',
				'raw',
			)
			.action(async (n, op) => {
				try {
					const version = parseInt(op.version, 10);
					const key_name = parseFileName(n);
					const index_name = op.index ? parseFileName(op.index) : undefined;
					const abspath = parseAbspath(process.cwd(), op.path);
					let format = op.format;

					switch (format) {
						case 'pem':
							if (pem === false) {
								throw Error(`Format pem not supported for ${algorithm}.`);
							}

							format = 'pem';
							break;
						case 'raw':
							format = 'raw';
							break;
						default:
							throw Error(`Format ${format} not supported.`);
					}

					if (exists(abspath) === false) {
						throw Error(
							`"Path ${abspath} does not exist. Please create it first."`,
						);
					}

					const generated = await generateKeyPair(
						algorithm,
						abspath,
						key_name,
						{
							format,
							index_name,
							mnemonic: {
								language: op.language,
								strength: parseInt(op.strength, 10),
							},
							seed: {
								password: op.password,
							},
							version,
						},
					);

					console.log(
						chalk.green('Public key generated at:'),
						generated.files.pk,
					);
					console.log(
						chalk.green('Secret key generated at:'),
						generated.files.sk,
					);

					if (generated.files.index) {
						console.log(
							chalk.green('Key pair indexed at:'),
							generated.files.index,
						);
					}

					console.log(chalk.green('Mnemonic:'), generated.mnemonic, '\n');

					console.log(
						chalk.yellow(
							'Keep the mnemonic safe! It can be used to recover the key pair.',
						),
					);
				} catch (error: any) {
					console.error(chalk.red(error.message));
					return process.exit(1);
				}

				return process.exit(0);
			});
	};
}

/**
 * Create the command to recover a key-pair from a mnemonic and save it to a
 * file. It will remove the previous key from index when index is set.
 *
 * @param algorithm - The key pair algorithm.
 * @param pem - Whether the algorithm supports the PEM format.
 * @returns The command factory.
 * @since 0.10.0
 * @author Caique Araujo <caique@piggly.com.br>
 */
export function createRecoverKeyPairCommand(
	algorithm: AvailableKeyPairAlgorithm,
	pem: boolean = true,
) {
	return (program: Command) => {
		program
			.command(`recover:${algorithm}`)
			.description(
				'Recovers a key-pair from a mnemonic and save it to a file. It will remove the previous key from index when index is set.',
			)
			.argument('<name>', 'Name of the key.')
			.option('-p, --path <path>', 'Path to save the key.')
			.option('-m, --mnemonic <mnemonic>', 'Mnemonic to recover the key.')
			.option('-w, --password <password>', 'Password for seed generation.')
			.option(
				'-v, --version <version>',
				'Version of the key. Should be an integer. Default is 1.',
				'1',
			)
			.option(
				'-x, --index <index>',
				'Index name. Will store the key in a JSON index. If not provided, it will not collected from index.',
			)
			.option(
				'-f, --format <format>',
				pem
					? 'Format of the key: pem or raw. Default is raw.'
					: 'Format of the key: only raw is available.',
				'raw',
			)
			.action(async (n, op) => {
				try {
					const { mnemonic } = op;

					if (mnemonic === undefined || mnemonic === '') {
						throw Error('Mnemonic is required.');
					}

					const key_name = parseFileName(n);
					const index_name = op.index ? parseFileName(op.index) : undefined;
					const abspath = parseAbspath(process.cwd(), op.path);
					const version = parseInt(op.version, 10);
					let format = op.format;

					switch (format) {
						case 'pem':
							if (pem === false) {
								throw Error(`Format pem not supported for ${algorithm}.`);
							}

							format = 'pem';
							break;
						case 'raw':
							format = 'raw';
							break;
						default:
							throw Error(`Format ${format} not supported.`);
					}

					if (index_name) {
						await remove('keypairs', abspath, index_name, version);
					}

					const generated = await recoverKeyPair(
						algorithm,
						mnemonic,
						abspath,
						key_name,
						{
							format,
							index_name,
							seed: {
								password: op.password,
							},
							version,
						},
					);

					console.log(
						chalk.green('Public key recovered at:'),
						generated.files.pk,
					);
					console.log(
						chalk.green('Secret key recovered at:'),
						generated.files.sk,
					);

					if (generated.files.index) {
						console.log(
							chalk.green('Key pair reindexed at:'),
							generated.files.index,
						);
					}

					console.log(chalk.green('Mnemonic:'), generated.mnemonic, '\n');

					console.log(
						chalk.yellow(
							'Keep the mnemonic safe! It can be used again to recover the key pair.',
						),
					);
				} catch (error: any) {
					console.error(chalk.red(error.message));
					return process.exit(1);
				}

				return process.exit(0);
			});
	};
}
