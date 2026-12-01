import { useEffect, useState } from 'react';
import { api, type OrderStatus } from '../api.ts';

const POLL_MS = 3000;
const MAX_POLLS = 20; // about one minute

const MESSAGES: Record<OrderStatus['status'] | 'unknown', { title: string; body: string }> = {
  paid: { title: 'Payment received', body: 'Your birth chart is being prepared. We will send it by email and WhatsApp.' },
  pending: { title: 'Waiting for your payment', body: 'This can take a moment. You can close this page; we will email you when it is ready.' },
  failed: { title: 'Payment failed', body: 'Your payment did not go through. You can try again.' },
  unknown: { title: 'Checking your payment…', body: '' },
};

export function CheckoutSuccess({ orderId }: { orderId: string | null }) {
  const [status, setStatus] = useState<OrderStatus['status'] | 'unknown'>('unknown');

  useEffect(() => {
    if (!orderId) return;
    let polls = 0;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      const order = await api.get<OrderStatus>(`/orders/${orderId}`).catch(() => null);
      if (order) setStatus(order.status);
      if (order?.status !== 'paid' && order?.status !== 'failed' && ++polls < MAX_POLLS) timer = setTimeout(check, POLL_MS);
    };
    check();
    return () => clearTimeout(timer);
  }, [orderId]);

  const { title, body } = MESSAGES[status];
  return (
    <Result title={title} body={body}>
      {status === 'failed' && <a href="/?retry=1" className={buttonClass}>Try again</a>}
    </Result>
  );
}

export function CheckoutCancel() {
  return (
    <Result title="Payment not completed" body="No money was taken. Your details are saved, so trying again is quick.">
      <a href="/?retry=1" className={buttonClass}>Try again</a>
    </Result>
  );
}

const buttonClass =
  'inline-flex min-h-11 items-center justify-center rounded-full bg-violet-500 px-6 font-medium text-white hover:bg-violet-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300';

function Result({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-10 text-center">
      <h1 className="text-2xl font-semibold sm:text-4xl">{title}</h1>
      {body && <p className="max-w-prose text-slate-300">{body}</p>}
      {children}
    </section>
  );
}
