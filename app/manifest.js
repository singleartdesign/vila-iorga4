export default function manifest() {
  return {
    name: 'Vila Iorga 4',
    short_name: 'Iorga 4',
    description: 'Citiri apometre, facturi și plăți pentru Vila Iorga 4',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#08080b',
    theme_color: '#08080b',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
