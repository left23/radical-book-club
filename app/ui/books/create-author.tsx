'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { resolveAuthorByNameOrCreate } from '@/app/ui/books/author-flow';
import { createBookFlow } from '@/app/ui/books/book-flow';
import { useFlowModals } from '@/app/ui/books/use-flow-modals';

export default function CreateAuthor() {
  const router = useRouter();
  const [isCreating, setIsCreating] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const { promptAction, confirmAction, selectAction, noticeAction, ModalHost } = useFlowModals();

  useEffect(() => {
    if (!errorMessage) {
      return;
    }

    let isActive = true;
    void noticeAction({ title: 'Error', message: errorMessage }).then(() => {
      if (isActive) {
        setErrorMessage('');
      }
    });

    return () => {
      isActive = false;
    };
  }, [errorMessage, noticeAction]);

  useEffect(() => {
    if (!statusMessage || statusMessage.endsWith('...') || errorMessage) {
      return;
    }

    let isActive = true;
    void noticeAction({ title: 'Status', message: statusMessage }).then(() => {
      if (isActive) {
        setStatusMessage('');
      }
    });

    return () => {
      isActive = false;
    };
  }, [statusMessage, errorMessage, noticeAction]);

  const handleAddAuthor = async () => {
    if (isCreating) {
      return;
    }

    setIsCreating(true);
    setErrorMessage('');
    setStatusMessage('');

    try {
      const providedName = await promptAction({
        title: 'Author name',
        message: 'Enter author name (example: Lastname, Firstname).',
        placeholder: 'Lastname, Firstname',
      });
      if (providedName === null) {
        setStatusMessage('');
        return;
      }

      const name = providedName.trim();
      if (!name) {
        setStatusMessage('');
        setErrorMessage('Author name is required.');
        return;
      }

      const resolved = await resolveAuthorByNameOrCreate({
        name,
        setStatusMessageAction: setStatusMessage,
        setErrorMessageAction: setErrorMessage,
      });
      if (!resolved) {
        setStatusMessage('');
        return;
      }

      const selectedAuthor = resolved.author;

      if (resolved.existed) {
        const shouldCreateBook = await confirmAction({
          title: 'Author already exists',
          message: `Author "${selectedAuthor.name}" already exists. Create a new book with this author now?`,
          confirmLabel: 'Create book',
          cancelLabel: 'Skip',
        });

        if (shouldCreateBook) {
          const bookPayload = await createBookFlow({
            authorId: selectedAuthor.id,
            setStatusMessageAction: setStatusMessage,
            setErrorMessageAction: setErrorMessage,
            promptAction,
          });

          if (!bookPayload) {
            setStatusMessage('');
            return;
          }

          setErrorMessage('');
          await noticeAction({
            title: 'Book created',
            message: bookPayload.message || 'Book created.',
            buttonLabel: 'Load book',
          });
          if (bookPayload.slug) {
            router.push(`/books/${bookPayload.slug}`);
            return;
          } else {
            router.push('/books');
          }
          router.refresh();
          return;
        }

        setErrorMessage('');
        setStatusMessage(`Using existing author: ${selectedAuthor.name}`);
        router.push('/books');
        router.refresh();
        return;
      }

      setErrorMessage('');
      setStatusMessage(`Author created: ${selectedAuthor.name}`);
      router.push('/books');
      router.refresh();
    } catch {
      setStatusMessage('');
      setErrorMessage('Unexpected error while creating author.');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleAddAuthor}
        disabled={isCreating}
        className="rounded-md border border-teal-700 bg-teal-600 px-4 py-2 text-white shadow-sm hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isCreating ? 'Creating...' : 'Add author'}
      </button>

      <ModalHost />
    </div>
  );
}

