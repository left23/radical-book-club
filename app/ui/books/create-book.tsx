'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { chooseAuthorFlow } from '@/app/ui/books/author-flow';
import { createBookWithAuthorChoiceFlow } from '@/app/ui/books/book-flow';
import { useFlowModals } from '@/app/ui/books/use-flow-modals';

export default function CreateBook() {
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

  const handleAddBook = async () => {
    if (isCreating) {
      return;
    }

    setErrorMessage('');
    setStatusMessage('Loading authors...');

    setIsCreating(true);
    setErrorMessage('');

    try {
      const payload = await createBookWithAuthorChoiceFlow({
        chooseAuthorAction: () =>
          chooseAuthorFlow({
            setStatusMessageAction: setStatusMessage,
            setErrorMessageAction: setErrorMessage,
            promptAction,
            confirmAction,
            selectAction,
          }),
        setStatusMessageAction: setStatusMessage,
        setErrorMessageAction: setErrorMessage,
        promptAction,
      });

      if (!payload) {
        setStatusMessage('');
        return;
      }

      setErrorMessage('');
      await noticeAction({
        title: 'Book created',
        message: payload.message || 'Book created.',
        buttonLabel: 'Load book',
      });
      if (payload.slug) {
        router.push(`/books/${payload.slug}`);
        return;
      } else {
        router.push('/books');
      }
      router.refresh();
    } catch {
      setStatusMessage('');
      setErrorMessage('Unexpected error while creating book.');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleAddBook}
        disabled={isCreating}
        className="rounded-md border border-teal-700 bg-teal-600 px-4 py-2 text-white shadow-sm hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isCreating ? 'Creating...' : 'Add book'}
      </button>

      <ModalHost />
    </div>
  );
}
