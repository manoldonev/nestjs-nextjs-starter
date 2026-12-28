import type { Metadata } from 'next';
import './globals.css';

// The public domain, without https://. Not set in local development.
const webDomain = process.env.WEB_DOMAIN;

export const metadata: Metadata = {
  title: 'My App',
  description: 'Full-stack application built with NestJS and Next.js',
  // The canonical link names the one address of a page. './' is the path of the
  // current page without its query string, so /notes?sort=name points to /notes.
  // A page whose query string shows other content, such as ?page=2, sets its own
  // `alternates.canonical`. Without a domain there is no link, not a wrong one.
  ...(webDomain
    ? {
        metadataBase: new URL(`https://${webDomain}`),
        alternates: { canonical: './' },
      }
    : {}),
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <div className="min-h-screen bg-background text-foreground">
          {children}
        </div>
      </body>
    </html>
  );
}
