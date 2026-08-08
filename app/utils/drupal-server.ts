import 'server-only';
import { Buffer } from 'node:buffer';

type DrupalJsonApiErrorPayload = {
  errors?: Array<{
    status?: string;
    detail?: string;
    title?: string;
  }>;
};

type OAuthTokenCache = {
  token: string;
  expiresAt: number;
};

let cachedOAuthToken: OAuthTokenCache | null = null;

export function getErrorDetailFromBody(rawBody: string): string {
  try {
    const parsed = JSON.parse(rawBody) as DrupalJsonApiErrorPayload;
    const detail = parsed?.errors?.[0]?.detail || parsed?.errors?.[0]?.title;
    if (detail) {
      return detail;
    }
  } catch {
    // Ignore parse errors and fall back to raw body.
  }

  return rawBody;
}

export function buildDrupalHeaders(
  authHeader: string | null,
  csrfToken: string | null,
  extraHeaders?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.api+json',
    ...(extraHeaders || {}),
  };

  if (authHeader) {
    headers.Authorization = authHeader;
  }

  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  return headers;
}

export function getAuthHeader(): string | null {
  const bearerToken = process.env.DRUPAL_BEARER_TOKEN;
  if (bearerToken) {
    return `Bearer ${bearerToken}`;
  }

  const username = process.env.DRUPAL_USERNAME;
  const password = process.env.DRUPAL_PASSWORD;

  if (username && password) {
    const encoded = Buffer.from(`${username}:${password}`).toString('base64');
    return `Basic ${encoded}`;
  }

  return null;
}

export async function getOAuthToken(baseUrl: string): Promise<string | null> {
  const clientId = process.env.DRUPAL_OAUTH_CLIENT_ID;
  const clientSecret = process.env.DRUPAL_OAUTH_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return null;
  }

  // Return cached token if still valid
  if (cachedOAuthToken && cachedOAuthToken.expiresAt > Date.now()) {
    return cachedOAuthToken.token;
  }

  try {
    const response = await fetch(`${baseUrl}/oauth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
      }).toString(),
      cache: 'no-store',
    });

    if (!response.ok) {
      console.error(`OAuth token exchange failed: ${response.status}`);
      return null;
    }

    const data = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
    };

    if (!data.access_token) {
      console.error('No access_token in OAuth response:', data.error);
      return null;
    }

    // Cache token with 5-minute buffer before expiration
    const expiresIn = data.expires_in || 3600;
    cachedOAuthToken = {
      token: data.access_token,
      expiresAt: Date.now() + (expiresIn - 300) * 1000,
    };

    return data.access_token;
  } catch (error) {
    console.error('OAuth token exchange error:', error);
    return null;
  }
}

export async function getAuthHeaderWithOAuth(baseUrl: string): Promise<string> {
  const oauthToken = await getOAuthToken(baseUrl);
  if (!oauthToken) {
    throw new Error(
      'OAuth authentication failed. Ensure DRUPAL_OAUTH_CLIENT_ID and DRUPAL_OAUTH_CLIENT_SECRET are set and valid.'
    );
  }
  return `Bearer ${oauthToken}`;
}

export async function getCsrfToken(baseUrl: string, authHeader: string | null): Promise<string | null> {
  try {
    // If OAuth is configured, get fresh OAuth token
    const oauthToken = await getOAuthToken(baseUrl);
    const finalAuthHeader = oauthToken ? `Bearer ${oauthToken}` : authHeader;

    const response = await fetch(`${baseUrl}/session/token`, {
      headers: finalAuthHeader ? { Authorization: finalAuthHeader } : undefined,
      cache: 'no-store',
    });

    if (!response.ok) {
      return null;
    }

    return (await response.text()).trim() || null;
  } catch {
    return null;
  }
}

export function extractJsonApiEntityIdFromUrl(url?: string | null): string | null {
  if (!url) {
    return null;
  }

  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const tail = segments.at(-1);
    if (!tail || tail === 'missing') {
      return null;
    }

    return tail;
  } catch {
    return null;
  }
}

export function resolveJsonApiEntityId(options: {
  explicitId?: string | null;
  selfHref?: string | null;
  locationHeader?: string | null;
}): string | null {
  const { explicitId, selfHref, locationHeader } = options;

  if (explicitId && explicitId !== 'missing') {
    return explicitId;
  }

  return (
    extractJsonApiEntityIdFromUrl(selfHref) ||
    extractJsonApiEntityIdFromUrl(locationHeader)
  );
}
