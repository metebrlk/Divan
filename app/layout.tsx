import type { Metadata } from "next";
import "./globals.css";
import "./components.css";

export const metadata: Metadata = {
  title: "TaskFlow — Ekibinle birlikte, her işi takip et",
  description: "Şirketler, departmanlar ve küçük ekipler için modern iş takip platformu. Kanban board, proje yönetimi ve ekip işbirliği.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body>
        {children}
      </body>
    </html>
  );
}
