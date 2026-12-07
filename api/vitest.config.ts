/**
 * @file vitest.config.ts
 * @brief Complete API source coverage; executable entrypoints remain in the denominator.
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		coverage: {
			provider: 'v8',
			include: ['src/**/*.ts'],
			reporter: ['text-summary', 'json-summary', 'html'],
			thresholds: { lines: 85.01, statements: 85.01 }
		}
	}
});
