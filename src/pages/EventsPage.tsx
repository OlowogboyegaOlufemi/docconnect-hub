import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_STALE_TIMES, QUERY_RETRY_CONFIG, EVENT_TYPES } from '@/lib/constants';
import { BottomNav } from '@/components/BottomNav';
import { SkeletonList } from '@/components/SkeletonCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, MapPin, Calendar, Users, Loader2, Wifi } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

export default function EventsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('');
  const [registeringId, setRegisteringId] = useState<string | null>(null);

  const { data: events, isLoading } = useQuery({
    queryKey: ['events', searchTerm, filterType],
    queryFn: async () => {
      let query = supabase.from('events').select('*')
        .order('start_date', { ascending: true });
      if (filterType) query = query.eq('event_type', filterType);
      if (searchTerm.trim()) {
        const term = searchTerm.trim().split(/\s+/).join(' & ');
        query = query.textSearch('fts', term);
      }
      const { data } = await query;
      return data ?? [];
    },
    staleTime: QUERY_STALE_TIMES.eventList,
    ...QUERY_RETRY_CONFIG,
  });

  const handleRegister = async (eventId: string) => {
    if (!navigator.onLine) { toast.error('Payments require an internet connection'); return; }
    setRegisteringId(eventId);
    try {
      const { data, error } = await supabase.functions.invoke('register-event', {
        body: { event_id: eventId },
      });
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }
      if (data?.authorization_url) {
        // Subscribe for payment status
        const channel = supabase.channel(`reg-${data.reference}`)
          .on('postgres_changes', {
            event: 'UPDATE', schema: 'public', table: 'registrations',
            filter: `payment_reference=eq.${data.reference}`,
          }, (payload) => {
            const status = (payload.new as any).payment_status;
            if (status === 'successful') {
              toast.success('Registration confirmed!');
              queryClient.invalidateQueries({ queryKey: ['events'] });
              supabase.removeChannel(channel);
            } else if (status === 'failed') {
              toast.error('Payment failed. File a dispute if you were charged.');
              supabase.removeChannel(channel);
            }
          })
          .subscribe();

        // Timeout after 15 min
        setTimeout(() => {
          supabase.removeChannel(channel);
        }, 15 * 60 * 1000);

        window.open(data.authorization_url, '_blank');
      } else if (data?.success) {
        toast.success('Successfully registered!');
        queryClient.invalidateQueries({ queryKey: ['events'] });
      }
    } catch (err: any) {
      if (err?.status === 429) toast.error("You've made too many requests. Please wait a few minutes.");
      else toast.error('Registration failed');
    } finally {
      setRegisteringId(null);
    }
  };

  const getSpotBadge = (event: any) => {
    if (event.status === 'cancelled') return <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">Cancelled</span>;
    if (event.spots_remaining === null) return null;
    if (event.spots_remaining === 0) return <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">Full</span>;
    if (event.spots_remaining <= 15) return <span className="text-xs bg-destructive/10 text-destructive px-2 py-0.5 rounded-full">Only {event.spots_remaining} spots left</span>;
    return null;
  };

  return (
    <div className="mobile-container bg-background pb-20">
      <div className="px-6 pt-12 pb-4">
        <h1 className="text-2xl font-bold">Events</h1>

        <div className="mt-4 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-10" placeholder="Search events…" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
        </div>

        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          <button onClick={() => setFilterType('')} className={`text-xs px-3 py-1.5 rounded-full whitespace-nowrap ${!filterType ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>All</button>
          {EVENT_TYPES.map(t => (
            <button key={t} onClick={() => setFilterType(t === filterType ? '' : t)}
              className={`text-xs px-3 py-1.5 rounded-full whitespace-nowrap ${t === filterType ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{t}</button>
          ))}
        </div>
      </div>

      <div className="px-6 space-y-3">
        {isLoading ? <SkeletonList count={5} /> : events && events.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-12">No events found</p>
        ) : events?.map((e: any) => (
          <div key={e.id} className="border border-border rounded-xl p-4 bg-card">
            <div className="flex items-start justify-between">
              <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">{e.event_type}</span>
              {getSpotBadge(e)}
            </div>
            <h3 className="font-semibold text-sm mt-2">{e.title}</h3>
            <p className="text-xs text-muted-foreground mt-1">by {e.organiser}</p>
            <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{format(new Date(e.start_date), 'MMM d, yyyy')}</span>
              {e.is_virtual ? (
                <span className="flex items-center gap-1"><Wifi className="h-3 w-3" />Virtual</span>
              ) : (
                <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{e.city || e.location}</span>
              )}
            </div>
            {e.status === 'cancelled' && e.cancellation_reason && (
              <p className="text-xs text-destructive mt-2">Reason: {e.cancellation_reason}</p>
            )}
            <div className="flex items-center justify-between mt-3">
              <span className="text-sm font-bold text-primary">{e.fee === 0 ? 'Free' : `₦${e.fee.toLocaleString()}`}</span>
              {e.status !== 'cancelled' && e.spots_remaining !== 0 && (
                <Button size="sm" onClick={() => handleRegister(e.id)} disabled={registeringId === e.id || !navigator.onLine}>
                  {registeringId === e.id ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                  Register
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      <BottomNav />
    </div>
  );
}
