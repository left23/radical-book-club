import { describe, it, expect, beforeAll } from 'vitest';

/**
 * Drupal API Permission Tests
 *
 * These tests verify that the Drupal user has the correct permissions
 * for the application to function properly.
 */

const API_BASE_URL = process.env.API_BASE_URL;
const DRUPAL_OAUTH_CLIENT_ID = process.env.DRUPAL_OAUTH_CLIENT_ID;
const DRUPAL_OAUTH_CLIENT_SECRET = process.env.DRUPAL_OAUTH_CLIENT_SECRET;

interface DrupalError {
  errors?: Array<{
    status?: string;
    detail?: string;
    title?: string;
  }>;
}

let cachedOAuthToken: string | null = null;
let cachedOAuthExpiry: number = 0;

async function getOAuthToken(): Promise<string> {
  if (!DRUPAL_OAUTH_CLIENT_ID || !DRUPAL_OAUTH_CLIENT_SECRET) {
    throw new Error(
      'OAuth credentials not configured. Set DRUPAL_OAUTH_CLIENT_ID and DRUPAL_OAUTH_CLIENT_SECRET in .env'
    );
  }

  // Return cached token if still valid
  if (cachedOAuthToken && cachedOAuthExpiry > Date.now()) {
    return cachedOAuthToken;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/oauth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: DRUPAL_OAUTH_CLIENT_ID,
        client_secret: DRUPAL_OAUTH_CLIENT_SECRET,
      }).toString(),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`OAuth token exchange failed (${response.status}): ${errorBody}`);
    }

    const data = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
    };

    if (!data.access_token) {
      throw new Error(`No access_token in OAuth response: ${data.error || 'unknown error'}`);
    }

    // Cache token with 5-minute buffer before expiration
    const expiresIn = data.expires_in || 3600;
    cachedOAuthToken = data.access_token;
    cachedOAuthExpiry = Date.now() + (expiresIn - 300) * 1000;

    return data.access_token;
  } catch (error) {
    throw new Error(`OAuth token exchange error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function getErrorMessage(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const error = data as DrupalError;
  return error.errors?.[0]?.detail || error.errors?.[0]?.title || '';
}

describe('Drupal API Permissions', () => {
  let authHeader: string;

  beforeAll(async () => {
    const token = await getOAuthToken();
    authHeader = `Bearer ${token}`;
  });

  it('should connect to Drupal API', async () => {
    const response = await fetch(`${API_BASE_URL}/jsonapi`, {
      headers: { Authorization: authHeader },
    });

    expect(response.status).toBe(200);
  });

  it('should have permission to read authors', async () => {
    const response = await fetch(
      `${API_BASE_URL}/jsonapi/taxonomy_term/author?page[limit]=1`,
      {
        headers: { Authorization: authHeader },
      }
    );

    if (!response.ok) {
      const data = await response.json();
      throw new Error(`Cannot read authors: ${getErrorMessage(data)}`);
    }

    expect(response.status).toBe(200);
    const data = (await response.json()) as { data?: unknown[] };
    expect(data).toHaveProperty('data');
  });

  it('should have permission to create authors (taxonomy terms)', async () => {
    const response = await fetch(
      `${API_BASE_URL}/jsonapi/taxonomy_term/author`,
      {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/vnd.api+json',
          'X-CSRF-Token': 'test-token',
        },
        body: JSON.stringify({
          data: {
            type: 'taxonomy_term--author',
            attributes: {
              name: '__TEST_AUTHOR_' + Date.now(),
            },
          },
        }),
      }
    );

    // 403 = permission denied, 422 = validation error (missing CSRF), others = different issues
    if (response.status === 403) {
      const data = await response.json();
      throw new Error(
        `Cannot create authors. User lacks 'create taxonomy_term--author' permission. Details: ${getErrorMessage(data)}`
      );
    }

    if (response.status === 200 || response.status === 201 || response.status === 422) {
      expect([200, 201, 422]).toContain(response.status);
    } else {
      const data = await response.json();
      throw new Error(
        `Unexpected response creating author: ${response.status}. Details: ${getErrorMessage(data)}`
      );
    }
  });

  it('should have permission to read books', async () => {
    const response = await fetch(
      `${API_BASE_URL}/jsonapi/node/book?page[limit]=1`,
      {
        headers: { Authorization: authHeader },
      }
    );

    if (!response.ok) {
      const data = await response.json();
      throw new Error(`Cannot read books: ${getErrorMessage(data)}`);
    }

    expect(response.status).toBe(200);
    const data = (await response.json()) as { data?: unknown[] };
    expect(data).toHaveProperty('data');
  });

  it('should have permission to create books', async () => {
    const response = await fetch(
      `${API_BASE_URL}/jsonapi/node/book`,
      {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/vnd.api+json',
          'X-CSRF-Token': 'test-token',
        },
        body: JSON.stringify({
          data: {
            type: 'node--book',
            attributes: {
              title: '__TEST_BOOK_' + Date.now(),
            },
          },
        }),
      }
    );

    if (response.status === 403) {
      const data = await response.json();
      throw new Error(
        `Cannot create books. User lacks 'create node--book' permission. Details: ${getErrorMessage(data)}`
      );
    }

    if (response.status === 200 || response.status === 201 || response.status === 422) {
      expect([200, 201, 422]).toContain(response.status);
    } else {
      const data = await response.json();
      throw new Error(
        `Unexpected response creating book: ${response.status}. Details: ${getErrorMessage(data)}`
      );
    }
  });

  it('should have permission to read media', async () => {
    const response = await fetch(
      `${API_BASE_URL}/jsonapi/media/spoken_word?page[limit]=1`,
      {
        headers: { Authorization: authHeader },
      }
    );

    if (!response.ok) {
      const data = await response.json();
      throw new Error(`Cannot read media: ${getErrorMessage(data)}`);
    }

    expect(response.status).toBe(200);
    const data = (await response.json()) as { data?: unknown[] };
    expect(data).toHaveProperty('data');
  });

  it('should have permission to create media', async () => {
    const response = await fetch(
      `${API_BASE_URL}/jsonapi/media/spoken_word`,
      {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/vnd.api+json',
          'X-CSRF-Token': 'test-token',
        },
        body: JSON.stringify({
          data: {
            type: 'media--spoken_word',
            attributes: {
              name: '__TEST_MEDIA_' + Date.now(),
            },
          },
        }),
      }
    );

    if (response.status === 403) {
      const data = await response.json();
      throw new Error(
        `Cannot create media. User lacks 'create media--spoken_word' permission. Details: ${getErrorMessage(data)}`
      );
    }

    if (response.status === 200 || response.status === 201 || response.status === 422) {
      expect([200, 201, 422]).toContain(response.status);
    } else {
      const data = await response.json();
      throw new Error(
        `Unexpected response creating media: ${response.status}. Details: ${getErrorMessage(data)}`
      );
    }
  });
});
