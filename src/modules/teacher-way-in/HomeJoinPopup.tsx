// The drawn popup over the live home page. The page decides when (pages/Index); this is the dialog around it.
import { useEffect } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useLocation, useNavigate } from 'react-router-dom';
import { joinHref } from '@/lib/joinAsk';
import { trackAuthStep } from '@/lib/trackAuthStep';
import '@/modules/dancer-app/theme/dancer-color.css';
import '@/modules/dancer-app/theme/gigPoster.css';
import './teachWayIn.css';
import { TEACH_PATH } from './paths';
import { HomePopup } from './views/Journey';

const HomeJoinPopup = ({ onClose }: { onClose: () => void }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const leave = (to: string) => { onClose(); navigate(to); };
  // The join card is off here, so the popup counts the home "shown".
  useEffect(() => { trackAuthStep({ step: 'join_home', outcome: 'shown' }); }, []);
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPrimitive.Portal>
        {/* The drawn sheet is itself the dialog, so this layer only holds the focus, Escape and the scroll. */}
        <DialogPrimitive.Content
          role="presentation"
          aria-describedby={undefined}
          className="fixed inset-0 z-[70] outline-none"
          // Focus the layer, not the first button: the popup opens by itself, and a ring on the X is not drawn.
          onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}
        >
          <DialogPrimitive.Title className="sr-only">Join</DialogPrimitive.Title>
          <HomePopup
            onJoin={() => { trackAuthStep({ step: 'join_home', outcome: 'ok' }); leave(joinHref(pathname)); }}
            onTeach={() => leave(TEACH_PATH)}
            onClose={onClose}
          />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default HomeJoinPopup;
