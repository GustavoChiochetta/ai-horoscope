import { useState } from 'react';
import { CheckoutCancel, CheckoutSuccess } from './pages/CheckoutResult.tsx';
import { Policy } from './pages/Policy.tsx';
import { SignupModal } from './signup/SignupModal.tsx';

// Placeholder look until the design milestone (M8). Layout is mobile-first.
// Five fixed paths, so a switch on the pathname is enough; no router library.
export function App({ location = window.location }: { location?: Pick<Location, 'pathname' | 'search'> }) {
  const params = new URLSearchParams(location.search);
  let page: React.ReactNode;
  switch (location.pathname) {
    case '/checkout/success':
      page = <CheckoutSuccess orderId={params.get('order')} />;
      break;
    case '/checkout/cancel':
      page = <CheckoutCancel />;
      break;
    case '/privacy':
      page = <Policy title="Privacy policy" />;
      break;
    case '/terms':
      page = <Policy title="Terms of service" />;
      break;
    default:
      page = <Landing openOnLoad={params.has('retry')} />;
  }
  return (
    <div className="flex min-h-dvh flex-col bg-slate-950 text-slate-100">
      <main className="flex flex-1 flex-col">{page}</main>
      <Footer />
    </div>
  );
}

function Landing({ openOnLoad }: { openOnLoad: boolean }) {
  const [open, setOpen] = useState(openOnLoad);
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-10 text-center sm:px-8">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">AI Horoscope</h1>
      <p className="max-w-prose text-base text-slate-300 sm:text-lg">Your full birth chart, explained, in minutes.</p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-11 w-full max-w-xs rounded-full bg-violet-500 px-6 py-3 font-medium text-white hover:bg-violet-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 sm:w-auto"
      >
        Get my birth chart
      </button>
      <SignupModal open={open} onClose={() => setOpen(false)} />
    </section>
  );
}

function Footer() {
  return (
    <footer className="flex flex-col items-center gap-2 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 text-sm text-slate-400 sm:flex-row sm:justify-center sm:gap-6">
      <nav className="flex gap-6">
        <a href="/privacy" className="inline-flex min-h-11 items-center hover:text-slate-200">Privacy</a>
        <a href="/terms" className="inline-flex min-h-11 items-center hover:text-slate-200">Terms</a>
      </nav>
      <p>
        Place data ©{' '}
        <a href="https://www.geonames.org/" className="underline underline-offset-4 hover:text-slate-200">GeoNames</a>, CC BY 4.0
      </p>
    </footer>
  );
}
