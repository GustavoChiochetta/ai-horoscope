// Placeholder shell until the design milestone. Layout is mobile-first.
export function App() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-slate-950 px-4 py-10 text-center text-slate-100 sm:px-8">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">AI Horoscope</h1>
      <p className="max-w-prose text-base text-slate-300 sm:text-lg">
        Your full birth chart, explained, in minutes.
      </p>
      <button
        type="button"
        className="w-full max-w-xs rounded-full bg-violet-500 px-6 py-3 font-medium text-white hover:bg-violet-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 sm:w-auto"
      >
        Get my birth chart
      </button>
    </main>
  );
}
