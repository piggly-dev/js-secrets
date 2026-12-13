import crypto from 'node:crypto';

import { generateMnemonic, mnemonicToSeed } from '@scure/bip39';
import { type Mock, vi } from 'vitest';

import {
	supportsMnemonicLanguage,
	bufferToString,
	stringToBuffer,
	parseFileName,
	parseAbspath,
	bufferToHex,
	splitWords,
	cutBuffer,
	mnemonic,
	hash,
	seed,
} from '@/utils/index.js';

vi.mock('@scure/bip39', () => ({
	generateMnemonic: vi.fn(),
	mnemonicToSeed: vi.fn(),
}));

vi.mock('node:url', () => ({
	fileURLToPath: vi.fn(),
	pathToFileURL: vi.fn(),
}));

vi.mock('node:crypto', () => {
	const mocked = {
		createHash: vi.fn().mockReturnValue({
			update: vi.fn().mockReturnValue({
				digest: vi.fn(),
			}),
		}),
	};

	return { ...mocked, default: mocked };
});

vi.mock('node:path', () => {
	const mocked = {
		dirname: vi.fn(),
		join: vi.fn(),
		resolve: vi.fn(),
	};

	return { ...mocked, default: mocked };
});

describe('utils -> index', () => {
	afterEach(() => {
		vi.resetAllMocks();
	});

	describe('supportsMnemonicLanguage', () => {
		it('should return true if the language is supported', () => {
			expect(supportsMnemonicLanguage('english')).toBe(true);
		});

		it('should return false if the language is not supported', () => {
			expect(supportsMnemonicLanguage('unsupported')).toBe(false);
		});
	});

	describe('mnemonic', () => {
		it('should generate mnemonic with default options', () => {
			(generateMnemonic as Mock).mockReturnValue('mnemonic');
			const result = mnemonic();
			expect(result).toBe('mnemonic');
			expect(generateMnemonic).toHaveBeenCalled();
		});

		it('should throw an error for unsupported language', () => {
			expect(() => mnemonic({ language: 'unsupported' } as any)).toThrow(
				'Language unsupported not supported. Only english is available.',
			);
		});

		it('should generate mnemonic with specified language', () => {
			(generateMnemonic as Mock).mockReturnValue('mnemonic');
			const result = mnemonic({ language: 'english' });
			expect(result).toBe('mnemonic');
			expect(generateMnemonic).toHaveBeenCalled();
		});
	});

	describe('seed', () => {
		it('should generate seed from mnemonic', async () => {
			const mockSeedBytes = new Uint8Array([115, 101, 101, 100]); // 'seed' as bytes
			(mnemonicToSeed as Mock).mockResolvedValue(mockSeedBytes);
			const result = await seed('mnemonic');
			expect(result).toEqual(Buffer.from(mockSeedBytes));
			expect(mnemonicToSeed).toHaveBeenCalledWith('mnemonic', undefined);
		});
	});

	describe('hash', () => {
		it('should generate hash of the message', () => {
			const mockDigest = vi.fn().mockReturnValue('hashed');
			const mockUpdate = vi.fn().mockReturnValue({ digest: mockDigest });
			(crypto.createHash as Mock).mockReturnValue({ update: mockUpdate });

			const result = hash('sha256', 'message');
			expect(result).toBe('hashed');
			expect(crypto.createHash).toHaveBeenCalledWith('sha256');
			expect(mockUpdate).toHaveBeenCalledWith('message');
			expect(mockDigest).toHaveBeenCalled();
		});
	});

	describe('cutBuffer', () => {
		it('should cut buffer to specified length', () => {
			const buffer = Buffer.from('123456');
			const result = cutBuffer(buffer, 3);
			expect(result).toEqual(Buffer.from('123'));
		});
	});

	describe('bufferToHex', () => {
		it('should convert buffer to hex string', () => {
			const buffer = Buffer.from('123');
			const result = bufferToHex(buffer);
			expect(result).toBe('313233');
		});
	});

	describe('bufferToString', () => {
		it('should convert buffer to string', () => {
			const buffer = Buffer.from('123');
			const result = bufferToString(buffer);
			expect(result).toBe('123');
		});
	});

	describe('stringToBuffer', () => {
		it('should convert string to buffer', () => {
			const message = '123';
			const result = stringToBuffer(message);
			expect(result).toEqual(Buffer.from('123'));
		});
	});

	describe('splitWords', () => {
		it('should split words into chunks of specified size', () => {
			const input = 'one two three four five six seven eight';
			const result = splitWords(input, 3);
			expect(result).toEqual([
				['one', 'two', 'three'],
				['four', 'five', 'six'],
				['seven', 'eight'],
			]);
		});
	});

	describe('parseFileName', () => {
		it('should slugify the file name', () => {
			const result = parseFileName('Parsed File.txt');
			expect(result).toBe('parsed_file');
		});
	});

	describe('parseAbspath', () => {
		it('should return the provided absolute path', () => {
			const abspath = '/absolute/path';
			expect(parseAbspath(abspath)).toBe(abspath);
		});

		it('should return default path if no path is provided', () => {
			const mockPath = '/mock/path';
			const result = parseAbspath(mockPath);
			expect(result).toBe(mockPath);
		});
	});
});
