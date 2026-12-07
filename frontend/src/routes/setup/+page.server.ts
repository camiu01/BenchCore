/**
 * @file +page.server.ts
 * @brief Thin first-run page adapter; the API owns authorization and atomic provisioning.
 */
import { loadSetup, submitSetup } from '../../lib/server/setup.js';
import type { Actions, PageServerLoad } from './$types';

/** @brief Rejects disabled or completed setup. @return Safe page data. */
export const load: PageServerLoad = () => loadSetup();
export const actions: Actions = {
	/** @brief Forwards the private form without reflecting credentials. @param event Form request. @return Feedback or redirect. */
	default: ({ request }) => submitSetup(request)
};
