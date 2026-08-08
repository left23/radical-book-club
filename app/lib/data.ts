
import sanitizeHtml from 'sanitize-html';
import { apiBaseUrl } from './env';

const API_HEADERS = { Accept: 'application/vnd.api+json' };

type BookRecording = {
  mediaId: string;
  fileId: string;
  fileName: string;
  fileUrl: string;
  mimeType: string;
  createdAt: string;
};

function toAbsoluteUrl(value: string): string {
  if (!value) return '';
  if (value.startsWith('http://') || value.startsWith('https://')) return value;
  if (value.startsWith('/')) return `${apiBaseUrl}${value}`;
  return value;
}

function getBookRecordings(item: any, included: any[]): BookRecording[] {
  const relation = item?.relationships?.field_audio_recording?.data;
  const mediaRefs = Array.isArray(relation) ? relation : relation ? [relation] : [];

  return mediaRefs
    .map((mediaRef: any) => {
      const media = included.find((inc: any) => inc.type === mediaRef.type && inc.id === mediaRef.id);
      const fileRef = media?.relationships?.field_media_audio_file?.data;
      if (!fileRef) return null;

      const file = included.find((inc: any) => inc.type === fileRef.type && inc.id === fileRef.id);
      if (!file) return null;

      const rawFileUrl = file?.attributes?.uri?.url || file?.attributes?.url || '';
      const fileUrl = toAbsoluteUrl(rawFileUrl);
      if (!fileUrl) return null;

      return {
        mediaId: media?.id || '',
        fileId: file?.id || '',
        fileName: file?.attributes?.filename || media?.attributes?.name || 'Audio recording',
        fileUrl,
        mimeType: file?.attributes?.filemime || 'audio/*',
        createdAt: media?.attributes?.created || file?.attributes?.created || '',
      } satisfies BookRecording;
    })
    .filter(Boolean) as BookRecording[];
}



function getDrupalAccessMessage(response: any): string | null {
  const omittedDetail = response?.meta?.omitted?.detail;
  const omittedLinks = response?.meta?.omitted?.links;

  if (!omittedDetail && !omittedLinks) {
    return null;
  }

  const linkDetails = Object.values(omittedLinks || {})
    .map((item: any) => item?.meta?.detail)
    .filter(Boolean);

  const accessContentMessage = linkDetails.find(
    (detail: string) =>
      detail.toLowerCase().includes('access content') ||
      detail.toLowerCase().includes('not allowed to get')
  );

  return (
    accessContentMessage ||
    omittedDetail ||
    'Drupal JSON:API denied access to one or more resources.'
  );
}

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getBookSlug(item: any): string {
  const alias = item?.attributes?.path?.alias;

  if (typeof alias === 'string' && alias.trim()) {
    const parts = alias.split('/').filter(Boolean);
    const last = parts[parts.length - 1];
    if (last) {
      return last;
    }
  }

  const titleSlug = toSlug(item?.attributes?.title || '');
  if (titleSlug) {
    return titleSlug;
  }

  return item?.id || '';
}

function toRelationshipArray(value: any): any[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') return [value];
  return [];
}

function getBookAuthorName(item: any, included: any[]): string {
  const authorRel = item?.relationships?.field_author?.data;
  const authorRefs = toRelationshipArray(authorRel);

  if (!authorRefs.length) {
    return 'Unknown';
  }

  const names = authorRefs
    .map((ref: any) => {
      const author = included.find((inc: any) => inc.type === ref?.type && inc.id === ref?.id);
      return author?.attributes?.name;
    })
    .filter(Boolean);

  if (!names.length) {
    return 'Unknown';
  }

  return names.join(', ');
}

function sanitizeExcerpt(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img']),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
      a: ['href', 'name', 'target', 'rel'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer' }),
    },
  });
}

export async function fetchBooks() {
  try {
    const data = await fetch(
      `${apiBaseUrl}/jsonapi/node/book?include=field_author`,
      {
        headers: API_HEADERS,
      }
    );
    if (!data.ok) {
      throw new Error(`HTTP error! status: ${data.status}`);
    }
    const response = await data.json()
    const accessMessage = getDrupalAccessMessage(response);

    const included = response.included || [];

    // Transform JSON:API format to match Article type
    const articles = response.data?.map((item: any) => {
      return {
        id: item.id,
        slug: getBookSlug(item),
        title: item.attributes?.title || 'Untitled',
        subtitle: item.attributes?.field_subtitle || '',
        author: getBookAuthorName(item, included),
        date: item.attributes?.created || '',
        excerpt: sanitizeExcerpt(item.attributes?.body?.summary || item.attributes?.body?.value || ''),
      };
    }) || [];

    return {
      books: articles,
      accessMessage,
    };

  } catch (err) {
    console.error('Database Error:', err);
    throw new Error('Failed to fetch Articles.');
  }
}

