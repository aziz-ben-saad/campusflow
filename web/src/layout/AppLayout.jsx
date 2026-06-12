import { useState } from 'react'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import ChatWidget from '../features/chat/ChatWidget'

export default function AppLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="min-h-screen flex bg-mesh text-slate-900 font-sans">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto">
          <div className="animate-fade-in-up">{children}</div>
        </main>
      </div>
      <ChatWidget />
    </div>
  )
}
