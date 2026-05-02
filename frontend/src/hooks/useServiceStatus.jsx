import { useState, useEffect, useRef } from 'react';
import { marketApi } from '../utils/api';

/**
 * Polls the Python market-data service health endpoint.
 * Returns { online: bool, checking: bool, lastChecked: Date|null }
 */
export function useServiceStatus() {
  const [online, setOnline]       = useState(true);   // optimistic default
  const [checking, setChecking]   = useState(false);
  const [lastChecked, setLastChecked] = useState(null);
  const intervalRef = useRef(null);

  const check = async () => {
    setChecking(true);
    try {
      await marketApi.getMarketStatus();   // lightweight endpoint
      setOnline(true);
    } catch {
      setOnline(false);
    } finally {
      setChecking(false);
      setLastChecked(new Date());
    }
  };

  useEffect(() => {
    check();                                    // immediate check
    intervalRef.current = setInterval(check, 30000);  // every 30s
    return () => clearInterval(intervalRef.current);
  }, []);

  return { online, checking, lastChecked, retry: check };
}
