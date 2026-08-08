import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/auth';
import {
	buildDrupalHeaders,
	getAuthHeaderWithOAuth,
	getCsrfToken,
	getErrorDetailFromBody,
	resolveJsonApiEntityId,
} from '@/app/utils/drupal-server';

export const runtime = 'nodejs';

type DrupalJsonApiEntityPayload = {
	data?: {
		id?: string;
		attributes?: {
			title?: string;
			[key: string]: unknown;
			path?: {
				alias?: string;
			};
		};
	};
	links?: {
		self?: {
			href?: string;
		};
	};
};

type CreateBookRequestPayload = {
	title?: unknown;
	subtitle?: unknown;
	body?: unknown;
	authorId?: unknown;
};

function toSlugFromAlias(alias?: string): string {
	if (!alias) return '';
	const parts = alias.split('/').filter(Boolean);
	return parts.at(-1) || '';
}

function toSlug(value: string): string {
	return value
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

export async function POST(request: Request) {
	const session = await getServerSession(authOptions);
	if (!session) {
		return Response.json({ error: 'Unauthorized: authentication required.' }, { status: 401 });
	}

	let payload: CreateBookRequestPayload;

	try {
		payload = (await request.json()) as CreateBookRequestPayload;
	} catch {
		return Response.json({ error: 'Invalid JSON payload.' }, { status: 400 });
	}

	const title = typeof payload.title === 'string' ? payload.title.trim() : '';
	const subtitle = typeof payload.subtitle === 'string' ? payload.subtitle.trim() : '';
	const body = typeof payload.body === 'string' ? payload.body.trim() : '';
	const authorId = typeof payload.authorId === 'string' ? payload.authorId.trim() : '';

	if (!title) {
		return Response.json({ error: 'Title is required.' }, { status: 400 });
	}

	const apiBaseUrl = process.env.API_BASE_URL;
	if (!apiBaseUrl) {
		return Response.json({ error: 'Missing API base URL configuration.' }, { status: 500 });
	}

	const drupalNodeType = process.env.DRUPAL_JSONAPI_NODE_TYPE || 'book';
	const drupalAuthorField = process.env.DRUPAL_AUTHOR_FIELD_NAME || 'field_author';
	const drupalAuthorType = process.env.DRUPAL_AUTHOR_RELATIONSHIP_TYPE || 'taxonomy_term--author';
	const drupalSubtitleField = process.env.DRUPAL_SUBTITLE_FIELD_NAME?.trim() || 'field_subtitle';
	const authHeader = await getAuthHeaderWithOAuth(apiBaseUrl);
	const csrfToken = await getCsrfToken(apiBaseUrl, authHeader);

	const createUrl = `${apiBaseUrl}/jsonapi/node/${drupalNodeType}`;

	const createBody: {
		data: {
			type: string;
			attributes: Record<string, unknown>;
			relationships?: Record<string, { data: { type: string; id: string } }>;
		};
	} = {
		data: {
			type: `node--${drupalNodeType}`,
			attributes: {
				title,
			},
		},
	};

	if (subtitle && drupalSubtitleField) {
		createBody.data.attributes[drupalSubtitleField] = subtitle;
	}

	if (body) {
		createBody.data.attributes.body = {
			value: body,
			format: 'plain_text',
		};
	}

	if (authorId) {
		createBody.data.relationships = {
			[drupalAuthorField]: {
				data: {
					type: drupalAuthorType,
					id: authorId,
				},
			},
		};
	}

	const response = await fetch(createUrl, {
		method: 'POST',
		headers: buildDrupalHeaders(authHeader, csrfToken, {
			'Content-Type': 'application/vnd.api+json',
		}),
		body: JSON.stringify(createBody),
		cache: 'no-store',
	});

	if (!response.ok) {
		const details = await response.text();
		return Response.json(
			{ error: `Failed to create Drupal node (${response.status}). ${getErrorDetailFromBody(details)}` },
			{ status: response.status }
		);
	}

	const responsePayload = (await response.json()) as DrupalJsonApiEntityPayload;
	const id =
		resolveJsonApiEntityId({
			explicitId: responsePayload?.data?.id,
			selfHref: responsePayload?.links?.self?.href,
			locationHeader: response.headers.get('Location'),
		}) || '';
	const createdTitle = responsePayload?.data?.attributes?.title || title;
	const slug =
		toSlugFromAlias(responsePayload?.data?.attributes?.path?.alias) ||
		toSlug(createdTitle);

	revalidatePath('/books');

	return Response.json(
		{
			id,
			title: createdTitle,
			subtitle: subtitle && drupalSubtitleField ? subtitle : '',
			slug,
			message: 'Book created successfully.',
		},
		{ status: 201 }
	);
}
