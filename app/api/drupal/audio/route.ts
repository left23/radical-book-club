import { Buffer } from 'node:buffer';
import { timingSafeEqual } from 'node:crypto';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/auth';
import {
  buildDrupalHeaders,
  getAuthHeaderWithOAuth,
  getCsrfToken,
  getErrorDetailFromBody,
  resolveJsonApiEntityId,
} from '@/app/utils/drupal-server';

const UPLOAD_SECRET_HEADER = 'x-upload-secret';

export const runtime = 'nodejs';

type DrupalJsonApiEntityPayload = {
  data?: {
    id?: string;
    type?: string;
  };
  links?: {
    self?: {
      href?: string;
    };
  };
};

function normalizeMimeType(value: string): string {
  return value.split(';')[0].trim().toLowerCase();
}

function getFileExtensionFromMimeType(mimeType: string): string {
  if (mimeType === 'audio/webm') return 'webm';
  if (mimeType === 'audio/ogg') return 'ogg';
  if (mimeType === 'audio/mpeg') return 'mp3';
  if (mimeType === 'audio/wav' || mimeType === 'audio/x-wav') return 'wav';
  return 'bin';
}

function buildMimeCandidates(audioType: string): string[] {
  const candidates: string[] = [];
  const configured = process.env.DRUPAL_UPLOAD_MIME_TYPE || 'audio/wav';

  if (configured?.trim()) {
    candidates.push(normalizeMimeType(configured));
  }

  if (audioType.trim()) {
    candidates.push(normalizeMimeType(audioType));
  }

  candidates.push('audio/webm', 'audio/ogg', 'application/octet-stream');

  return [...new Set(candidates)];
}

async function uploadFileToBundleField(options: {
  apiBaseUrl: string;
  mediaBundle: string;
  mediaSourceField: string;
  authHeader: string | null;
  csrfToken: string | null;
  mimeType: string;
  filename: string;
  payloadBytes: ArrayBuffer;
}): Promise<{ fileId: string } | { mediaId: string } | { error: string; status: number }> {
  const { apiBaseUrl, mediaBundle, mediaSourceField, authHeader, csrfToken, mimeType, filename, payloadBytes } = options;

  // Bundle-level upload: no entity UUID in path — creates a standalone file entity.
  const uploadUrl = `${apiBaseUrl}/jsonapi/media/${mediaBundle}/${mediaSourceField}`;
  console.log(`Uploading file to Drupal bundle field: ${uploadUrl} (MIME: ${mimeType}, filename: ${filename})`);

  const response = await fetch(uploadUrl, {
    method: 'POST',
    headers: buildDrupalHeaders(authHeader, csrfToken, {
      'Content-Type': mimeType,
      'Content-Disposition': `file; filename="${filename}"`,
    }),
    body: payloadBytes,
    cache: 'no-store',
  });

  if (!response.ok) {
    const details = await response.text();
    return {
      error: `Failed to upload file (${response.status}). ${getErrorDetailFromBody(details)}`,
      status: response.status,
    };
  }

  const payload = (await response.json()) as DrupalJsonApiEntityPayload;
  const returnedId = resolveJsonApiEntityId({
    explicitId: payload?.data?.id,
    selfHref: payload?.links?.self?.href,
    locationHeader: response.headers.get('Location'),
  });
  const returnedType = payload?.data?.type;

  if (!returnedId || returnedId === 'missing') {
    return { error: 'File upload succeeded but no file ID returned.', status: 502 };
  }

  // Some Drupal setups return media directly from this endpoint.
  if (returnedType?.startsWith('media--')) {
    return { mediaId: returnedId };
  }

  if (!returnedType || returnedType === 'file--file') {
    return { fileId: returnedId };
  }

  return {
    error: `Upload returned unexpected entity type (${returnedType}).`,
    status: 502,
  };
}

