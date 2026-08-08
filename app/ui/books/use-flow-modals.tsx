'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

type InputState = {
  open: boolean;
  title: string;
  message: string;
  placeholder: string;
  value: string;
  resolve: ((value: string | null) => void) | null;
};

type ConfirmState = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  resolve: ((value: boolean) => void) | null;
};

type SelectState = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  choices: Array<{ value: string; label: string }>;
  selectedValue: string;
  resolve: ((value: string | null) => void) | null;
};

type NoticeState = {
  open: boolean;
  title: string;
  message: string;
  buttonLabel: string;
  resolve: (() => void) | null;
};

const inputDefault: InputState = {
  open: false,
  title: '',
  message: '',
  placeholder: '',
  value: '',
  resolve: null,
};

const confirmDefault: ConfirmState = {
  open: false,
  title: '',
  message: '',
  confirmLabel: 'Confirm',
  cancelLabel: 'Cancel',
  resolve: null,
};

const selectDefault: SelectState = {
  open: false,
  title: '',
  message: '',
  confirmLabel: 'Continue',
  cancelLabel: 'Cancel',
  choices: [],
  selectedValue: '',
  resolve: null,
};

const noticeDefault: NoticeState = {
  open: false,
  title: '',
  message: '',
  buttonLabel: 'OK',
  resolve: null,
};

