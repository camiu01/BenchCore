/**
 * @file translation.ts
 * @brief Optional English translation of a post and locale-aware field selection.
 */
import { z } from 'zod';
import type { PostRow } from '../db/schema.js';
import type { ApiLocale } from '../i18n/index.js';

/**
 * @brief Optional English fields accepted by create and update commands.
 * Empty strings clear the translation, so the original text is served again.
 */
export const translationFields = {
	titleEn: z.string().trim().max(200).nullable().optional(),
	descriptionEn: z.string().max(500).nullable().optional(),
	contentMarkdownEn: z.string().max(200_000).nullable().optional()
};

/**
 * @brief Resolves one translated field: omitted keeps the old value, blank clears it.
 * @param value The submitted value, if any.
 * @param previous The stored value.
 * @return The value to persist.
 */
function resolveField(value: string | null | undefined, previous: string | null): string | null {
	if (value === undefined) { return previous; }
	return value === null || value.trim() === '' ? null : value;
}

/**
 * @brief Builds the persisted translation fields from validated input.
 * @param input Validated translation fields.
 * @param row The previous row, if any.
 * @return Translation columns to store.
 */
export function translationPatch(
	input: { titleEn?: string | null | undefined; descriptionEn?: string | null | undefined; contentMarkdownEn?: string | null | undefined },
	row: Pick<PostRow, 'titleEn' | 'descriptionEn' | 'contentMarkdownEn'> | null
): Pick<PostRow, 'titleEn' | 'descriptionEn' | 'contentMarkdownEn'> {
	return {
		titleEn: resolveField(input.titleEn, row?.titleEn ?? null),
		descriptionEn: resolveField(input.descriptionEn, row?.descriptionEn ?? null),
		contentMarkdownEn: resolveField(input.contentMarkdownEn, row?.contentMarkdownEn ?? null)
	};
}

/**
 * @brief Selects the text a reader should see for the requested language.
 * English readers get the translation when present; anyone else, or a post
 * without a translation, gets the original text.
 * @param row The stored post.
 * @param locale The negotiated reader language.
 * @return Title, description and Markdown to render.
 */
export function localizedText(
	row: Pick<PostRow, 'title' | 'description' | 'contentMarkdown' | 'titleEn' | 'descriptionEn' | 'contentMarkdownEn'>,
	locale: ApiLocale | undefined
): { title: string; description: string; contentMarkdown: string } {
	const english = locale === 'en';
	return {
		title: english && row.titleEn ? row.titleEn : row.title,
		description: english && row.descriptionEn ? row.descriptionEn : row.description,
		contentMarkdown: english && row.contentMarkdownEn ? row.contentMarkdownEn : row.contentMarkdown
	};
}
