import NavSus from '@/lib/NavSus'

export default function DashboardLayout({ children }) {
  return (
    <>
      <NavSus />
      {children}
    </>
  )
}
