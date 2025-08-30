
'use client';

import { useState, useEffect } from 'react';

export function Clock() {
  const [time, setTime] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      const gmtTime = new Date().toLocaleTimeString('fr-FR', {
        timeZone: 'Europe/Paris',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setTime(gmtTime);
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  return <span>{time}</span>;
}
