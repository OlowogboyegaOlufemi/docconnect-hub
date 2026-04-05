import { useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X, Bell as BellIcon, BookOpen, Calendar, CreditCard, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

const typeIcons: Record<string, typeof BellIcon> = {
  journal: BookOpen,
  event: Calendar,
  payment: CreditCard,
  system: Settings,
};
const typeColors: Record<string, string> = {
  journal: 'text-primary',
  event: 'text-accent',
  payment: 'text-success',
  system: 'text-info',
};

export function NotificationsPanel({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: notifications } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data } = await supabase.from('notifications').select('*')
        .eq('doctor_id', user!.id).order('created_at', { ascending: false }).limit(50);
      return data ?? [];
    },
    enabled: !!user,
  });

  const markAllRead = async () => {
    if (!user) return;
    await supabase.rpc('mark_all_notifications_read', { p_doctor_id: user.id });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    toast.success('All notifications marked as read');
  };

  const handleTap = async (notif: any) => {
    if (!notif.is_read) {
      await supabase.from('notifications').update({ is_read: true }).eq('id', notif.id);
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    }
    if (notif.action_url) navigate(notif.action_url);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-foreground/40" onClick={onClose} />
      <div className="relative w-full max-w-[430px] max-h-[70vh] bg-card rounded-t-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="font-bold text-lg">Notifications</h3>
          <div className="flex items-center gap-3">
            <button onClick={markAllRead} className="text-xs text-primary font-medium">Mark all read</button>
            <button onClick={onClose}><X className="h-5 w-5 text-muted-foreground" /></button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {notifications && notifications.length > 0 ? notifications.map((n: any) => {
            const Icon = typeIcons[n.type] ?? BellIcon;
            return (
              <button key={n.id} onClick={() => handleTap(n)} className="flex gap-3 w-full text-left p-3 rounded-lg hover:bg-muted transition-colors">
                <Icon className={`h-5 w-5 mt-0.5 flex-shrink-0 ${typeColors[n.type] ?? 'text-foreground'}`} />
                <div className="flex-1 min-w-0">
                  <p className={`text-sm ${!n.is_read ? 'font-semibold' : ''}`}>{n.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.body}</p>
                  <p className="text-xs text-muted-foreground mt-1">{formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}</p>
                </div>
                {!n.is_read && <div className="h-2 w-2 rounded-full bg-primary mt-2 flex-shrink-0" />}
              </button>
            );
          }) : (
            <p className="text-center text-sm text-muted-foreground py-8">No notifications yet</p>
          )}
        </div>
      </div>
    </div>
  );
}
