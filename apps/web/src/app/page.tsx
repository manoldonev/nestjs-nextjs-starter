const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000/api';

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24">
      <div className="w-full max-w-5xl">
        <div className="mb-12 text-center">
          <h1 className="mb-4 bg-linear-to-r from-primary to-secondary bg-clip-text text-6xl font-bold text-transparent">
            Welcome
          </h1>
          <p className="mb-2 text-2xl text-gray-600 dark:text-gray-400">
            Full-stack starter with NestJS + Next.js
          </p>
        </div>

        <div className="mb-12 grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border border-gray-200 p-6 dark:border-gray-800">
            <h2 className="mb-3 text-xl font-semibold">NestJS Backend</h2>
            <p className="text-gray-600 dark:text-gray-400">
              Powerful Node.js framework with TypeScript support, dependency
              injection, and modular architecture.
            </p>
          </div>

          <div className="rounded-lg border border-gray-200 bg-primary/5 p-6 dark:border-gray-800">
            <h2 className="mb-3 text-xl font-semibold">Next.js Frontend</h2>
            <p className="text-gray-600 dark:text-gray-400">
              React framework with server-side rendering, file-based routing,
              and optimized performance.
            </p>
          </div>
        </div>

        <div className="mt-12 text-center">
          <a
            href={`${apiUrl}/health`}
            className="inline-block rounded-lg bg-primary px-8 py-4 text-lg font-semibold text-white transition-colors hover:bg-primary/90"
          >
            Check API health
          </a>
        </div>

        <div className="mt-8 text-center text-sm text-gray-500">
          <p>
            API at{' '}
            <code className="rounded bg-gray-100 px-2 py-1 dark:bg-gray-800">
              {apiUrl}
            </code>
          </p>
        </div>
      </div>
    </main>
  );
}
