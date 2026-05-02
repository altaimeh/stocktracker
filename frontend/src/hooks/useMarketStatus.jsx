import { useState, useEffect } from 'react';
import { marketApi } from '../utils/api';

export function useMarketStatus() {
  const [isOpen, setIsOpen] = useState(false);
  const [statusData, setStatusData] = useState(null);

  useEffect(() => {
    const check = async () => {
      try {
        const { data } = await marketApi.getMarketStatus();
        setIsOpen(data.is_open);
        setStatusData(data);
      } catch {
        // Fallback: check client-side
        const now = new Date();
        const et = new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' }));
        const day = et.getDay();
        const hours = et.getHours();
        const minutes = et.getMinutes();
        const totalMins = hours * 60 + minutes;
        const isWeekday = day >= 1 && day <= 5;
        const isMarketHours = totalMins >= 570 && totalMins <= 960; // 9:30-16:00
        setIsOpen(isWeekday && isMarketHours);
      }
    };
    check();
    const interval = setInterval(check, 60000);
    return () => clearInterval(interval);
  }, []);

  return { isOpen, statusData };
}