export async function fetchBookById() {
  try {
    const data = await fetch(
      `${apiBaseUrl}/jsonapi/node/book?include=field_author,field_audio_recording,field_audio_recording.field_media_audio_file`,
      {
        headers: API_HEADERS,
        cache: 'no-store',
      }
    );
    if (!data.ok) {
      throw new Error(`HTTP error! status: ${data.status}`);
    }
    const response = await data.json();
    const accessMessage = getDrupalAccessMessage(response);
    const included = response.included || [];
    // Transform JSON:API format to match Article type
    const currentArticles =
      response.data?.map((item: any) => ({
        id: item.id,
        slug: getBookSlug(item),
        title: item.attributes?.title || 'Untitled',
        excerpt: sanitizeExcerpt(item.attributes?.body?.summary || item.attributes?.body?.value || ''),
        recordings: getBookRecordings(item, included),
      })) || [];
    return {
      books: currentArticles,
      accessMessage,
    };

  } catch (error) {
    console.log(error);
    return {
      books: [],
      accessMessage: 'Unable to load books from Drupal JSON:API.',
    };
  }
}

export async function fetchAuthors() {
  try {
    const data = await fetch(
      `${apiBaseUrl}/jsonapi/taxonomy_term/author?sort=name`,
      {
        headers: API_HEADERS,
      }
    );

    if (!data.ok) {
      throw new Error(`HTTP error! status: ${data.status}`);
    }

    const response = await data.json();
    const accessMessage = getDrupalAccessMessage(response);

    const authors =
      response.data?.map((term: any) => ({
        id: term.id,
        name: term.attributes?.name || 'Author unknown',
      })) || [];

    return {
      authors,
      accessMessage,
    };
  } catch (err) {
    console.error('Error fetching authors:', err);
    throw new Error('Failed to fetch authors.');
  }
}

export async function fetchAuthorById(id: string) {
  const data = await fetch(
      `${apiBaseUrl}/jsonapi/taxonomy_term/author/${id}`,
    {
      headers: API_HEADERS,
    }
  );

  if (!data.ok) throw new Error('Failed to fetch author');

  const response = await data.json();
  const accessMessage = getDrupalAccessMessage(response);

  if (!response?.data) {
    return {
      author: null,
      accessMessage: accessMessage || 'Author not found or inaccessible.',
    };
  }

  return {
    author: {
      id: response.data.id,
      name: response.data.attributes?.name,
      description: response.data.attributes?.description?.processed || '',
    },
    accessMessage,
  };
}

export async function fetchBooksByAuthor(authorId: string) {
  const data = await fetch(
    `${apiBaseUrl}/jsonapi/node/book?filter[field_author.id]=${authorId}`,
    {
      headers: API_HEADERS,
    }
  );

  if (!data.ok) throw new Error('Failed to fetch books.');

  const response = await data.json();
  const accessMessage = getDrupalAccessMessage(response);

  return {
    books:
      response.data?.map((item: any) => ({
        id: item.id,
        title: item.attributes?.title,
      })) || [],
    accessMessage,
  };
}

export async function fetchAuthorsWithCounts() {
  const authorsRes = await fetch(
    `${apiBaseUrl}/jsonapi/taxonomy_term/author`,
    { headers: API_HEADERS }
  );

  const authorsData = await authorsRes.json();
  const authorsAccessMessage = getDrupalAccessMessage(authorsData);
  const authors = authorsData.data || [];

  let booksAccessMessage: string | null = null;

  const authorsWithCounts = await Promise.all(
    authors.map(async (author: any) => {
      const data = await fetch(
        `${apiBaseUrl}/jsonapi/node/book?filter[field_author.id]=${author.id}`,
        { headers: API_HEADERS }
      );

      const response = await data.json();
      if (!booksAccessMessage) {
        booksAccessMessage = getDrupalAccessMessage(response);
      }

      return {
        id: author.id,
        name: author.attributes.name,
        count: response.data?.length || 0,
      };
    })
  );

  return {
    authorsWithCounts,
    accessMessage: authorsAccessMessage || booksAccessMessage,
  };
}