async function createMediaEntityWithFile(options: {
  apiBaseUrl: string;
  mediaBundle: string;
  mediaSourceField: string;
  authHeader: string | null;
  csrfToken: string | null;
  fileId: string;
  filename: string;
}): Promise<{ mediaId: string } | { error: string; status: number }> {
  const { apiBaseUrl, mediaBundle, mediaSourceField, authHeader, csrfToken, fileId, filename } = options;

  const createUrl = `${apiBaseUrl}/jsonapi/media/${mediaBundle}`;
  const createBody = {
    data: {
      type: `media--${mediaBundle}`,
      attributes: {
        name: filename,
      },
      relationships: {
        [mediaSourceField]: {
          data: {
            type: 'file--file',
            id: fileId,
          },
        },
      },
    },
  };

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
    return {
      error: `Failed to create media entity (${response.status}). ${getErrorDetailFromBody(details)}`,
      status: response.status,
    };
  }

  const payload = (await response.json()) as DrupalJsonApiEntityPayload;
  const responseMediaId = payload?.data?.id;
  const mediaId = resolveJsonApiEntityId({
    explicitId: responseMediaId,
    selfHref: payload?.links?.self?.href,
    locationHeader: response.headers.get('Location'),
  });

  if (!mediaId) {
    return {
      error:
        'Media entity created but no valid media ID was returned. ' +
        `Response data.id=${responseMediaId ?? 'null'} links.self=${payload?.links?.self?.href ?? 'null'} ` +
        `location=${response.headers.get('Location') ?? 'null'}`,
      status: 502,
    };
  }

  return { mediaId };
}

async function verifyMediaEntity(options: {
  apiBaseUrl: string;
  mediaBundle: string;
  mediaId: string;
  authHeader: string | null;
  csrfToken: string | null;
}): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const { apiBaseUrl, mediaBundle, mediaId, authHeader, csrfToken } = options;

  if (!mediaId || mediaId === 'missing') {
    return {
      ok: false,
      error: 'Media verification failed: invalid media ID.',
      status: 502,
    };
  }

  const verifyUrl = `${apiBaseUrl}/jsonapi/media/${mediaBundle}/${mediaId}`;
  const response = await fetch(verifyUrl, {
    method: 'GET',
    headers: buildDrupalHeaders(authHeader, csrfToken),
    cache: 'no-store',
  });

  if (!response.ok) {
    const details = await response.text();
    return {
      ok: false,
      error: `Media verification failed (${response.status}). ${getErrorDetailFromBody(details)}`,
      status: response.status,
    };
  }

  const payload = (await response.json()) as DrupalJsonApiEntityPayload;
  const returnedId = payload?.data?.id;
  const returnedType = payload?.data?.type;
  const expectedType = `media--${mediaBundle}`;

  if (!returnedId || returnedId !== mediaId || returnedType !== expectedType) {
    return {
      ok: false,
      error:
        'Media verification failed: unexpected media payload. ' +
        `expectedType=${expectedType} actualType=${returnedType ?? 'null'} ` +
        `expectedId=${mediaId} actualId=${returnedId ?? 'null'}`,
      status: 502,
    };
  }

  return { ok: true };
}

