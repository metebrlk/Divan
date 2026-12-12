import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Divan — Ekip ve Proje Yönetimi',
    short_name: 'Divan',
    description: 'Ekipler için proje, görev, toplantı ve mesajlaşma uygulaması.',
    lang: 'tr',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#0f172a',
    theme_color: '#0f172a',
    categories: ['productivity', 'business'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Projeler', url: '/projects', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Mesajlar', url: '/messages', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
