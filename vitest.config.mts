import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

export default defineConfig({
	resolve: {
		alias: {
			'@': fileURLToPath(new URL('./src', import.meta.url)),
			'#': fileURLToPath(new URL('./test', import.meta.url)),
		},
	},
	test: {
		coverage: {
			exclude: ['test/**', 'build/**'],
			include: ['src/**/*.ts'],
			provider: 'v8',
			reporter: ['json-summary', 'text', 'lcov'],
			thresholds: { branches: 60, functions: 60, lines: 60, statements: 60 },
		},
		environment: 'node',
		globals: true,
		projects: [
			{
				extends: true,
				test: {
					include: ['test/**/*.spec.ts', 'src/**/*.spec.ts'],
					name: 'unit',
				},
			},
		],
		testTimeout: 30000,
	},
});
