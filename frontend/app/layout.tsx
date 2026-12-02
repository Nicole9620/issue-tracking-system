import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AppProvider } from '@/context/AppContext';
import './style.css';
import './form.css';

export const metadata: Metadata = { title: 'Issue Tracker', description: 'Track, assign and resolve issues with your team' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body><AppProvider>{children}</AppProvider></body>
    </html>
  );
}
