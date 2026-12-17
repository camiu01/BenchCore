/**
 * @file pages.en.ts
 * @brief Public information, recovery pages and footer vocabulary.
 */
export const pagesEn = {
	'pages.footer.navigation': 'Site information and feeds',
	'pages.about.label': 'About',
	'pages.help.label': 'Help',
	'pages.privacy.label': 'Privacy',
	'pages.cookies.label': 'Cookies',
	'pages.rss.label': 'RSS feed',
	'pages.sitemap.label': 'Sitemap',
	'pages.about.title': 'About BenchCore',
	'pages.about.description':
		'Research notes, embedded systems and circuit experiments in an open-source engineering log.',
	'pages.about.intro':
		'Bench-testing, Embedded Networks, & Circuit Hacks: Centralized Open-source Research Engine.',
	'pages.about.researchTitle': 'A place for research notes',
	'pages.about.research':
		'BenchCore brings engineering notes and experiments into a searchable archive. Articles can connect through topics, related records and links, so you can follow an idea across more than one post.',
	'pages.about.readingTitle': 'Read and explore',
	'pages.about.reading':
		'Browse the archive, search for a subject or explore the connection graph. Public records are open to everyone. Some published records require a reader account; drafts and archived records are not public.',
	'pages.about.sourceTitle': 'Open-source software',
	'pages.about.source':
		'The platform source is available under the GNU AGPL-3.0-or-later license. It is built with SvelteKit, a TypeScript API and PostgreSQL. There are no built-in advertising or analytics scripts.',
	'pages.about.rights':
		'For reuse of an article or attachment, check the license stated by its author. The software license is not a blanket permission for every upload.',
	'pages.about.sourceLink': 'View the source',
	'pages.help.title': 'Reader guide',
	'pages.help.description':
		'Find articles, follow connections, use your account and recover from common problems.',
	'pages.help.intro':
		'A few useful routes through the archive, plus help with accounts and comments.',
	'pages.help.findTitle': 'Find a record',
	'pages.help.find':
		'Search the archive by title or subject. Combine topic filters with AND to require every selected topic, or OR to match any of them. You can also browse topics or use the graph to follow connected records.',
	'pages.help.accountTitle': 'Accounts and restricted records',
	'pages.help.account':
		'Register a reader account to open reader-only articles. Change your password in Account. Account security lets you sign out on every device; administrators can also set up an authenticator.',
	'pages.help.recovery':
		'Forgot your password? Request a recovery link. Email recovery must be enabled by the site operator. If it is unavailable, ask the operator for help. Never share passwords, session cookies or recovery links.',
	'pages.help.commentsTitle': 'Comments and likes',
	'pages.help.comments':
		'Comments enter a moderation queue and become public only after approval. Submit the information you are comfortable sharing publicly. Likes use a first-party browser cookie, not an advertising account.',
	'pages.help.feedTitle': 'Follow new records',
	'pages.help.feed':
		'Add the RSS feed to your preferred reader to follow published records. Reader-only records may appear with a public title, but their protected text is not included for guests.',
	'pages.help.problemTitle': 'Something is not working?',
	'pages.help.problem':
		'Check your connection and try again. If a record is missing, it may have moved or no longer be public. For a software bug, use the project issue tracker and include the page, steps and a screenshot with private information removed.',
	'pages.help.issuesLink': 'Report a software bug',
	'pages.help.passwordLink': 'Recover a password',
	'pages.help.accountLink': 'Open your account',
	'pages.privacy.title': 'Privacy and data',
	'pages.privacy.description':
		'Who handles data on BenchCore, what it collects, why, for how long and with which providers.',
	'pages.privacy.intro':
		'Notice under Articles 13 and 14 of Regulation (EU) 2016/679 (GDPR). Data controller: Lorenzo Camuso (Camiu), a private individual who runs this blog on a personal, non-commercial basis. Contact: lorenzo.camuso@gmail.com.',
	'pages.privacy.accountTitle': 'Account and security data',
	'pages.privacy.account':
		'An account stores its username, email, display name, role and account status. Passwords are stored as hashes. Session and recovery tokens are stored as hashes, and administrator authenticator secrets are encrypted.',
	'pages.privacy.audit':
		'The security log contains event names, actor and target identifiers, counts and timestamps. It does not record passwords, tokens, email addresses, IP addresses or article bodies. Only administrators can view it.',
	'pages.privacy.publicTitle': 'Public contributions',
	'pages.privacy.public':
		'Approved comments show the submitted name, text and date. Article content and attachments can also be public. Do not put private contact details or secrets in a contribution intended for publication.',
	'pages.privacy.likes':
		'Likes store a hash derived from a browser token. Comment submission limits temporarily track IP addresses and session-token hashes in process memory; these counters are not part of the security log.',
	'pages.privacy.browserTitle': 'Browser storage',
	'pages.privacy.browser':
		'First-party cookies support login, language selection and likes. Local storage remembers your theme and whether you dismissed the cookie notice. BenchCore does not include advertising or analytics scripts.',
	'pages.privacy.providersTitle':
		'Providers and transfers',
	'pages.privacy.providers':
		'Only the technical providers that are needed: site hosting (Vercel Inc., United States; functions run in Paris), database (Aiven Oy, Finland), image storage (Cloudflare R2, Cloudflare Inc., United States) and email for password recovery and the newsletter (Zoho Mail, Zoho Corporation B.V., Netherlands). Transfers to the United States rely on the EU-US Data Privacy Framework or standard contractual clauses (Articles 44-49 GDPR). Data is never sold or used for advertising. Images loaded from external URLs come from their provider, which receives your IP address.',
	'pages.privacy.controlTitle':
		'Your choices',
	'pages.privacy.control':
		'You can sign out, revoke all device sessions, change your password and clear browser storage. Clearing cookies does not delete your account. To delete your account or your contributions, write to lorenzo.camuso@gmail.com: I reply within 30 days.',
	'pages.privacy.warning':
		'Do not post private account details, passwords or recovery links in the public issue tracker.',
	'pages.privacy.purposesTitle':
		'Purposes and legal bases',
	'pages.privacy.purposes':
		'Accounts, sign-in, comments and likes provide the service you ask for (Art. 6(1)(b) GDPR). Password recovery, attempt limits, the security log and hosting logs protect the site and its accounts: legitimate interest (Art. 6(1)(f)). The newsletter relies on your consent (Art. 6(1)(a)), which you can withdraw at any time. Users are not profiled.',
	'pages.privacy.age':
		'You must be at least 14 years old to create an account (Art. 2-quinquies, Italian Legislative Decree 196/2003).',
	'pages.privacy.retentionTitle':
		'How long',
	'pages.privacy.retention':
		'Accounts and contributions: while the account exists, then deleted on request within 30 days. Sessions: 30 days. Newsletter subscription: until you unsubscribe. Security log: at most 12 months. Hosting logs: per the provider’s schedule, usually a few days.',
	'pages.privacy.rightsTitle':
		'Your rights',
	'pages.privacy.rights':
		'You can request access, rectification, erasure, restriction and portability of your data and object to processing (Articles 15-22 GDPR) by writing to lorenzo.camuso@gmail.com. You can also lodge a complaint with the Italian Data Protection Authority (Garante).',
	'pages.privacy.contact':
		'Email me',
	'pages.privacy.garante':
		'Garante privacy',
	'pages.terms.label':
		'Terms',
	'pages.terms.title':
		'Terms of use',
	'pages.terms.description':
		'Rules for accounts, comments and content published on BenchCore.',
	'pages.terms.intro':
		'BenchCore is a personal, non-commercial blog by Lorenzo Camuso. It is free to use; by creating an account you accept these rules.',
	'pages.terms.accountTitle':
		'Accounts',
	'pages.terms.account':
		'You must be at least 14 years old and use truthful details. You are responsible for your password. Accounts used for spam, abuse or breaches of these rules may be suspended or closed.',
	'pages.terms.commentsTitle':
		'Comments and moderation',
	'pages.terms.comments':
		'Comments are published after approval. Illegal, offensive or discriminatory content, spam, advertising and other people’s personal data are not allowed. Any comment may be rejected or removed. To report content, write to lorenzo.camuso@gmail.com.',
	'pages.terms.licenseTitle':
		'Content and licence',
	'pages.terms.license':
		'Your comments remain yours: by publishing them you grant a free, non-exclusive licence to display them on this site. Articles and attachments belong to their authors unless a licence is stated. BenchCore’s code is released under the AGPL-3.0 licence.',
	'pages.terms.liabilityTitle':
		'Liability',
	'pages.terms.liability':
		'Articles and projects are shared as they are, for information and without warranty. Working on circuits, batteries and power supplies carries risks: follow the instructions at your own risk. Changes to these rules are published on this page.',
	'pages.error.notFoundTitle': 'Page not found',
	'pages.error.notFoundDescription':
		'This address does not point to a public page. Start again from the archive or search for a record.',
	'pages.error.notFoundBody':
		'The link may be outdated, or the record may no longer be public. Check the address or use one of the routes below.',
	'pages.error.unavailableTitle': 'This page is unavailable',
	'pages.error.unavailableDescription':
		'The request could not be completed. Try again or return to the archive.',
	'pages.error.unavailableBody':
		'The site could not complete this request. Try reloading the page. If the problem continues, the reader guide has recovery steps.',
	'pages.error.deniedTitle': 'Access not available',
	'pages.error.deniedDescription': 'Your account cannot open this page.',
	'pages.error.deniedBody':
		'Sign in with an account that has access, or return to the public archive.',
	'pages.error.home': 'Back to index',
	'pages.error.archive': 'Browse articles',
	'pages.error.searchLabel': 'Search the archive',
	'pages.error.searchPlaceholder': 'Title or subject',
	'pages.error.searchSubmit': 'Search',
	'pages.error.retry': 'Reload this page',
	'pages.error.signIn': 'Sign in',
	'pages.cookies.likePurpose':
		'Remembers whether this browser liked a record. Created when you first use the like button.',
	'pages.cookies.likeDuration': 'Up to 1 year, or until you clear site data'
} as const;
