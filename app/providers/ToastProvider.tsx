'use client';

import { Toaster, toast } from 'react-hot-toast';
import { useEffect } from 'react';

export default function ToastProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const originalAlert = window.alert;
    
    // Override default alert behavior to use beautiful toasts instead of browser popups
    window.alert = (message?: any) => {
      const msg = String(message);
      
      // Basic heuristics to determine toast type based on text content
      const lowerMsg = msg.toLowerCase();
      if (
        lowerMsg.includes('hata') || 
        lowerMsg.includes('başarısız') || 
        lowerMsg.includes('bulunamadı') || 
        lowerMsg.includes('eksik') || 
        lowerMsg.includes('silinemedi') || 
        lowerMsg.includes('güncellenemedi') || 
        lowerMsg.includes('oluşturulamadı')
      ) {
        toast.error(msg, {
          style: {
            background: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-color)',
            fontSize: '14px'
          },
          iconTheme: {
            primary: '#ef4444',
            secondary: 'var(--bg-secondary)',
          },
        });
      } else {
        toast.success(msg, {
          style: {
            background: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-color)',
            fontSize: '14px'
          },
          iconTheme: {
            primary: '#10b981',
            secondary: 'var(--bg-secondary)',
          },
        });
      }
    };
    
    return () => {
      window.alert = originalAlert;
    };
  }, []);

  return (
    <>
      <Toaster position="bottom-right" />
      {children}
    </>
  );
}
