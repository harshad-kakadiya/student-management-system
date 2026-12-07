import { useEffect, useRef } from 'react';
import { useConfirm } from '../context/ConfirmContext.jsx';

async function askReloadConfirm(confirm) {
  return confirm({
    title: 'Reload site?',
    message: 'Changes you made may not be saved.',
    confirmLabel: 'Reload',
    cancelLabel: 'Cancel',
    danger: true,
  });
}

/**
 * Custom themed reload confirm wherever the platform allows it:
 * - F5 / Ctrl+R / Cmd+R (keyboard)
 * - Navigation API reload when `canIntercept` is true
 *
 * Browser toolbar Refresh / tab close cannot be replaced with custom UI
 * (Chrome/Edge/WebKit block it). We never use `beforeunload`, so the
 * native "Reload site?" alert will not appear.
 */
export default function useUnsavedChangesGuard(when) {
  const confirm = useConfirm();
  const askingRef = useRef(false);
  const bypassRef = useRef(false);
  const whenRef = useRef(when);
  whenRef.current = Boolean(when);

  useEffect(() => {
    const runConfirmThenReload = async () => {
      if (!whenRef.current || askingRef.current || bypassRef.current) return false;
      askingRef.current = true;
      try {
        const ok = await askReloadConfirm(confirm);
        if (ok) {
          bypassRef.current = true;
          // Prefer Navigation API reload so a second intercept can no-op via bypass
          if (window.navigation?.reload) window.navigation.reload();
          else window.location.reload();
        }
        return ok;
      } finally {
        askingRef.current = false;
      }
    };

    const onKeyDown = (e) => {
      if (!whenRef.current || bypassRef.current) return;
      const key = e.key;
      const isRefresh =
        key === 'F5' ||
        ((e.ctrlKey || e.metaKey) && !e.altKey && (key === 'r' || key === 'R'));
      if (!isRefresh) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      void runConfirmThenReload();
    };

    const onNavigate = (event) => {
      if (bypassRef.current) return;
      if (!whenRef.current) return;
      if (event.navigationType !== 'reload') return;

      // Cancel/intercept when the browser allows it
      if (event.cancelable) {
        try {
          event.preventDefault();
        } catch {
          /* ignore */
        }
      }

      if (event.canIntercept) {
        event.intercept({
          handler: async () => {
            const ok = await askReloadConfirm(confirm);
            if (ok) {
              bypassRef.current = true;
              window.location.reload();
            }
            // If cancelled, intercept handler ends without navigating → stay on page
          },
        });
        return;
      }

      // canIntercept false (typical for toolbar Refresh) — cannot show custom UI
    };

    window.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    if (window.navigation?.addEventListener) {
      window.navigation.addEventListener('navigate', onNavigate);
    }

    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      if (window.navigation?.removeEventListener) {
        window.navigation.removeEventListener('navigate', onNavigate);
      }
    };
  }, [confirm]);
}
