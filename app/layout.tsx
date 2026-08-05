import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import "./components.css";

export const metadata: Metadata = {
  title: "Divan — Ekibinle birlikte, her işi takip et",
  description: "Şirketler, departmanlar ve küçük ekipler için modern iş takip platformu. Kanban board, proje yönetimi ve ekip işbirliği.",
};

import ToastProvider from "./providers/ToastProvider";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        <Script
          id="theme-script"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const theme = localStorage.getItem('app_theme');
                if (theme) {
                  document.documentElement.setAttribute('data-theme', theme);
                }
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body>
        <ToastProvider>
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
