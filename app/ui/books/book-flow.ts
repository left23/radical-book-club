'use client';

type BookFlowHandlers = {
  setStatusMessageAction: (value: string) => void;
  setErrorMessageAction: (value: string) => void;
  promptAction: (options: { title: string; message?: string; placeholder?: string }) => Promise<string | null>;
};

export type CreateBookResponse = {
  id?: string;
  slug?: string;
  title?: string;
  subtitle?: string;
  message?: string;
  error?: string;
};

export async function createBookFlow(options: {
  authorId: string;
  setStatusMessageAction: (value: string) => void;
  setErrorMessageAction: (value: string) => void;
  promptAction: (options: { title: string; message?: string; placeholder?: string }) => Promise<string | null>;
}): Promise<CreateBookResponse | null> {
  const {
    authorId,
    setStatusMessageAction,
    setErrorMessageAction,
    promptAction,
  } = options;

  const providedTitle = await promptAction({
    title: 'Book title',
    message: 'Enter title for the new book.',
    placeholder: 'Book title',
  });
  if (providedTitle === null) {
    return null;
  }

  const title = providedTitle.trim();
  if (!title) {
    setStatusMessageAction('');
    setErrorMessageAction('Title is required to create a book.');
    return null;
  }

  const subtitle = await promptAction({
    title: 'Book subtitle',
    message: 'Enter subtitle (optional).',
    placeholder: 'Subtitle',
  });
  if (subtitle === null) {
    return null;
  }

  const providedBody = await promptAction({
    title: 'Book summary/body',
    message: 'Enter summary/body (optional).',
    placeholder: 'Summary/body',
  });
  if (providedBody === null) {
    return null;
  }

  setStatusMessageAction('Creating book...');

  const response = await fetch('/api/drupal/books', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title,
      subtitle,
      body: providedBody.trim(),
      authorId,
    }),
  });

  const payload = (await response.json()) as CreateBookResponse;

  if (!response.ok) {
    setStatusMessageAction('');
    setErrorMessageAction(payload.error || 'Failed to create book.');
    return null;
  }

  return payload;
}

export async function createBookWithAuthorChoiceFlow({
  chooseAuthorAction,
  setStatusMessageAction,
  setErrorMessageAction,
  promptAction,
}: {
  chooseAuthorAction: () => Promise<{ id: string; name: string } | null>;
  setStatusMessageAction: (value: string) => void;
  setErrorMessageAction: (value: string) => void;
  promptAction: (options: { title: string; message?: string; placeholder?: string }) => Promise<string | null>;
}): Promise<CreateBookResponse | null> {
  const selectedAuthor = await chooseAuthorAction();
  if (!selectedAuthor) {
    setStatusMessageAction('');
    return null;
  }

  return await createBookFlow({
    authorId: selectedAuthor.id,
    setStatusMessageAction,
    setErrorMessageAction,
    promptAction,
  });
}
