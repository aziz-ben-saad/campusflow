import { Bell } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { getMyUnreadCount } from './api'

export default function NotificationBell() {
  const { data: count = 0 } = useQuery({
    queryKey: ['me', 'notifications', 'unread-count'],
    queryFn: getMyUnreadCount,
    // Poll every 60s while the page is open (cheap endpoint, just SELECT count(*) WHERE read_at IS NULL).
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    retry: false,
    // 401 in early load shouldn't blow up — silent default.
    initialData: 0,
  })

  return (
    <Link
      to="/me/notifications"
      className="relative inline-flex items-center justify-center w-9 h-9 rounded-md text-slate-600 hover:bg-slate-100"
      aria-label={count > 0 ? `${count} notification(s) non lue(s)` : 'Notifications'}
    >
      <Bell size={18} />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-semibold flex items-center justify-center">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}
