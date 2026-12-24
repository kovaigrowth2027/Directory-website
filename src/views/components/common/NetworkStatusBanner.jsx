import React from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { useNetworkStatus } from '../../../hooks/useNetworkStatus';

export function NetworkStatusBanner() {
  const { isOnline, justReconnected } = useNetworkStatus();

  if (isOnline && !justReconnected) return null;

  return (
    <div
      className={`network-status-banner ${isOnline ? 'network-status-online' : 'network-status-offline'}`}
      role={isOnline ? 'status' : 'alert'}
      aria-live={isOnline ? 'polite' : 'assertive'}
    >
      <div className="container d-flex align-items-center justify-content-center gap-2 flex-wrap">
        {isOnline ? <Wifi size={16} aria-hidden="true" /> : <WifiOff size={16} aria-hidden="true" />}
        <span className="fw-600">
          {isOnline
            ? "You're back online! Connection restored."
            : "You're offline. Please check your internet connection."}
        </span>
      </div>
    </div>
  );
}
