/**
 * @file setup.ts
 * @brief First-run administrator messages without exposing operator configuration.
 */
export const setupEn = {
	'setup.title': 'FIRST ADMINISTRATOR',
	'setup.description': 'One-time operator-authorized installation setup.',
	'setup.instructions':
		'Enter the private setup token supplied by your operator. Storage credentials remain in the server environment and cannot be changed here. After completion, setup is permanently disabled.',
	'setup.token': 'One-time setup token',
	'setup.submit': 'CREATE ADMINISTRATOR',
	'setup.unavailable':
		'Setup is disabled, already completed, or the private token or account details were rejected.',
	'setup.storage':
		'Configure and verify MEDIA_STORAGE and its private settings on the server before continuing.'
} as const;

export const setupIt: Record<keyof typeof setupEn, string> = {
	'setup.title': 'PRIMO AMMINISTRATORE',
	'setup.description': 'Configurazione iniziale autorizzata dall’operatore.',
	'setup.instructions':
		'Inserisci il token privato fornito dall’operatore. Le credenziali dello storage rimangono nell’ambiente del server e non possono essere modificate qui. Dopo il completamento, la configurazione viene disabilitata definitivamente.',
	'setup.token': 'Token di configurazione monouso',
	'setup.submit': 'CREA AMMINISTRATORE',
	'setup.unavailable':
		'La configurazione è disabilitata, già completata, oppure il token privato o i dati dell’account sono stati rifiutati.',
	'setup.storage':
		'Configura e verifica MEDIA_STORAGE e le relative impostazioni private sul server prima di continuare.'
};
