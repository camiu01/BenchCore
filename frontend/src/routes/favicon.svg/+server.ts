/**
 * @file +server.ts
 * @brief BenchCore favicon: a dark bench sheet with the accent "BC" stamp.
 */
import type { RequestHandler } from './$types';

const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#14181f"/><rect x="5" y="5" width="54" height="54" rx="6" fill="none" stroke="#ff6b54" stroke-width="3"/><text x="32" y="42" text-anchor="middle" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="26" font-weight="700" fill="#ff6b54">BC</text></svg>`;

/**
 * @brief Serves the static SVG icon with a long browser cache.
 * @return SVG response.
 */
export const GET: RequestHandler = () =>
	new Response(ICON, {
		headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=86400' }
	});
