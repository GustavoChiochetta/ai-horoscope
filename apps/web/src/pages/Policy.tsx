// shortcut: placeholder until the real legal texts (M9, reviewed by an accountant/lawyer).
export function Policy({ title }: { title: string }) {
  return (
    <section className="mx-auto flex w-full max-w-prose flex-1 flex-col gap-4 px-4 py-10">
      <h1 className="text-2xl font-semibold sm:text-4xl">{title}</h1>
      <p className="text-slate-300">This page is coming soon.</p>
      <a href="/" className="text-violet-300 underline underline-offset-4">Back to the home page</a>
    </section>
  );
}
