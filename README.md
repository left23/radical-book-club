# Radical Book Club
A Next.js App project that reads books from Drupal JSON:API and supports audio
uploads linked to each book.

## Current status

### Core Features
- **Authentication**: NextAuth-based login with local PostgreSQL user store
- **Drupal API authentication**: OAuth 2.0 Client Credentials flow (Simple OAuth module)
- **Book management**: Create, list, and view books pulled from Drupal JSON:API
- **Author management**: Create and manage authors (taxonomy terms in Drupal)
- **Audio integration**:
  - In-browser recording with `MediaRecorder`
  - Local file upload with WAV conversion
  - Upload to Drupal with automatic media entity handling
  - Playback list of previous recordings
- **Data layer**: Drupal JSON:API integration with secure OAuth token exchange
- **Upload flow**: Supports direct file-field upload and media-reference fallback
- **Smart relationships**: Append-safe media relationship updates preserve existing attachments
- **Audio tools**: Stable context defaults prevent effect/render loops with proper React patterns

### Main Locations

**Authentication & Data**
- [app/auth.ts](app/auth.ts) — NextAuth configuration
- [app/lib/db.ts](app/lib/db.ts) — PostgreSQL connection
- [app/lib/data.ts](app/lib/data.ts) — Drupal data fetching and transformation
- [app/lib/env.ts](app/lib/env.ts) — Environment configuration
- [app/lib/validate-env.ts](app/lib/validate-env.ts) — Environment validation
- [app/utils/drupal-server.ts](app/utils/drupal-server.ts) — OAuth token exchange and Drupal utilities

**Pages & UI**
- [app/page.tsx](app/page.tsx) — Home page
- [app/books/[slug]/page.tsx](app/books/[slug]/page.tsx) — Book detail with audio
- [app/ui/auth/login-modal.tsx](app/ui/auth/login-modal.tsx) — Login interface
- [app/ui/books/create-book.tsx](app/ui/books/create-book.tsx) — Book creation form
- [app/ui/books/create-author.tsx](app/ui/books/create-author.tsx) — Author creation form

**Audio Components**
- [app/ui/audio/audio-recorder.tsx](app/ui/audio/audio-recorder.tsx) — In-browser recording
- [app/ui/audio/audio-file-upload.tsx](app/ui/audio/audio-file-upload.tsx) — File upload interface
- [app/ui/audio/audio-utils.ts](app/ui/audio/audio-utils.ts) — WAV conversion utilities
- [app/ui/audio/audio-recordings-list.tsx](app/ui/audio/audio-recordings-list.tsx) — Playback list
- [app/ui/audio/audio-recordings-context.tsx](app/ui/audio/audio-recordings-context.tsx) — Recordings state

**API Endpoints**
- [app/api/drupal/audio/route.ts](app/api/drupal/audio/route.ts) — Audio upload and linking
- [app/api/drupal/books/route.ts](app/api/drupal/books/route.ts) — Book creation
- [app/api/drupal/authors/route.ts](app/api/drupal/authors/route.ts) — Author creation and listing

## Tech stack

- **Framework**: Next.js 16 (App Router)
- **UI**: React 19, Tailwind CSS 4
- **Language**: TypeScript
- **Backend**: Node.js runtime
- **Authentication**: NextAuth v4
- **Database**: PostgreSQL (Neon)
- **CMS**: Drupal JSON:API backend
- **Testing**: Vitest
- **Utilities**: bcryptjs (password hashing), sanitize-html (content sanitization)

## Local development

1. Install dependencies.
2. Create or update [.env](.env).
3. Start the dev server.

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000

## Scripts

- `pnpm dev` — start dev server
- `pnpm build` — production build
- `pnpm start` — run production server
- `pnpm lint` — run lint checks
- `pnpm test` — run tests in watch mode
- `pnpm test:run` — run tests once
- `pnpm test:ui` — run tests with UI dashboard
- `pnpm test:drupal` — run Drupal permission checks

## Testing

This project uses **Vitest** to verify Drupal API connectivity and user permissions.

### Drupal Permission Tests

Before deploying, run permission tests to ensure the Drupal user has required access:

```bash
pnpm test:drupal
```

**Tests verify permission for:**
- Reading and creating taxonomy terms (authors)
- Reading and creating nodes (books)
- Reading and creating media entities (audio files)
- Relationship updates (linking media to nodes)

### Running All Tests

```bash
pnpm test          # watch mode
pnpm test:run      # single run (CI mode)
pnpm test:ui       # interactive UI dashboard
```

## Environment variables

Required values (validated at startup via [app/lib/validate-env.ts](app/lib/validate-env.ts) — missing values throw immediately with clear error):

- `POSTGRES_URL` — PostgreSQL connection string (Neon format)
- `NEXTAUTH_SECRET` — Secret for NextAuth session encryption
- `API_BASE_URL` — Drupal API base URL

Optional Drupal configuration (use defaults unless overriding):

- `DRUPAL_JSONAPI_NODE_TYPE` (default: `book`)
- `DRUPAL_AUDIO_FIELD_NAME` (default: `field_audio_recording`)
- `DRUPAL_MEDIA_AUDIO_BUNDLE` (default: `spoken_word`)
- `DRUPAL_MEDIA_AUDIO_SOURCE_FIELD` (default: `field_media_audio_file`)
- `DRUPAL_AUTHOR_RELATIONSHIP_TYPE` (default: `taxonomy_term--author`)
- `DRUPAL_AUTHOR_FIELD_NAME` (default: `field_author`)
- `DRUPAL_SUBTITLE_FIELD_NAME` (default: `field_subtitle`)
- `DRUPAL_UPLOAD_MIME_TYPE` — Recommended: `audio/wav`

**Drupal OAuth 2.0 Authentication (required):**

- `DRUPAL_OAUTH_CLIENT_ID` — OAuth 2.0 Client ID from Drupal consumer
- `DRUPAL_OAUTH_CLIENT_SECRET` — OAuth 2.0 Client Secret from Drupal consumer

**Note:** This application uses OAuth 2.0 Client Credentials flow for secure Drupal API access.

## Audio upload behavior

The API route at [app/api/drupal/audio/route.ts](app/api/drupal/audio/route.ts) does the following:

1. Receives uploaded audio from the browser.
2. Tries direct upload to the configured node field.
3. If the node field is not a file field, switches to media flow:
	 - upload file to media bundle source field
	 - create media entity from file
	 - attach media to node relationship

The UI upload inputs are:

- recorder at [app/ui/audio/audio-recorder.tsx](app/ui/audio/audio-recorder.tsx)
- file uploader at [app/ui/audio/audio-file-upload.tsx](app/ui/audio/audio-file-upload.tsx)

Both:

- convert/normalize audio to WAV before upload when possible
- upload to the same API endpoint and Drupal linking flow
- optimistically update the connected recordings list

Recorder-specific behavior:

- converts recorded audio to WAV
- uses filename format `recording-{slug}-{YYYY-MM-DDTHH:mm:ss}.wav`
- shows timer and upload size guidance
- warns users before accidental navigation/refresh with pending recordings

File upload-specific behavior:

- accepts `audio/*` files from local disk
- uses filename format `upload-{slug}-{YYYY-MM-DDTHH:mm:ss}.wav`
- falls back to original selected file if WAV conversion fails

## Limits

- Server upload limit is currently 25MB.
- WAV files are larger than compressed formats; practical recording length is short (roughly a few minutes).
- Upload endpoint accepts one file per request.
- Drupal permissions and JSON:API access must allow file/media creation and node relationship updates.
