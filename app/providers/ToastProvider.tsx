'use client';

import { Toaster } from 'react-hot-toast';

export default function ToastProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-default)',
            fontSize: '14px',
          },
          success: { iconTheme: { primary: '#4f8f3a', secondary: 'var(--bg-secondary)' } },
          error: { iconTheme: { primary: '#b5483a', secondary: 'var(--bg-secondary)' } },
        }}
      />
      {children}
    </>
  );
}
