import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import Script from 'next/script';
import ToastProvider from './providers/ToastProvider';
import ServiceWorker from './providers/ServiceWorker';
import './globals.css';
import './components.css';

const inter = Inter({ subsets: ['latin', 'latin-ext'], variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Divan', template: '%s · Divan' },
  description: 'Ekipler için proje, görev, toplantı ve mesajlaşma uygulaması. Kanban panosu, rol tabanlı yetkiler ve yapay zekâ destekli proje raporları.',
  applicationName: 'Divan',
  appleWebApp: { capable: true, title: 'Divan', statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#0f172a',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr" className={inter.variable} suppressHydrationWarning>
      <head>
        <Script id="theme-script" strategy="beforeInteractive">
          {`try{var t=localStorage.getItem('app_theme');if(t)document.documentElement.setAttribute('data-theme',t);var f=localStorage.getItem('app_fontsize');if(f)document.documentElement.style.fontSize=f;}catch(e){}`}
        </Script>
      </head>
      <body>
        <ToastProvider>{children}</ToastProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
