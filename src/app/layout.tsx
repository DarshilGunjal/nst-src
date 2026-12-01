import type { Metadata } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans, Syne } from 'next/font/google';
import './globals.css';
import { PortalProvider } from '@/components/shell/PortalContext';
import { PortalShell } from '@/components/shell/PortalShell';

const syne = Syne({
  variable: '--font-syne',
  subsets: ['latin'],
  weight: ['600', '700', '800'],
});

const jakarta = Plus_Jakarta_Sans({
  variable: '--font-jakarta',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

const jetbrains = JetBrains_Mono({
  variable: '--font-jetbrains',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
});

export const metadata: Metadata = {
  title: 'NST ADYPU SRC · Student Representative Council (2026–2030)',
  description:
    'Central student-facing governance, issue resolution pipeline, town halls, clubs, and opportunities portal for Ramanujan, Turing, and Hopper cohorts at NST ADYPU Campus, Pune.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="alabaster"
      className={`${syne.variable} ${jakarta.variable} ${jetbrains.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen flex flex-col swiss-grid-bg selection:bg-[var(--accent)] selection:text-[var(--accent-ink)]">
        <PortalProvider>
          <PortalShell>{children}</PortalShell>
        </PortalProvider>
      </body>
    </html>
  );
}
