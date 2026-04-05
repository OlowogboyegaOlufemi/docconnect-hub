import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function VerificationRejected() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  const handleResubmit = async () => {
    if (!profile) return;
    await supabase.from('profiles').update({
      mdcn_number: null,
      verification_status: 'pending',
      verification_note: null,
    }).eq('id', profile.id);
    navigate('/onboarding');
  };

  return (
    <div className="mobile-container flex flex-col items-center justify-center min-h-screen px-6 py-12 text-center bg-background">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-destructive/10">
        <XCircle className="h-10 w-10 text-destructive" />
      </div>
      <h1 className="text-2xl font-bold">Verification Unsuccessful</h1>
      {profile?.verification_note && (
        <p className="mt-3 text-sm text-foreground bg-muted rounded-lg p-4 max-w-xs">{profile.verification_note}</p>
      )}
      <div className="mt-6 text-left max-w-xs">
        <p className="text-sm font-medium text-foreground mb-2">Common reasons:</p>
        <ul className="text-sm text-muted-foreground space-y-1 list-disc pl-4">
          <li>Incorrect licence number</li>
          <li>Name mismatch</li>
          <li>Licence expired</li>
        </ul>
      </div>
      <div className="mt-8 w-full max-w-xs space-y-3">
        <Button className="w-full" onClick={handleResubmit}>Re-submit with Correct Details</Button>
        <a href="mailto:support@medlinkng.com">
          <Button variant="outline" className="w-full">Contact Support</Button>
        </a>
        <Button variant="ghost" className="w-full" onClick={signOut}>Sign Out</Button>
      </div>
    </div>
  );
}
