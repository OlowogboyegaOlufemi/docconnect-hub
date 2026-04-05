import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Clock, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function VerificationPending() {
  const { user, profile, signOut, refreshProfile } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('verification-status')
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'profiles',
        filter: `id=eq.${user.id}`,
      }, (payload) => {
        const newStatus = (payload.new as any).verification_status;
        if (newStatus === 'verified') {
          toast.success('Your licence has been verified! Welcome to MedLink NG.');
          setTimeout(() => navigate('/home'), 2000);
        } else if (newStatus === 'rejected') {
          navigate('/verification-rejected');
        }
        refreshProfile();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  return (
    <div className="mobile-container flex flex-col items-center justify-center min-h-screen px-6 py-12 text-center bg-background">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-muted">
        <Clock className="h-10 w-10 text-muted-foreground" />
      </div>
      <h1 className="text-2xl font-bold">Verification in Progress</h1>
      <p className="mt-3 text-sm text-muted-foreground max-w-xs">
        Our team is reviewing your MDCN licence. You'll be notified by email and in-app notification the moment it's approved.
      </p>
      {profile?.mdcn_number && (
        <p className="mt-4 text-xs text-muted-foreground">MDCN: {profile.mdcn_number}</p>
      )}
      <p className="mt-1 text-xs text-muted-foreground">
        Submitted: {profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : '—'}
      </p>
      <div className="mt-8 flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" />
        Listening for updates…
      </div>
      <Button variant="outline" className="mt-8" onClick={signOut}>Sign Out</Button>
    </div>
  );
}
