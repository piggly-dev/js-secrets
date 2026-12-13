import globals from 'globals';
import pluginJs from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import perfectionist from 'eslint-plugin-perfectionist';
import { importX } from 'eslint-plugin-import-x';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import { defineConfig } from 'eslint/config';

export default defineConfig([
	pluginJs.configs.recommended,
	...tseslint.configs.recommended,
	importX.flatConfigs.recommended,
	importX.flatConfigs.typescript,
	perfectionist.configs['recommended-line-length'],
	prettier,
	{ files: ['**/*.{js,mjs,cjs,ts}'] },
	{
		ignores: [
			'build',
			'coverage',
			'node_modules',
			'vitest.config.mts',
			'*.d.ts',
			'**/*.config.js',
			'**/*.config.cjs',
			'**/*.config.mjs',
			'**/fixESM.cjs',
			'**/fixTypes.cjs',
		],
	},
	{
		languageOptions: {
			globals: globals.node,
			parser: tseslint.parser,
			ecmaVersion: 'latest',
			sourceType: 'module',

			parserOptions: {
				ecmaFeatures: {
					jsx: false,
				},

				projectService: true,
			},
		},

		settings: {
			'import-x/resolver-next': [
				createTypeScriptImportResolver({
					alwaysTryTypes: true,
					project: './tsconfig.json',
				}),
			],
		},
	},
	{
		rules: {
			'class-methods-use-this': 'off',
			'import-x/prefer-default-export': 'off',
			'import-x/no-named-as-default': 'off',
			'import-x/no-named-as-default-member': 'off',
			'max-classes-per-file': 'off',
			'max-statements': ['error', 45],
			'no-console': 'warn',
			'no-underscore-dangle': 'off',
			'@typescript-eslint/no-deprecated': 'error',
			'@typescript-eslint/no-explicit-any': 'off',
			'@typescript-eslint/no-throw-literal': 'off',
			'@typescript-eslint/naming-convention': 'off',
			'@typescript-eslint/no-unused-vars': [
				'warn',
				{
					varsIgnorePattern: '^_(.+)?$',
					argsIgnorePattern: '^_(.+)?$',
					caughtErrorsIgnorePattern: '^_(.+)?$',
				},
			],
			'import-x/extensions': [
				'error',
				'ignorePackages',
				{
					ts: 'never',
				},
			],
			'perfectionist/sort-imports': [
				'error',
				{
					type: 'line-length',
					order: 'desc',
					ignoreCase: true,
					specialCharacters: 'keep',
					groups: [
						['builtin', 'value-builtin'],
						['external', 'value-external'],
						['type-external', 'type-import'],
						['type-internal', 'type-parent', 'type-sibling', 'type-index'],
						['value-internal', 'internal'],
						[
							'value-parent',
							'value-sibling',
							'value-index',
							'parent',
							'sibling',
							'index',
						],
						'side-effect',
						'style',
						'unknown',
					],
					newlinesBetween: 1,
					internalPattern: ['^@/'],
					environment: 'node',
				},
			],
			'perfectionist/sort-classes': [
				'error',
				{
					type: 'alphabetical',
					order: 'asc',
					ignoreCase: true,
					specialCharacters: 'keep',
					partitionByComment: false,
					groups: [
						'index-signature',
						'static-property',
						['protected-property', 'protected-accessor-property'],
						['private-property', 'private-accessor-property'],
						['property', 'accessor-property'],
						'constructor',
						['get-method', 'set-method'],
						'method',
						'protected-method',
						'private-method',
						'static-method',
						'static-block',
						'unknown',
					],
					customGroups: [],
				},
			],
			'perfectionist/sort-object-types': [
				'error',
				{
					type: 'alphabetical',
					order: 'asc',
					ignoreCase: true,
					specialCharacters: 'keep',
					partitionByComment: true,
					partitionByNewLine: true,
					groups: ['ids', 'top', 'unknown', 'bottom'],
					customGroups: [
						{
							groupName: 'ids',
							selector: 'property',
							elementNamePattern: ['_id', 'id'],
						},
						{
							groupName: 'top',
							selector: 'property',
							elementNamePattern: ['^_.*_at'],
						},
						{
							groupName: 'bottom',
							selector: 'property',
							elementNamePattern: ['^_.*_at', '^.*_at'],
						},
					],
				},
			],
			'perfectionist/sort-objects': [
				'error',
				{
					type: 'alphabetical',
					order: 'asc',
					ignoreCase: true,
					specialCharacters: 'keep',
					partitionByComment: true,
					partitionByNewLine: true,
					styledComponents: true,
					groups: ['ids', 'top', 'unknown', 'bottom'],
					customGroups: [
						{
							groupName: 'ids',
							selector: 'property',
							elementNamePattern: ['_id', 'id'],
						},
						{
							groupName: 'top',
							selector: 'property',
							elementNamePattern: ['^_.*_at'],
						},
						{
							groupName: 'bottom',
							selector: 'property',
							elementNamePattern: ['^_.*_at', '^.*_at'],
						},
					],
				},
			],
			'perfectionist/sort-intersection-types': [
				'error',
				{
					type: 'alphabetical',
					order: 'asc',
					ignoreCase: true,
					specialCharacters: 'keep',
					partitionByComment: true,
					partitionByNewLine: true,
				},
			],
			'perfectionist/sort-modules': [
				'error',
				{
					type: 'alphabetical',
					order: 'asc',
					ignoreCase: true,
					specialCharacters: 'keep',
					partitionByComment: true,
				},
			],
			'perfectionist/sort-exports': [
				'error',
				{
					type: 'alphabetical',
					order: 'asc',
					ignoreCase: true,
					specialCharacters: 'keep',
					partitionByComment: true,
				},
			],
			'perfectionist/sort-interfaces': [
				'error',
				{
					type: 'alphabetical',
					order: 'asc',
					ignoreCase: true,
					specialCharacters: 'keep',
					partitionByComment: true,
					partitionByNewLine: true,
				},
			],
		},
	},
]);
