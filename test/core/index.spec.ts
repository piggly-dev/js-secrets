import type {
	GenerateKeyPairOptions,
	GenerateSecretOptions,
} from '@/types/index.js';

import {
	supportsEncryptAlgorithm,
	supportsKeyAlgorithm,
	generateKeyPair,
	recoverKeyPair,
	generateSecret,
} from '@/core/index.js';
import { keyPairsToFile, secretToFile } from '@/utils/keys.js';
import * as hybrid from '@/core/keys/ed25519-mldsa65.js';
import * as ed25519 from '@/core/keys/ed25519.js';
import * as mldsa65 from '@/core/keys/mldsa65.js';
import { mnemonic, seed } from '@/utils/index.js';
import * as aes from '@/core/secrets/aes256.js';

jest.mock('@/utils/keys.js', () => ({
	keyPairsToFile: jest.fn(),
	secretToFile: jest.fn(),
}));

jest.mock('@/utils/index.js', () => ({
	mnemonic: jest.fn(),
	seed: jest.fn(),
}));

jest.mock('@/core/keys/ed25519.js', () => ({
	generateKeyPair: jest.fn(),
}));

jest.mock('@/core/keys/mldsa65.js', () => ({
	generateKeyPair: jest.fn(),
}));

jest.mock('@/core/keys/ed25519-mldsa65.js', () => ({
	generateKeyPair: jest.fn(),
}));

jest.mock('@/core/secrets/aes256.js', () => ({
	generateSecret: jest.fn(),
}));