async function attachMediaToNodeRelationship(options: {
  apiBaseUrl: string;
  nodeType: string;
  nodeId: string;
  nodeRelationshipField: string;
  mediaBundle: string;
  mediaId: string;
  authHeader: string | null;
  csrfToken: string | null;
}): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const {
    apiBaseUrl,
    nodeType,
    nodeId,
    nodeRelationshipField,
    mediaBundle,
    mediaId,
    authHeader,
    csrfToken,
  } = options;

  const relationshipUrl = `${apiBaseUrl}/jsonapi/node/${nodeType}/${nodeId}/relationships/${nodeRelationshipField}`;
  console.log(`Attaching media to node relationship: ${relationshipUrl} (media ID: ${mediaId})`);

  if (!mediaId || mediaId === 'missing') {
    return {
      ok: false,
      error: 'Refusing to attach media: invalid media ID returned from media creation step.',
      status: 502,
    };
  }

  const relationshipData = {
    type: `media--${mediaBundle}`,
    id: mediaId,
  };

  // Preferred for to-many relationships: append linkage without replacing existing items.
  const appendResponse = await fetch(relationshipUrl, {
    method: 'POST',
    headers: buildDrupalHeaders(authHeader, csrfToken, {
      'Content-Type': 'application/vnd.api+json',
    }),
    body: JSON.stringify({
      data: [relationshipData],
    }),
    cache: 'no-store',
  });

  if (appendResponse.ok) {
    return { ok: true };
  }

  const appendDetails = await appendResponse.text();
  const appendDetailMessage = getErrorDetailFromBody(appendDetails).toLowerCase();

  // If the linkage already exists, treat as idempotent success.
  if (appendResponse.status === 409 || appendDetailMessage.includes('already exists')) {
    return { ok: true };
  }

  // Fallback path: read existing relationship and PATCH safely.
  // This handles cases where POST append is not supported for the relationship.
  const existingRelationshipResponse = await fetch(relationshipUrl, {
    method: 'GET',
    headers: buildDrupalHeaders(authHeader, csrfToken),
    cache: 'no-store',
  });

  if (!existingRelationshipResponse.ok) {
    const details = await existingRelationshipResponse.text();
    return {
      ok: false,
      error:
        `Failed to append media to node (${appendResponse.status}). ${getErrorDetailFromBody(appendDetails)} ` +
        `Fallback relationship read failed (${existingRelationshipResponse.status}). ${getErrorDetailFromBody(details)}`,
      status: existingRelationshipResponse.status,
    };
  }

  const existingRelationshipPayload = (await existingRelationshipResponse.json()) as {
    data?:
      | { type?: string; id?: string }
      | Array<{ type?: string; id?: string }>
      | null;
  };

  const existingRelationshipData = existingRelationshipPayload?.data;

  const patchWithBody = async (
    body: { data: { type: string; id: string } | Array<{ type: string; id: string }> }
  ) => {
    const patchResponse = await fetch(relationshipUrl, {
      method: 'PATCH',
      headers: buildDrupalHeaders(authHeader, csrfToken, {
        'Content-Type': 'application/vnd.api+json',
      }),
      body: JSON.stringify(body),
      cache: 'no-store',
    });

    const details = patchResponse.ok ? '' : await patchResponse.text();
    return { patchResponse, details };
  };

  let patchBody: { data: { type: string; id: string } | Array<{ type: string; id: string }> };

  if (Array.isArray(existingRelationshipData)) {
    const existingItems = existingRelationshipData
      .filter(
        (item): item is { type: string; id: string } =>
          Boolean(item?.type && item?.id && item.id !== 'missing')
      );

    const alreadyAttached = existingItems.some(
      (item) => item.type === relationshipData.type && item.id === relationshipData.id
    );

    patchBody = {
      data: alreadyAttached
        ? existingItems
        : [...existingItems, relationshipData],
    };
  } else {
    patchBody = {
      data: relationshipData,
    };
  }

  let { patchResponse, details } = await patchWithBody(patchBody);

  // Some Drupal setups return null relationship data for empty to-many fields.
  // Retry with array payload when object payload failed.
  if (!patchResponse.ok && !Array.isArray(existingRelationshipData) && existingRelationshipData === null) {
    const retried = await patchWithBody({ data: [relationshipData] });
    patchResponse = retried.patchResponse;
    details = retried.details;
  }

  if (!patchResponse.ok) {
    return {
      ok: false,
      error:
        `Failed to append media to node (${appendResponse.status}). ${getErrorDetailFromBody(appendDetails)} ` +
        `Failed to attach media to node (${patchResponse.status}). ${getErrorDetailFromBody(details)}`,
      status: patchResponse.status,
    };
  }

  return { ok: true };
}

async function uploadViaMediaReferenceFlow(options: {
  apiBaseUrl: string;
  nodeType: string;
  nodeId: string;
  nodeRelationshipField: string;
  mediaBundle: string;
  mediaSourceField: string;
  authHeader: string | null;
  csrfToken: string | null;
  mimeCandidates: string[];
  audio: File;
  payloadBytes: ArrayBuffer;
}): Promise<
  | { ok: true; mediaId: string; mimeType: string; fileName: string }
  | { ok: false; error: string; status: number }
> {
  const {
    apiBaseUrl,
    nodeType,
    nodeId,
    nodeRelationshipField,
    mediaBundle,
    mediaSourceField,
    authHeader,
    csrfToken,
    mimeCandidates,
    audio,
    payloadBytes,
  } = options;

  // Step 1: upload binary to bundle-level field endpoint to create a file entity.
  let fileId = '';
  let mediaIdFromUpload = '';
  let successfulMimeType = '';

  for (const mimeType of mimeCandidates) {
    const extension = getFileExtensionFromMimeType(mimeType);
    const filename = audio.name?.trim() || `recording.${extension}`;

    const uploaded = await uploadFileToBundleField({
      apiBaseUrl,
      mediaBundle,
      mediaSourceField,
      authHeader,
      csrfToken,
      mimeType,
      filename,
      payloadBytes,
    });

    if (!('error' in uploaded)) {
      if ('mediaId' in uploaded) {
        mediaIdFromUpload = uploaded.mediaId;
      } else {
        fileId = uploaded.fileId;
      }
      successfulMimeType = mimeType;
      break;
    }

    if (uploaded.status !== 415) {
      return { ok: false, error: uploaded.error, status: uploaded.status };
    }
  }

  if (!fileId && !mediaIdFromUpload) {
    return {
      ok: false,
      status: 502,
      error: 'Failed to upload file: all MIME candidates rejected (415). Set DRUPAL_UPLOAD_MIME_TYPE.',
    };
  }

  const extension = getFileExtensionFromMimeType(successfulMimeType);
  const filename = audio.name?.trim() || `recording.${extension}`;

  // Step 2 (optional): create media entity referencing the uploaded file.
  let mediaId = mediaIdFromUpload;

  if (!mediaId) {
    const created = await createMediaEntityWithFile({
      apiBaseUrl,
      mediaBundle,
      mediaSourceField,
      authHeader,
      csrfToken,
      fileId,
      filename,
    });

    if ('error' in created) {
      return { ok: false, error: created.error, status: created.status };
    }

    mediaId = created.mediaId;
  }

  // Step 3: verify media entity exists and is the expected bundle before attach.
  const verified = await verifyMediaEntity({
    apiBaseUrl,
    mediaBundle,
    mediaId,
    authHeader,
    csrfToken,
  });

  if (!verified.ok) {
    return {
      ok: false,
      status: verified.status,
      error: verified.error,
    };
  }

  // Step 4: attach media entity to the node relationship.
  const attached = await attachMediaToNodeRelationship({
    apiBaseUrl,
    nodeType,
    nodeId,
    nodeRelationshipField,
    mediaBundle,
    mediaId,
    authHeader,
    csrfToken,
  });

  if (!attached.ok) {
    return {
      ok: false,
      status: attached.status,
      error: attached.error,
    };
  }

  return {
    ok: true,
    mediaId,
    mimeType: successfulMimeType,
    fileName: filename,
  };
}

