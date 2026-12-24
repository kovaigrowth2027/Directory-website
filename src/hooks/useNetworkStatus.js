import { useEffect, useRef, useState } from 'react';
import { useToast } from './useToast';

/**
 * Tracks browser online/offline state and transitions cleanly with timer/listener cleanup.
 */
export function useNetworkStatus() {
  const { showToast } = useToast();
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
      : true
  );
  const [justReconnected, setJustReconnected] = useState(false);
  const wasOfflineRef = useRef(
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? !navigator.onLine
      : false
  );
  const timerRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleOffline = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      wasOfflineRef.current = true;
      setIsOnline(false);
      setJustReconnected(false);
      showToast({
        type: 'error',
        title: "You're offline",
        message: 'Internet connection lost. Directory updates will resume when you reconnect.',
        duration: 5000
      });
    };

    const handleOnline = () => {
      setIsOnline(true);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        setJustReconnected(true);
        showToast({
          type: 'success',
          title: "You're back online",
          message: 'Internet connection restored.',
          duration: 3800
        });
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          setJustReconnected(false);
          timerRef.current = null;
        }, 4500);
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [showToast]);

  return { isOnline, justReconnected };
}
