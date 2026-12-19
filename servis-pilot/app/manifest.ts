import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SeferPlan · Kurumsal Servis ve Vardiya Yönetimi',
    short_name: 'SeferPlan',
    description: 'Vardiya, durak, canlı servis konumu ve sefer kilometre kontrolü tek yerde.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0B1120',
    theme_color: '#0F172A',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/seferplan-icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
