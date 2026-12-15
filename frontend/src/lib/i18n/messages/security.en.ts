/**
 * @file security.en.ts
 * @brief English account security and audit vocabulary.
 */
export const securityEn = {
	'security.title': 'Account security',
	'security.description': 'Manage device sessions and administrator two-factor authentication.',
	'security.account': 'Account',
	'security.audit': 'Security log',
	'security.logoutAll': 'Sign out on every device',
	'security.logoutHelp': 'Revokes all current sessions. You will need to sign in again.',
	'security.totp': 'Two-factor authentication',
	'security.totpHelp':
		'Use a TOTP authenticator with six-digit codes that change every 30 seconds. Activation and removal sign out every device.',
	'security.enabled': 'Enabled',
	'security.disabled': 'Not enabled',
	'security.unavailable':
		'Two-factor enrollment is unavailable. Ask your operator to configure AUTH_TOTP_KEY.',
	'security.offline': 'Security settings are unavailable. Try again later.',
	'security.password': 'Current password',
	'security.code': 'Authenticator code',
	'security.loginCodeHelp': 'Required only if you have enabled two-factor authentication.',
	'security.enroll': 'Set up authenticator',
	'security.manualKey': 'Manual setup key',
	'security.qrLabel': 'QR code for authenticator setup',
	'security.qrHelp':
		'In Google Authenticator or another TOTP app, add an account and scan this QR. The QR contains your secret: do not share it or save it in a public screenshot.',
	'security.setupHelp':
		'Scan the QR or enter the manual key in your authenticator, then enter a code and your password below. This setup expires in ten minutes. Keep your device and the setup key private.',
	'security.enable': 'Confirm and enable',
	'security.disable': 'Disable two-factor authentication',
	'security.freshCode': 'Wait for a new code after signing in. Each code can be used only once.',
	'security.auditHelp':
		'Identifier-only history of account changes, password rotation, session revocation, moderation and post deletion. Credentials and post bodies are never recorded.',
	'security.auditEmpty': 'No security events on this page.',
	'security.auditAction': 'Event',
	'security.auditTime': 'Time',
	'security.auditActor': 'Actor',
	'security.auditTarget': 'Target',
	'security.auditCount': 'Count',
	'security.operator': 'Operator / system',
	'security.previous': 'Previous',
	'security.next': 'Next',
	'security.bulkTitle': 'Delete selected records',
	'security.bulkHelp':
		'Select records on this page, then type DELETE. This permanently deletes the selection and records the operation in the security log.',
	'security.selectPost': 'Select {title}',
	'security.confirmDelete': 'Type DELETE to confirm',
	'security.deleteSelected': 'Permanently delete selected',
	'security.deleted': '{count} records deleted.',
	'security.tokens.title': 'API tokens | BenchCore',
	'security.tokens.description': 'Personal tokens for MCP clients.',
	'security.tokens.heading': 'API TOKENS',
	'security.tokens.sub':
		'Personal tokens that let MCP clients such as Claude read and edit this blog. Treat them like passwords.',
	'security.tokens.nav': 'tokens',
	'security.tokens.count': 'TOKENS: {count}',
	'security.tokens.offline': 'Token service unavailable.',
	'security.tokens.empty': 'No tokens yet.',
	'security.tokens.scopeRead': 'Read only',
	'security.tokens.scopeAdmin': 'Read and write',
	'security.tokens.created': 'Created {date}',
	'security.tokens.lastUsed': 'last used {date}',
	'security.tokens.neverUsed': 'never used',
	'security.tokens.revoke': 'REVOKE',
	'security.tokens.createTitle': 'NEW TOKEN',
	'security.tokens.name': 'Name (e.g. Claude Desktop)',
	'security.tokens.scope': 'Permissions',
	'security.tokens.create': 'CREATE TOKEN',
	'security.tokens.copyOnce': 'Copy this token now: it will not be shown again.',
	'security.tokens.endpoint': 'MCP endpoint',
	'security.tokens.invalid': 'Enter a name of up to 80 characters.',
	'security.tokens.failed': 'The token could not be changed. Try again.'
} as const;
