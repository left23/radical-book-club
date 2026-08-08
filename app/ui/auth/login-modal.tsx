"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

type LoginModalProps = {
  isOpen: boolean;
  onCloseAction: () => void;
};

export default function LoginModal({ isOpen, onCloseAction }: LoginModalProps) {
  const router = useRouter();
  const [isMounted, setIsMounted] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = useMemo(() => {
    return identifier.trim().length > 0 && password.trim().length > 0 && !isSubmitting;
  }, [identifier, password, isSubmitting]);

  useEffect(() => {
    setIsMounted(true);
    return () => setIsMounted(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onCloseAction();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onCloseAction]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  if (!isMounted || !isOpen) {
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const result = await signIn("credentials", {
      redirect: false,
      identifier,
      password,
    });

    setIsSubmitting(false);

    if (!result || result.error) {
      setError("Invalid email/name or password.");
      return;
    }

    setIdentifier("");
    setPassword("");
    onCloseAction();
    router.refresh();
  }

  const modal = (
    <div
      className="fixed inset-0 z-1001 flex items-center justify-center bg-black/60 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-title"
      onClick={onCloseAction}
    >
      <div
        className="w-full max-w-sm rounded-lg border border-border bg-background p-5 shadow-lg"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="login-title" className="text-lg font-semibold">
          Log in
        </h2>

        <form className="mt-4 space-y-3" onSubmit={handleSubmit}>
          <label className="block text-sm">
            <span>Email or name</span>
            <input
              className="mt-1 w-full rounded border border-border bg-transparent px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
              type="text"
              name="identifier"
              autoComplete="username"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="you@example.com or your name"
              required
            />
          </label>

          <label className="block text-sm">
            <span>Password</span>
            <input
              className="mt-1 w-full rounded border border-border bg-transparent px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>

          {error ? <p className="text-sm text-red-500">{error}</p> : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              className="rounded border px-3 py-1"
              onClick={onCloseAction}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded border px-3 py-1"
              disabled={!canSubmit}
            >
              {isSubmitting ? "Signing in..." : "Log in"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
