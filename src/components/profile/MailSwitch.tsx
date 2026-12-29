'use client';
import { setMail } from '@/app/actions/members';
import { ErrorText } from '@/components/ui/Notice';
import { useAct } from '@/components/ui/useAct';

export function MailSwitch({ on, className }: { on: boolean; className: string }) {
  const { run, pending, error } = useAct();
  return (
    <>
      <button type="button" role="switch" aria-checked={on} disabled={pending} onClick={() => run(() => setMail(!on))} className={className}>
        Avisos por correo<span className="interruptor" aria-hidden="true" />
      </button>
      {error && <div className="px-5 pb-4"><ErrorText>{error}</ErrorText></div>}
    </>
  );
}
