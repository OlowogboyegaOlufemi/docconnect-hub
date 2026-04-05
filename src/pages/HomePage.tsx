import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { QUERY_STALE_TIMES, QUERY_RETRY_CONFIG } from '@/lib/constants';
import { BottomNav } from '@/components/BottomNav';
import { SkeletonList } from '@/components/SkeletonCard';
import { Bell, Search, BookOpen, Calendar, ArrowRight } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NotificationsPanel } from '@/components/NotificationsPanel';

export default function HomePage() {
  const { profile, user } = useAuth();
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);

  const firstName = profile?.full_name?.split(' ')[0] ?? 'Doctor';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  // Unread count
  useEffect(() => {
    if (!user) return;
    supabase.rpc('get_unread_count', { p_doctor_id: user.id }).then(({ data }) => setUnreadCount(data ?? 0));

    const channel = supabase.channel('notif-count')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `doctor_id=eq.${user.id}` },
        () => setUnreadCount(c => c + 1))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user]);

  // Featured event
  const { data: featuredEvent } = useQuery({
    queryKey: ['featured-event'],
    queryFn: async () => {
      const { data } = await supabase.from('events').select('*')
        .eq('status', 'published').gte('start_date', new Date().toISOString())
        .order('start_date').limit(1).single();
      return data;
    },
    staleTime: QUERY_STALE_TIMES.homeFeaturedEvent,
    ...QUERY_RETRY_CONFIG,
  });

  // Latest journals
  const { data: journals, isLoading: journalsLoading } = useQuery({
    queryKey: ['home-journals'],
    queryFn: async () => {
      const { data } = await supabase.from('journals').select('*, profiles!journals_author_id_fkey(full_name)')
        .eq('status', 'published').order('created_at', { ascending: false }).limit(3);
      return data ?? [];
    },
    staleTime: QUERY_STALE_TIMES.homeJournals,
    ...QUERY_RETRY_CONFIG,
  });

  // Nearby events
  const { data: nearbyEvents, isLoading: eventsLoading } = useQuery({
    queryKey: ['home-events', profile?.city],
    queryFn: async () => {
      let query = supabase.from('events').select('*')
        .eq('status', 'published').gte('start_date', new Date().toISOString())
        .order('start_date').limit(3);
      if (profile?.city) query = query.eq('city', profile.city);
      const { data } = await query;
      return data ?? [];
    },
    staleTime: QUERY_STALE_TIMES.homeNearbyEvents,
    ...QUERY_RETRY_CONFIG,
    enabled: !!profile,
  });

  // Search
  const { data: searchResults } = useQuery({
    queryKey: ['search', searchTerm],
    queryFn: async () => {
      if (!searchTerm.trim()) return null;
      const term = searchTerm.trim().split(/\s+/).join(' & ');
      const [j, e] = await Promise.all([
        supabase.from('journals').select('id, title, specialty').textSearch('fts', term).limit(3),
        supabase.from('events').select('id, title, city').textSearch('fts', term).limit(3),
      ]);
      return { journals: j.data ?? [], events: e.data ?? [] };
    },
    enabled: searchTerm.trim().length > 2,
    staleTime: 0,
  });

  const initials = profile?.full_name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() ?? 'DR';

  return (
    <div className="mobile-container bg-background pb-20">
      {/* Header */}
      <div className="bg-gradient-to-br from-primary to-secondary px-6 pt-12 pb-8 rounded-b-3xl">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-primary-foreground/70 text-sm">{greeting},</p>
            <h1 className="text-xl font-bold text-primary-foreground">Dr. {firstName}</h1>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setShowNotifications(true)} className="relative">
              <Bell className="h-6 w-6 text-primary-foreground" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-accent-foreground text-sm font-bold">
              {initials}
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="mt-5 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-10 bg-card border-0"
            placeholder="Search journals & events…"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
          {searchResults && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-card border rounded-lg shadow-lg z-10 p-3 max-h-64 overflow-y-auto">
              {searchResults.journals.length > 0 && (
                <div className="mb-3">
                  <p className="text-xs font-semibold text-muted-foreground mb-1">Journals</p>
                  {searchResults.journals.map(j => (
                    <button key={j.id} onClick={() => navigate('/journals')} className="block w-full text-left text-sm py-1.5 hover:text-primary">{j.title}</button>
                  ))}
                </div>
              )}
              {searchResults.events.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">Events</p>
                  {searchResults.events.map(e => (
                    <button key={e.id} onClick={() => navigate('/events')} className="block w-full text-left text-sm py-1.5 hover:text-primary">{e.title}</button>
                  ))}
                </div>
              )}
              {searchResults.journals.length === 0 && searchResults.events.length === 0 && (
                <p className="text-sm text-muted-foreground">No results for '{searchTerm}'</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Stats pills */}
      <div className="flex gap-2 px-6 mt-4">
        {profile?.specialty && <span className="text-xs bg-primary/10 text-primary px-3 py-1.5 rounded-full font-medium">{profile.specialty}</span>}
        {profile?.city && <span className="text-xs bg-accent/10 text-accent px-3 py-1.5 rounded-full font-medium">{profile.city}</span>}
      </div>

      {/* Featured Event */}
      {featuredEvent && (
        <div className="mx-6 mt-6 bg-gradient-to-br from-primary to-secondary rounded-2xl p-5 text-primary-foreground">
          <p className="text-xs font-medium opacity-70">Featured Event</p>
          <h3 className="text-lg font-bold mt-1">{featuredEvent.title}</h3>
          <p className="text-sm opacity-80 mt-1">{new Date(featuredEvent.start_date).toLocaleDateString('en-NG', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
          <Button size="sm" className="mt-3 bg-accent text-accent-foreground hover:bg-accent/90" onClick={() => navigate('/events')}>
            Register Now <ArrowRight className="h-3 w-3 ml-1" />
          </Button>
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-3 px-6 mt-6">
        {[
          { icon: BookOpen, label: 'Browse Journals', path: '/journals' },
          { icon: Calendar, label: 'Find Events', path: '/events' },
        ].map(({ icon: Icon, label, path }) => (
          <button key={path} onClick={() => navigate(path)} className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-4 hover:bg-muted transition-colors">
            <Icon className="h-6 w-6 text-primary" />
            <span className="text-sm font-medium">{label}</span>
          </button>
        ))}
      </div>

      {/* Latest Journals */}
      <div className="px-6 mt-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold">Latest Journals</h2>
          <button onClick={() => navigate('/journals')} className="text-sm text-primary font-medium">See all</button>
        </div>
        {journalsLoading ? <SkeletonList count={3} /> : journals && journals.length > 0 ? (
          <div className="space-y-3">
            {journals.map((j: any) => (
              <div key={j.id} className="border border-border rounded-xl p-4 bg-card" onClick={() => navigate('/journals')}>
                <h4 className="font-semibold text-sm line-clamp-2">{j.title}</h4>
                <p className="text-xs text-muted-foreground mt-1">{j.profiles?.full_name} · {j.specialty}</p>
                <p className="text-xs text-muted-foreground mt-1">{j.read_count} reads</p>
              </div>
            ))}
          </div>
        ) : <p className="text-sm text-muted-foreground">No journals yet</p>}
      </div>

      {/* Nearby Events */}
      <div className="px-6 mt-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold">Events {profile?.city ? `in ${profile.city}` : 'Near You'}</h2>
          <button onClick={() => navigate('/events')} className="text-sm text-primary font-medium">See all</button>
        </div>
        {eventsLoading ? <SkeletonList count={3} /> : nearbyEvents && nearbyEvents.length > 0 ? (
          <div className="flex gap-3 overflow-x-auto pb-2 -mx-6 px-6">
            {nearbyEvents.map((e: any) => (
              <div key={e.id} className="border border-border rounded-xl p-4 bg-card min-w-[220px] flex-shrink-0">
                <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">{e.event_type}</span>
                <h4 className="font-semibold text-sm mt-2 line-clamp-2">{e.title}</h4>
                <p className="text-xs text-muted-foreground mt-1">{new Date(e.start_date).toLocaleDateString('en-NG', { month: 'short', day: 'numeric' })}</p>
                <p className="text-xs font-medium text-primary mt-1">{e.fee === 0 ? 'Free' : `₦${e.fee.toLocaleString()}`}</p>
              </div>
            ))}
          </div>
        ) : <p className="text-sm text-muted-foreground">No upcoming events</p>}
      </div>

      <BottomNav />
      {showNotifications && <NotificationsPanel onClose={() => setShowNotifications(false)} />}
    </div>
  );
}
