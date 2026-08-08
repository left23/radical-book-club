'use client';

export type CreateAuthorResponse = {
  id?: string;
  slug?: string;
  name?: string;
  message?: string;
  error?: string;
};

export type AuthorOption = {
  id: string;
  name: string;
};

export type AuthorsListResponse = {
  authors?: AuthorOption[];
  error?: string;
};

type AuthorFlowHandlers = {
  setStatusMessageAction: (value: string) => void;
  setErrorMessageAction: (value: string) => void;
  promptAction: (options: { title: string; message?: string; placeholder?: string }) => Promise<string | null>;
  confirmAction: (options: { title: string; message?: string; confirmLabel?: string; cancelLabel?: string }) => Promise<boolean>;
  selectAction: (options: {
    title: string;
    message?: string;
    choices: Array<{ value: string; label: string }>;
    confirmLabel?: string;
    cancelLabel?: string;
  }) => Promise<string | null>;
};

type AuthorStatusHandlers = {
  setStatusMessageAction: (value: string) => void;
  setErrorMessageAction: (value: string) => void;
};

export type ResolveAuthorByNameResult = {
  author: AuthorOption;
  existed: boolean;
};

function normalizeName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9,\s]/g, '')
    .replace(/\s+/g, ' ');
}

function tokenSignature(value: string): string {
  return normalizeName(value)
    .replace(/,/g, ' ')
    .split(' ')
    .filter(Boolean)
    .sort()
    .join(' ');
}

function findSimilarAuthors(name: string, authors: AuthorOption[]): AuthorOption[] {
  const normalizedTarget = normalizeName(name);
  const targetSignature = tokenSignature(name);

  return authors.filter((author) => {
    const normalizedCandidate = normalizeName(author.name);
    if (!normalizedCandidate) {
      return false;
    }

    if (normalizedCandidate === normalizedTarget) {
      return true;
    }

    if (
      normalizedCandidate.includes(normalizedTarget) ||
      normalizedTarget.includes(normalizedCandidate)
    ) {
      return true;
    }

    return tokenSignature(author.name) === targetSignature;
  });
}

async function fetchAuthorsList({
  setStatusMessageAction,
  setErrorMessageAction,
}: AuthorStatusHandlers): Promise<AuthorOption[] | null> {
  const response = await fetch('/api/drupal/authors', {
    method: 'GET',
    cache: 'no-store',
  });

  const payload = (await response.json()) as AuthorsListResponse;

  if (!response.ok) {
    setStatusMessageAction('');
    setErrorMessageAction(payload.error || 'Failed to load authors.');
    return null;
  }

  return (payload.authors || []).filter((author) => author.id && author.name);
}

async function createAuthorByName(options: {
  name: string;
  setStatusMessageAction: (value: string) => void;
  setErrorMessageAction: (value: string) => void;
}): Promise<AuthorOption | null> {
  const { name, setStatusMessageAction, setErrorMessageAction } = options;

  setStatusMessageAction('Creating author...');

  const response = await fetch('/api/drupal/authors', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name }),
  });

  const payload = (await response.json()) as CreateAuthorResponse;

  if (!response.ok || !payload.id) {
    setStatusMessageAction('');
    setErrorMessageAction(payload.error || 'Failed to create author.');
    return null;
  }

  return {
    id: payload.id,
    name: payload.name || name,
  };
}

export async function resolveAuthorByNameOrCreate(options: {
  name: string;
  setStatusMessageAction: (value: string) => void;
  setErrorMessageAction: (value: string) => void;
}): Promise<ResolveAuthorByNameResult | null> {
  const { name, setStatusMessageAction, setErrorMessageAction } = options;

  const normalizedInput = normalizeName(name);
  if (!normalizedInput) {
    setStatusMessageAction('');
    setErrorMessageAction('Author name is required.');
    return null;
  }

  setStatusMessageAction('Checking existing authors...');
  const authors = await fetchAuthorsList({ setStatusMessageAction, setErrorMessageAction });
  if (!authors) {
    return null;
  }

  const exactMatch = authors.find((author) => normalizeName(author.name) === normalizedInput);
  if (exactMatch) {
    setStatusMessageAction('');
    return {
      author: exactMatch,
      existed: true,
    };
  }

  const created = await createAuthorByName({
    name,
    setStatusMessageAction,
    setErrorMessageAction,
  });

  if (!created) {
    return null;
  }

  return {
    author: created,
    existed: false,
  };
}

export async function createAuthorFlow({
  setStatusMessageAction,
  setErrorMessageAction,
  promptAction,
  confirmAction,
  selectAction,
}: AuthorFlowHandlers): Promise<AuthorOption | null> {
  const providedName = await promptAction({
    title: 'Author name',
    message: 'Enter author name (example: Lastname, Firstname).',
    placeholder: 'Lastname, Firstname',
  });
  if (providedName === null) {
    return null;
  }

  const name = providedName.trim();
  if (!name) {
    setStatusMessageAction('');
    setErrorMessageAction('Author name is required.');
    return null;
  }

  setStatusMessageAction('Checking existing authors...');
  const existingAuthors = await fetchAuthorsList({
    setStatusMessageAction,
    setErrorMessageAction,
  });
  if (!existingAuthors) {
    return null;
  }

  const similarAuthors = findSimilarAuthors(name, existingAuthors);

  if (similarAuthors.length) {
    const preview = similarAuthors
      .slice(0, 8)
      .map((author) => `- ${author.name}`)
      .join('\n');

    const shouldOpenChooser = await confirmAction({
      title: 'Possible matches found',
      message: `${preview}\n\nOpen author chooser instead?`,
      confirmLabel: 'Open chooser',
      cancelLabel: 'Create new',
    });

    if (shouldOpenChooser) {
      return await chooseAuthorFlow({
        setStatusMessageAction,
        setErrorMessageAction,
        promptAction,
        confirmAction,
        selectAction,
      });
    }
  }

  return await createAuthorByName({
    name,
    setStatusMessageAction,
    setErrorMessageAction,
  });
}

export async function chooseAuthorFlow({
  setStatusMessageAction,
  setErrorMessageAction,
  promptAction,
  confirmAction,
  selectAction,
}: AuthorFlowHandlers): Promise<AuthorOption | null> {
  const authors = await fetchAuthorsList({ setStatusMessageAction, setErrorMessageAction });
  if (!authors) {
    return null;
  }

  if (!authors.length) {
    const shouldCreate = await confirmAction({
      title: 'No authors found',
      message: 'Create one now?',
      confirmLabel: 'Create author',
      cancelLabel: 'Cancel',
    });
    if (!shouldCreate) {
      return null;
    }

    return await createAuthorFlow({
      setStatusMessageAction,
      setErrorMessageAction,
      promptAction,
      confirmAction,
      selectAction,
    });
  }

  const selectedValue = await selectAction({
    title: 'Choose author',
    message: 'Select an existing author or choose New author.',
    choices: [
      ...authors.map((author) => ({ value: author.id, label: author.name })),
      { value: '__new__', label: 'New author' },
    ],
    confirmLabel: 'Continue',
    cancelLabel: 'Cancel',
  });

  if (selectedValue === null) {
    return null;
  }

  if (selectedValue === '__new__') {
    return await createAuthorFlow({
      setStatusMessageAction,
      setErrorMessageAction,
      promptAction,
      confirmAction,
      selectAction,
    });
  }

  return authors.find((author) => author.id === selectedValue) || null;
}
