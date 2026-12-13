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
    background_color: '#f3f2ee',
    theme_color: '#1c3a8a',
    categories: ['productivity', 'business'],
    icons: [
      { src: '/icons/divan-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/divan-256.png', sizes: '256x256', type: 'image/png', purpose: 'any' },
      { src: '/icons/divan-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Projeler', url: '/projects', icons: [{ src: '/icons/divan-192.png', sizes: '192x192' }] },
      { name: 'Mesajlar', url: '/messages', icons: [{ src: '/icons/divan-192.png', sizes: '192x192' }] },
    ],
  };
}