function timingSafeEqualStrings(a: string, b: string): boolean {
  const aBuffer = Buffer.from(a);
  const bBuffer = Buffer.from(b);

  if (aBuffer.length !== bBuffer.length) {
    return false;
  }

  return timingSafeEqual(aBuffer, bBuffer);
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return Response.json({ error: 'Unauthorized: authentication required.' }, { status: 401 });
  }

  const formData = await request.formData();
  const audio = formData.get('audio');
  const nodeId = formData.get('nodeId');

  if (!(audio instanceof File)) {
    return Response.json({ error: 'Missing audio file.' }, { status: 400 });
  }

  if (typeof nodeId !== 'string' || !nodeId.trim()) {
    return Response.json({ error: 'Missing Drupal node ID.' }, { status: 400 });
  }

  if (audio.size === 0) {
    return Response.json({ error: 'Audio file is empty.' }, { status: 400 });
  }

  const maxSizeBytes = 25 * 1024 * 1024;
  if (audio.size > maxSizeBytes) {
    return Response.json({ error: 'Audio file is too large (max 25MB).' }, { status: 400 });
  }

  const apiBaseUrl = process.env.API_BASE_URL;
  if (!apiBaseUrl) {
    return Response.json({ error: 'Missing API base URL configuration.' }, { status: 500 });
  }

  const drupalNodeType = process.env.DRUPAL_JSONAPI_NODE_TYPE || 'book';
  const drupalAudioField = process.env.DRUPAL_AUDIO_FIELD_NAME || 'field_audio_recording';
  const drupalMediaBundle = process.env.DRUPAL_MEDIA_AUDIO_BUNDLE || 'spoken_word';
  const drupalMediaSourceField =
    process.env.DRUPAL_MEDIA_AUDIO_SOURCE_FIELD || 'field_media_audio_file';
  const authHeader = await getAuthHeaderWithOAuth(apiBaseUrl);
  const csrfToken = await getCsrfToken(apiBaseUrl, authHeader);

  const mimeCandidates = buildMimeCandidates(audio.type || '');

  try {
    const bytes = await audio.arrayBuffer();
    const mediaFlowResult = await uploadViaMediaReferenceFlow({
      apiBaseUrl,
      nodeType: drupalNodeType,
      nodeId,
      nodeRelationshipField: drupalAudioField,
      mediaBundle: drupalMediaBundle,
      mediaSourceField: drupalMediaSourceField,
      authHeader,
      csrfToken,
      mimeCandidates,
      audio,
      payloadBytes: bytes,
    });

    if (!mediaFlowResult.ok) {
      return Response.json({ error: mediaFlowResult.error }, { status: mediaFlowResult.status });
    }

    return Response.json({
      message:
        `Audio uploaded via media flow and linked to node (` +
        `${mediaFlowResult.mimeType}, media ${mediaFlowResult.mediaId}, file ${mediaFlowResult.fileName}).`,
      fileId: mediaFlowResult.mediaId,
      fileName: mediaFlowResult.fileName,
    });
  } catch {
    return Response.json({ error: 'Unexpected error while uploading audio to Drupal.' }, { status: 500 });
  }
}