describe('core -> index', () => {
	const mockPath = '/mock/path';
	const mockKeyName = 'testKey';
	const mockVersion = 1;
	const mockMnemonic = 'test mnemonic';
	const mockSeed = Buffer.from('test seed');
	const mockSecret = Buffer.from('mock secret data');
	const mockKeys = {
		pk: Buffer.from('mock public key data'),
		sk: Buffer.from('mock secret key data'),
	};

	beforeEach(() => {
		jest.clearAllMocks();
		(mnemonic as jest.Mock).mockReturnValue(mockMnemonic);
		(seed as jest.Mock).mockResolvedValue(mockSeed);
		(ed25519.generateKeyPair as jest.Mock).mockReturnValue(mockKeys);
		(aes.generateSecret as jest.Mock).mockReturnValue(mockSecret);
		(keyPairsToFile as jest.Mock).mockResolvedValue({
			index: 'mock/index/path',
			name: mockKeyName,
			pk: 'mock/pk/path',
			sk: 'mock/sk/path',
			version: mockVersion,
		});
		(secretToFile as jest.Mock).mockResolvedValue({
			file: 'mock/file/path',
			index: 'mock/index/path',
			name: mockKeyName,
			version: mockVersion,
		});
	});

	describe('supportsKeyAlgorithm', () => {
		it('should return true for supported algorithms', () => {
			expect(supportsKeyAlgorithm('ed25519')).toBe(true);
			expect(supportsKeyAlgorithm('ml-dsa-65')).toBe(true);
			expect(supportsKeyAlgorithm('ed25519-ml-dsa-65')).toBe(true);
		});

		it('should return false for unsupported algorithms', () => {
			expect(supportsKeyAlgorithm('rsa')).toBe(false);
		});
	});

	describe('generateKeyPair', () => {
		it('should generate a key pair', async () => {
			const options: GenerateKeyPairOptions = {
				mnemonic: { language: 'english' },
				seed: { password: 'test password' },
				version: mockVersion,
			};

			const result = await generateKeyPair(
				'ed25519',
				mockPath,
				mockKeyName,
				options,
			);

			expect(mnemonic).toHaveBeenCalledWith(options.mnemonic);
			expect(seed).toHaveBeenCalledWith(mockMnemonic, options.seed);
			expect(ed25519.generateKeyPair).toHaveBeenCalledWith(mockSeed);
			expect(keyPairsToFile).toHaveBeenCalledWith(
				mockPath,
				mockKeyName,
				mockKeys,
				{ ...options, algorithm: 'ed25519' },
			);
			expect(result).toEqual({
				files: {
					index: 'mock/index/path',
					name: mockKeyName,
					pk: 'mock/pk/path',
					sk: 'mock/sk/path',
					version: mockVersion,
				},
				mnemonic: mockMnemonic,
			});
		});

		it.each([
			['ml-dsa-65', () => mldsa65.generateKeyPair],
			['ed25519-ml-dsa-65', () => hybrid.generateKeyPair],
		])('should generate a %s key pair', async (algorithm, generator) => {
			(generator() as jest.Mock).mockReturnValue(mockKeys);

			const options: GenerateKeyPairOptions = {
				format: 'raw',
				mnemonic: { language: 'english' },
				seed: { password: 'test password' },
				version: mockVersion,
			};

			await generateKeyPair(algorithm, mockPath, mockKeyName, options);

			expect(generator()).toHaveBeenCalledWith(mockSeed);
			expect(ed25519.generateKeyPair).not.toHaveBeenCalled();
			expect(keyPairsToFile).toHaveBeenCalledWith(
				mockPath,
				mockKeyName,
				mockKeys,
				{ ...options, algorithm },
			);
		});

		it('should throw an error for unsupported algorithms', async () => {
			const options: GenerateKeyPairOptions = {
				mnemonic: { language: 'english' },
				seed: { password: 'test password' },
				version: mockVersion,
			};

			await expect(
				generateKeyPair('rsa', mockPath, mockKeyName, options),
			).rejects.toThrow('Algorithm rsa not supported.');
		});
	});

	describe('recoverKeyPair', () => {
		it('should recover a key pair', async () => {
			const options: Omit<GenerateKeyPairOptions, 'mnemonic'> = {
				seed: { password: 'test password' },
				version: mockVersion,
			};

			const result = await recoverKeyPair(
				'ed25519',
				mockMnemonic,
				mockPath,
				mockKeyName,
				options,
			);

			expect(seed).toHaveBeenCalledWith(mockMnemonic, options.seed);
			expect(ed25519.generateKeyPair).toHaveBeenCalledWith(mockSeed);
			expect(keyPairsToFile).toHaveBeenCalledWith(
				mockPath,
				mockKeyName,
				mockKeys,
				{ ...options, algorithm: 'ed25519', replace: true },
			);
			expect(result).toEqual({
				files: {
					index: 'mock/index/path',
					name: mockKeyName,
					pk: 'mock/pk/path',
					sk: 'mock/sk/path',
					version: mockVersion,
				},
				mnemonic: mockMnemonic,
			});
		});

		it('should throw an error for unsupported algorithms', async () => {
			const options: Omit<GenerateKeyPairOptions, 'mnemonic'> = {
				seed: { password: 'test password' },
				version: mockVersion,
			};

			await expect(
				recoverKeyPair('rsa', mockMnemonic, mockPath, mockKeyName, options),
			).rejects.toThrow('Algorithm rsa not supported.');
		});
	});

	describe('supportsEncryptAlgorithm', () => {
		it('should return true for supported algorithms', () => {
			expect(supportsEncryptAlgorithm('aes256')).toBe(true);
		});

		it('should return false for unsupported algorithms', () => {
			expect(supportsEncryptAlgorithm('des')).toBe(false);
		});
	});

	describe('generateSecret', () => {
		it('should generate a secret', async () => {
			const options: GenerateSecretOptions = {
				seed: { password: 'test password' },
				version: mockVersion,
			};

			const result = await generateSecret(
				'aes256',
				mockMnemonic,
				mockPath,
				mockKeyName,
				options,
			);

			expect(seed).toHaveBeenCalledWith(mockMnemonic, options.seed);
			expect(aes.generateSecret).toHaveBeenCalledWith(mockSeed);
			expect(secretToFile).toHaveBeenCalledWith(
				mockPath,
				mockKeyName,
				mockSecret,
				options,
			);
			expect(result).toEqual({
				files: {
					file: 'mock/file/path',
					index: 'mock/index/path',
					name: mockKeyName,
					version: mockVersion,
				},
				mnemonic: mockMnemonic,
			});
		});

		it('should throw an error for unsupported algorithms', async () => {
			const options: GenerateSecretOptions = {
				seed: { password: 'test password' },
				version: mockVersion,
			};

			await expect(
				generateSecret('des', mockMnemonic, mockPath, mockKeyName, options),
			).rejects.toThrow('Algorithm des not supported.');
		});
	});
});
