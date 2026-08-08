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

type DrupalJsonApiCollectionPayload = {
  data?: Array<{
    id?: string;
    attributes?: {
      name?: string;
    };
  }>;
};

type DrupalJsonApiEntityPayload = {
  data?: {
    id?: string;
    attributes?: {
      name?: string;
    };
  };
  links?: {
    self?: {
      href?: string;
    };
  };
};

type CreateAuthorPayload = {
  name?: unknown;
};

function getCollectionPathFromJsonApiType(type: string): string | null {
  const [entityType, bundle] = type.split('--');
  if (!entityType || !bundle) {
    return null;
  }

  return `${entityType}/${bundle}`;
}

export async function GET() {
  const apiBaseUrl = process.env.API_BASE_URL;
  if (!apiBaseUrl) {
    return Response.json({ error: 'Missing API base URL configuration.' }, { status: 500 });
  }

  const drupalAuthorType = process.env.DRUPAL_AUTHOR_RELATIONSHIP_TYPE || 'taxonomy_term--author';
  const authHeader = await getAuthHeaderWithOAuth(apiBaseUrl);
  const collectionPath = getCollectionPathFromJsonApiType(drupalAuthorType);

  if (!collectionPath) {
    return Response.json(
      { error: `Invalid DRUPAL_AUTHOR_RELATIONSHIP_TYPE (${drupalAuthorType}).` },
      { status: 500 }
    );
  }

  const url = new URL(`${apiBaseUrl}/jsonapi/${collectionPath}`);
  url.searchParams.set('sort', 'name');
  url.searchParams.set('page[limit]', '250');

  const response = await fetch(url, {
    method: 'GET',
    headers: buildDrupalHeaders(authHeader, null),
    cache: 'no-store',
  });

  if (!response.ok) {
    const details = await response.text();
    return Response.json(
      { error: `Failed to load authors (${response.status}). ${getErrorDetailFromBody(details)}` },
      { status: response.status }
    );
  }

  const payload = (await response.json()) as DrupalJsonApiCollectionPayload;
  const authors = (payload?.data || [])
    .map((item) => ({
      id: item?.id || '',
      name: item?.attributes?.name || '',
    }))
    .filter((item) => item.id && item.name);

  return Response.json({ authors });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return Response.json({ error: 'Unauthorized: authentication required.' }, { status: 401 });
  }

  let payload: CreateAuthorPayload;

  try {
    payload = (await request.json()) as CreateAuthorPayload;
  } catch {
    return Response.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (!name) {
    return Response.json({ error: 'Author name is required.' }, { status: 400 });
  }

  const apiBaseUrl = process.env.API_BASE_URL;
  if (!apiBaseUrl) {
    return Response.json({ error: 'Missing API base URL configuration.' }, { status: 500 });
  }

  const drupalAuthorType = process.env.DRUPAL_AUTHOR_RELATIONSHIP_TYPE || 'taxonomy_term--author';
  const authHeader = await getAuthHeaderWithOAuth(apiBaseUrl);
  const csrfToken = await getCsrfToken(apiBaseUrl, authHeader);
  const collectionPath = getCollectionPathFromJsonApiType(drupalAuthorType);

  if (!collectionPath) {
    return Response.json(
      { error: `Invalid DRUPAL_AUTHOR_RELATIONSHIP_TYPE (${drupalAuthorType}).` },
      { status: 500 }
    );
  }

  const createUrl = `${apiBaseUrl}/jsonapi/${collectionPath}`;
  const response = await fetch(createUrl, {
    method: 'POST',
    headers: buildDrupalHeaders(authHeader, csrfToken, {
      'Content-Type': 'application/vnd.api+json',
    }),
    body: JSON.stringify({
      data: {
        type: drupalAuthorType,
        attributes: {
          name,
        },
      },
    }),
    cache: 'no-store',
  });

  if (!response.ok) {
    const details = await response.text();
    return Response.json(
      { error: `Failed to create author (${response.status}). ${getErrorDetailFromBody(details)}` },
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
  const createdName = responsePayload?.data?.attributes?.name || name;

  return Response.json(
    {
      id,
      name: createdName,
      message: 'Author created successfully.',
    },
    { status: 201 }
  );
}
