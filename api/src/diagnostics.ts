/**
 * @file diagnostics.ts
 * @brief Coalesced operator diagnostics with deadlines, bounded work and no telemetry.
 */
import type { StorageProvider } from './media/storage.js';

export interface DependencyStatus {
	status: 'ok' | 'unavailable' | 'unsupported';
	latencyMs: number;
}
export interface Diagnostics {
	database: DependencyStatus;
	storage: DependencyStatus;
	memory: { rssBytes: number; heapUsedBytes: number; heapTotalBytes: number };
}

/** @brief Limits each dependency to one outstanding probe, even after response timeout. @param check Read-only dependency operation. @param timeoutMs Response deadline. @return Coalesced probe. */
function boundedProbe(check: ((signal: AbortSignal) => Promise<void>) | undefined, timeoutMs: number) {
	let pending: Promise<DependencyStatus> | undefined;
	return async (): Promise<DependencyStatus> => {
		if (!check) { return { status: 'unsupported', latencyMs: 0 }; }
		const start = performance.now();
		pending ??= Promise.resolve().then(() => check(AbortSignal.timeout(timeoutMs)))
			.then((): DependencyStatus => ({ status: 'ok', latencyMs: Math.round(performance.now() - start) }),
				(): DependencyStatus => ({ status: 'unavailable', latencyMs: Math.round(performance.now() - start) }))
			.finally(() => { pending = undefined; });
		let timer: ReturnType<typeof setTimeout> | undefined;
		try {
			return await Promise.race([pending, new Promise<DependencyStatus>((resolve) => {
				timer = setTimeout(() => resolve({ status: 'unavailable', latencyMs: timeoutMs }), timeoutMs);
			})]);
		} finally { clearTimeout(timer); }
	};
}

/** @brief Samples dependencies on demand, caching for two seconds without background jobs. @param database Constant-cost SQL operation. @param media Storage seam. @param timeoutMs Per-probe deadline. @return Private snapshot loader. */
export function createDiagnostics(database: () => Promise<void>, media: StorageProvider, timeoutMs = 2000) {
	const dbProbe = boundedProbe(database, timeoutMs);
	const storageProbe = boundedProbe(media.probe ? (signal) => media.probe!(signal) : undefined, timeoutMs);
	let cached: Promise<Diagnostics> | undefined;
	let expires = 0;
	return (): Promise<Diagnostics> => {
		if (cached && Date.now() < expires) { return cached; }
		expires = Date.now() + 2000;
		cached = Promise.all([dbProbe(), storageProbe()]).then(([database, storage]) => {
			const { rss, heapUsed, heapTotal } = process.memoryUsage();
			return { database, storage, memory: { rssBytes: rss, heapUsedBytes: heapUsed, heapTotalBytes: heapTotal } };
		});
		return cached;
	};
}
