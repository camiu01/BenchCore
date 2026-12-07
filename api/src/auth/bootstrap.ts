/**
 * @file bootstrap.ts
 * @brief Operator-authorized first administrator provisioning without public setup races.
 */
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { registrationSchema } from './accounts.js';
import { hashPassword } from './password.js';
import type { UserRepository } from '../db/repositories.js';

export const bootstrapSchema = registrationSchema.extend({
	token: z.string().regex(/^[a-f0-9]{64}$/)
});

/** @brief Validates an optional operator-provided credential digest. @param env Private settings. @return Setup configuration or undefined. */
export function configuredBootstrap(env: NodeJS.ProcessEnv): { tokenHash: string } | undefined {
	const tokenHash = env['BOOTSTRAP_TOKEN_HASH'];
	if (tokenHash === undefined) { return undefined; }
	if (!/^[a-f0-9]{64}$/.test(tokenHash)) { throw new Error('BOOTSTRAP_TOKEN_HASH must be a SHA-256 hexadecimal digest'); }
	return { tokenHash };
}

/** @brief Claims setup only after verifying the private operator credential. @param users Persistence. @param tokenHash Configured digest. @param input Validated private fields. @return Whether setup completed. */
export async function bootstrapAdministrator(users: UserRepository, tokenHash: string,
	input: z.infer<typeof bootstrapSchema>): Promise<boolean> {
	const digest = createHash('sha256').update(input.token).digest();
	if (!timingSafeEqual(digest, Buffer.from(tokenHash, 'hex'))) { return false; }
	if (!await users.canBootstrap()) { return false; }
	return users.bootstrap({
		id: randomUUID(), username: input.username, email: input.email, name: input.name,
		passwordHash: await hashPassword(input.password), role: 'admin'
	});
}
