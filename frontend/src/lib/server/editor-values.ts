/**
 * @file editor-values.ts
 * @brief Server-side editor form, date conversion and API payload validation.
 */
import { z } from 'zod';

export interface EditorValues {
	category?: string;
	title: string;
	slug: string;
	description: string;
	status: string;
	audience?: string;
	tags: string;
	publishedAt: string;
	publishAt: string;
	coverImage: string;
	content: string;
	titleEn: string;
	descriptionEn: string;
	contentEn: string;
}

const payloadSchema = z.object({
	category: z.string().trim().min(1).max(80).nullable(),
	title: z.string().min(1),
	slug: z.string().min(1),
	description: z.string(),
	status: z.enum(['draft', 'published', 'archived']),
	audience: z.enum(['public', 'readers']),
	tags: z.array(z.string()),
	contentMarkdown: z.string(),
	publishedAt: z.iso.datetime().nullable(),
	publishAt: z.iso.datetime().nullable(),
	coverImage: z.string().nullable(),
	titleEn: z.string().max(200),
	descriptionEn: z.string().max(500),
	contentMarkdownEn: z.string()
});

/**
 * @brief Creates blank editor values.
 * @return The new-post defaults.
 */
export function blankValues(): EditorValues {
	return {
		category: '',
		title: '',
		slug: '',
		description: '',
		status: 'draft',
		audience: 'public',
		tags: '',
		publishedAt: '',
		publishAt: '',
		coverImage: '',
		content: '',
		titleEn: '',
		descriptionEn: '',
		contentEn: ''
	};
}

/**
 * @brief Reads only textual fields from a submitted editor form.
 * @param form The submitted form data.
 * @return Values suitable for redisplay and payload validation.
 */
export function valuesFromForm(form: FormData): EditorValues {
	const values = blankValues();
	for (const key of Object.keys(values) as (keyof EditorValues)[]) {
		const field =
			key === 'publishedAt'
				? 'published_at'
				: key === 'publishAt'
					? 'publish_at'
					: key === 'coverImage'
						? 'cover_image'
						: key;
		const value = form.get(field);
		if (typeof value === 'string') {
			values[key] = value;
		}
	}
	return values;
}

/**
 * @brief Converts an optional explicit-offset ISO date to normalized UTC.
 * @param value The editor's date text, blank to clear.
 * @return A validated UTC ISO timestamp or null.
 */
export function editorDate(value: string): string | null {
	const trimmed = value.trim();
	if (trimmed === '') {
		return null;
	}
	const parsed = z.iso.datetime({ offset: true }).parse(trimmed);
	return new Date(parsed).toISOString();
}

/**
 * @brief Builds and validates a create/update payload, including explicit field clearing.
 * @param values The editor values.
 * @return The validated API payload.
 */
export function payloadFromValues(values: EditorValues): z.infer<typeof payloadSchema> {
	return payloadSchema.parse({
		category: values.category?.trim() || null,
		title: values.title,
		slug: values.slug,
		description: values.description,
		status: values.status,
		audience: values.audience ?? 'public',
		tags: values.tags
			.split(',')
			.map((tag) => tag.trim())
			.filter(Boolean),
		contentMarkdown: values.content,
		publishedAt: editorDate(values.publishedAt),
		publishAt: editorDate(values.publishAt),
		coverImage: values.coverImage.trim() || null,
		titleEn: values.titleEn,
		descriptionEn: values.descriptionEn,
		contentMarkdownEn: values.contentEn
	});
}

/**
 * @brief Appends the uploaded image on the server, preserving unsaved editor content.
 * @param values The submitted values.
 * @param url The validated same-origin media URL.
 * @return Values with an image Markdown reference.
 */
export function withUploadedImage(values: EditorValues, url: string): EditorValues {
	return { ...values, content: `${values.content}\n\n![](${url})\n` };
}
