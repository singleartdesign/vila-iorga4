import '@fontsource-variable/inter/index.css'
import './globals.css'
import FundalApa from './FundalApa'

export const metadata = {
  title: 'Vila Iorga 4',
  description: 'Administrare consum apa',
  appleWebApp: { capable: true, title: 'Iorga 4', statusBarStyle: 'black-translucent' },
}

export const viewport = { themeColor: '#1a100a', colorScheme: 'dark' }

export default function RootLayout({ children }) {
  return (
    <html lang="ro">
      <body><FundalApa />{children}</body>
    </html>
  )
}
