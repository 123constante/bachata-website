import GlobalLayout from '@/components/layout/GlobalLayout';
import { Button } from '@/components/ui/button';
import { buildBreadcrumbs } from '@/lib/breadcrumbs';

// Who needs what (drawing): the stop page behind the reminder email, same look as the photo one.
// View only: what has happened and the button's action come in as props.

export default function StopEmailsView({ done, onStop }: { done: boolean; onStop: () => void }) {
  return (
    <GlobalLayout breadcrumbs={buildBreadcrumbs('stopPhotoEmails')}>
      <div className="w-full max-w-md mx-auto px-4 pt-8 pb-24 min-h-[60vh]" aria-live="polite">
        {done ? (
          <>
            <h1 className="text-2xl font-semibold mb-2">Stopped</h1>
            <p className="text-sm text-muted-foreground">You will get no more profile reminders. Ticket emails and sign-in emails still arrive.</p>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold mb-2">Stop profile reminders?</h1>
            <p className="text-sm text-muted-foreground mb-6">Ticket emails and sign-in emails still arrive.</p>
            <Button size="lg" className="w-full" onClick={onStop}>Stop these emails</Button>
          </>
        )}
      </div>
    </GlobalLayout>
  );
}