export function useFlowModals() {
  const [inputState, setInputState] = useState<InputState>(inputDefault);
  const [confirmState, setConfirmState] = useState<ConfirmState>(confirmDefault);
  const [selectState, setSelectState] = useState<SelectState>(selectDefault);
  const [noticeState, setNoticeState] = useState<NoticeState>(noticeDefault);
  const [isMounted, setIsMounted] = useState(false);

  const hasOpenModal = inputState.open || confirmState.open || selectState.open || noticeState.open;

  useEffect(() => {
    setIsMounted(true);
    return () => setIsMounted(false);
  }, []);

  useEffect(() => {
    if (!hasOpenModal) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [hasOpenModal]);

  const promptAction = useCallback((options: {
    title: string;
    message?: string;
    placeholder?: string;
  }): Promise<string | null> => {
    return new Promise((resolve) => {
      setInputState({
        open: true,
        title: options.title,
        message: options.message || '',
        placeholder: options.placeholder || '',
        value: '',
        resolve,
      });
    });
  }, []);

  const confirmAction = useCallback((options: {
    title: string;
    message?: string;
    confirmLabel?: string;
    cancelLabel?: string;
  }): Promise<boolean> => {
    return new Promise((resolve) => {
      setConfirmState({
        open: true,
        title: options.title,
        message: options.message || '',
        confirmLabel: options.confirmLabel || 'Confirm',
        cancelLabel: options.cancelLabel || 'Cancel',
        resolve,
      });
    });
  }, []);

  const selectAction = useCallback((options: {
    title: string;
    message?: string;
    choices: Array<{ value: string; label: string }>;
    confirmLabel?: string;
    cancelLabel?: string;
  }): Promise<string | null> => {
    return new Promise((resolve) => {
      setSelectState({
        open: true,
        title: options.title,
        message: options.message || '',
        confirmLabel: options.confirmLabel || 'Continue',
        cancelLabel: options.cancelLabel || 'Cancel',
        choices: options.choices,
        selectedValue: options.choices[0]?.value || '',
        resolve,
      });
    });
  }, []);

  const noticeAction = useCallback((options: {
    title: string;
    message: string;
    buttonLabel?: string;
  }): Promise<void> => {
    return new Promise((resolve) => {
      setNoticeState({
        open: true,
        title: options.title,
        message: options.message,
        buttonLabel: options.buttonLabel || 'OK',
        resolve,
      });
    });
  }, []);

  const closeInput = (value: string | null) => {
    inputState.resolve?.(value);
    setInputState(inputDefault);
  };

  const closeConfirm = (value: boolean) => {
    confirmState.resolve?.(value);
    setConfirmState(confirmDefault);
  };

  const closeSelect = (value: string | null) => {
    selectState.resolve?.(value);
    setSelectState(selectDefault);
  };

  const closeNotice = () => {
    noticeState.resolve?.();
    setNoticeState(noticeDefault);
  };

  const ModalHost = useMemo(() => {
    return function ModalHostComponent() {
      if (!isMounted) {
        return null;
      }

      return createPortal(
        <>
          {inputState.open ? (
            <div
              className="fixed inset-0 z-1000 flex items-center justify-center bg-black/50 p-4"
              onClick={() => closeInput(null)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="flow-modal-input-title"
                className="w-full max-w-md rounded-md border border-border bg-surface p-5 shadow-lg"
                onClick={(event) => event.stopPropagation()}
              >
                <h3 id="flow-modal-input-title" className="text-lg font-semibold text-foreground">{inputState.title}</h3>
                {inputState.message ? (
                  <p className="mt-2 whitespace-pre-line text-sm text-muted">{inputState.message}</p>
                ) : null}
                <input
                  autoFocus
                  className="mt-4 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
                  placeholder={inputState.placeholder}
                  value={inputState.value}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      closeInput(null);
                    }

                    if (event.key === 'Enter') {
                      event.preventDefault();
                      closeInput(inputState.value);
                    }
                  }}
                  onChange={(event) =>
                    setInputState((prev) => ({
                      ...prev,
                      value: event.target.value,
                    }))
                  }
                />
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    className="rounded-md border border-border px-3 py-2 text-sm text-foreground"
                    onClick={() => closeInput(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="rounded-md border border-teal-700 bg-teal-600 px-3 py-2 text-sm text-white"
                    onClick={() => closeInput(inputState.value)}
                  >
                    Continue
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {confirmState.open ? (
            <div
              className="fixed inset-0 z-1000 flex items-center justify-center bg-black/50 p-4"
              onClick={() => closeConfirm(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="flow-modal-confirm-title"
                className="w-full max-w-md rounded-md border border-border bg-surface p-5 shadow-lg"
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    closeConfirm(false);
                  }

                  if (event.key === 'Enter') {
                    event.preventDefault();
                    closeConfirm(true);
                  }
                }}
              >
                <h3 id="flow-modal-confirm-title" className="text-lg font-semibold text-foreground">{confirmState.title}</h3>
                {confirmState.message ? (
                  <p className="mt-2 whitespace-pre-line text-sm text-muted">{confirmState.message}</p>
                ) : null}
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    className="rounded-md border border-border px-3 py-2 text-sm text-foreground"
                    onClick={() => closeConfirm(false)}
                  >
                    {confirmState.cancelLabel}
                  </button>
                  <button
                    type="button"
                    className="rounded-md border border-teal-700 bg-teal-600 px-3 py-2 text-sm text-white"
                    onClick={() => closeConfirm(true)}
                  >
                    {confirmState.confirmLabel}
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {selectState.open ? (
            <div
              className="fixed inset-0 z-1000 flex items-center justify-center bg-black/50 p-4"
              onClick={() => closeSelect(null)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="flow-modal-select-title"
                className="w-full max-w-md rounded-md border border-border bg-surface p-5 shadow-lg"
                onClick={(event) => event.stopPropagation()}
              >
                <h3 id="flow-modal-select-title" className="text-lg font-semibold text-foreground">{selectState.title}</h3>
                {selectState.message ? (
                  <p className="mt-2 whitespace-pre-line text-sm text-muted">{selectState.message}</p>
                ) : null}
                <select
                  autoFocus
                  className="mt-4 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
                  value={selectState.selectedValue}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      closeSelect(null);
                    }

                    if (event.key === 'Enter') {
                      event.preventDefault();
                      closeSelect(selectState.selectedValue || null);
                    }
                  }}
                  onChange={(event) =>
                    setSelectState((prev) => ({
                      ...prev,
                      selectedValue: event.target.value,
                    }))
                  }
                >
                  {selectState.choices.map((choice) => (
                    <option key={choice.value} value={choice.value}>
                      {choice.label}
                    </option>
                  ))}
                </select>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    className="rounded-md border border-border px-3 py-2 text-sm text-foreground"
                    onClick={() => closeSelect(null)}
                  >
                    {selectState.cancelLabel}
                  </button>
                  <button
                    type="button"
                    className="rounded-md border border-teal-700 bg-teal-600 px-3 py-2 text-sm text-white"
                    onClick={() => closeSelect(selectState.selectedValue || null)}
                  >
                    {selectState.confirmLabel}
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {noticeState.open ? (
            <div
              className="fixed inset-0 z-1000 flex items-center justify-center bg-black/50 p-4"
              onClick={closeNotice}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="flow-modal-notice-title"
                className="w-full max-w-md rounded-md border border-border bg-surface p-5 shadow-lg"
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                  if (event.key === 'Escape' || event.key === 'Enter') {
                    event.preventDefault();
                    closeNotice();
                  }
                }}
              >
                <h3 id="flow-modal-notice-title" className="text-lg font-semibold text-foreground">{noticeState.title}</h3>
                <p className="mt-2 whitespace-pre-line text-sm text-muted">{noticeState.message}</p>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    className="rounded-md border border-teal-700 bg-teal-600 px-3 py-2 text-sm text-white"
                    onClick={closeNotice}
                  >
                    {noticeState.buttonLabel}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </>,
        document.body
      );
    };
  }, [inputState, confirmState, selectState, noticeState, isMounted]);

  return {
    promptAction,
    confirmAction,
    selectAction,
    noticeAction,
    ModalHost,
  };
}
