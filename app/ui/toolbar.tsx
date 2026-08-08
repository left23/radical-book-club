"use client";

import CreateBook from '@/app/ui/books/create-book';
import CreateAuthor from '@/app/ui/books/create-author';
import LoginModal from '@/app/ui/auth/login-modal';
import { useState } from 'react';
import { useSession } from "next-auth/react";

export default function Toolbar() {
  const { status } = useSession();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  return (
    <div className="fixed top-0 flex gap-2 h-12 w-full items-center bg-background px-4">

      {status === "authenticated" ? (
        <>
          <CreateBook />
          <CreateAuthor />
        </>
      ) : (
        <button
          className="rounded border px-3 py-1"
          onClick={() => setIsLoginModalOpen(true)}
        >
          Log in
        </button>
      )}

      <LoginModal
        isOpen={isLoginModalOpen}
        onCloseAction={() => setIsLoginModalOpen(false)}
      />
    </div>
  );
}
