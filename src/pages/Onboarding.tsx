import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { QUERY_STALE_TIMES, QUERY_RETRY_CONFIG } from '@/lib/constants';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Stethoscope, Users, BookOpen, Calendar, Loader2, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';

function WelcomeStep({ onCreateAccount, onSignIn }: { onCreateAccount: () => void; onSignIn: () => void }) {
  const { data: stats } = useQuery({
    queryKey: ['platform-stats'],
    queryFn: async () => {
      const [docs, journals, events] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('verification_status', 'verified'),
        supabase.from('journals').select('id', { count: 'exact', head: true }).eq('status', 'published'),
        supabase.from('events').select('id', { count: 'exact', head: true }).eq('status', 'published').gte('start_date', new Date().toISOString()),
      ]);
      return {
        doctors: docs.count ?? 0,
        journals: journals.count ?? 0,
        events: events.count ?? 0,
      };
    },
    staleTime: QUERY_STALE_TIMES.platformStats,
    ...QUERY_RETRY_CONFIG,
  });

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-6 py-12 text-center">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary">
        <Stethoscope className="h-10 w-10 text-primary-foreground" />
      </div>

      <h1 className="text-4xl font-bold tracking-tight text-primary">MedLink NG</h1>
      <p className="mt-2 text-lg font-medium text-accent">The operating system for Nigerian doctors</p>

      {stats && (
        <div className="mt-8 flex gap-6">
          <StatPill icon={<Users className="h-4 w-4" />} value={stats.doctors} label="Doctors" />
          <StatPill icon={<BookOpen className="h-4 w-4" />} value={stats.journals} label="Journals" />
          <StatPill icon={<Calendar className="h-4 w-4" />} value={stats.events} label="Events" />
        </div>
      )}

      <div className="mt-12 w-full space-y-3">
        <Button className="w-full" size="lg" onClick={onCreateAccount}>Create Account</Button>
        <Button className="w-full" variant="outline" size="lg" onClick={onSignIn}>Sign In</Button>
      </div>
    </div>
  );
}

function StatPill({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="flex items-center gap-1 text-primary">{icon}<span className="text-lg font-bold">{value}</span></div>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

function SignUpStep({ onBack, onSuccess }: { onBack: () => void; onSuccess: () => void }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const strength = password.length >= 12 ? 'strong' : password.length >= 8 ? 'fair' : 'weak';
  const strengthColor = strength === 'strong' ? 'bg-success' : strength === 'fair' ? 'bg-accent' : 'bg-destructive';
  const strengthWidth = strength === 'strong' ? 'w-full' : strength === 'fair' ? 'w-2/3' : 'w-1/3';

  const validate = () => {
    const e: Record<string, string> = {};
    if (!fullName.trim()) e.fullName = 'Full name is required';
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Valid email is required';
    if (password.length < 8) e.password = 'Password must be at least 8 characters';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim() }, emailRedirectTo: window.location.origin },
    });
    setLoading(false);
    if (error) {
      if (error.message.includes('already registered')) {
        setErrors({ email: 'Email already registered' });
      } else {
        toast.error(error.message);
      }
      return;
    }
    onSuccess();
  };

  const isValid = fullName.trim() && email.trim() && password.length >= 8;

  return (
    <div className="flex flex-col min-h-screen px-6 py-8">
      <button onClick={onBack} className="mb-6 text-sm text-muted-foreground">← Back</button>
      <h2 className="text-2xl font-bold text-foreground">Create your account</h2>
      <p className="mt-1 text-sm text-muted-foreground">Join Nigeria's medical community</p>

      <div className="mt-8 space-y-5">
        <div>
          <Label htmlFor="fullName">Full Name</Label>
          <Input id="fullName" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Dr. Ada Okafor" />
          {errors.fullName && <p className="mt-1 text-xs text-destructive">{errors.fullName}</p>}
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="ada@hospital.ng" />
          {errors.email && <p className="mt-1 text-xs text-destructive">{errors.email}</p>}
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input id="password" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="Min. 8 characters" />
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {password.length > 0 && (
            <div className="mt-2">
              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div className={`h-full rounded-full transition-all ${strengthColor} ${strengthWidth}`} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground capitalize">{strength}</p>
            </div>
          )}
          {errors.password && <p className="mt-1 text-xs text-destructive">{errors.password}</p>}
        </div>
      </div>

      <div className="mt-auto pt-6">
        <Button className="w-full" size="lg" onClick={handleSubmit} disabled={!isValid || loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
          Continue
        </Button>
      </div>
    </div>
  );
}

function SignInStep({ onBack }: { onBack: () => void }) {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSignIn = async () => {
    setLoading(true);
    setError('');
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (err) { setError('Invalid email or password'); return; }
    await refreshProfile();
    navigate('/home');
  };

  return (
    <div className="flex flex-col min-h-screen px-6 py-8">
      <button onClick={onBack} className="mb-6 text-sm text-muted-foreground">← Back</button>
      <h2 className="text-2xl font-bold text-foreground">Welcome back</h2>
      <p className="mt-1 text-sm text-muted-foreground">Sign in to your account</p>

      <div className="mt-8 space-y-5">
        <div>
          <Label htmlFor="signin-email">Email</Label>
          <Input id="signin-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="ada@hospital.ng" />
        </div>
        <div>
          <Label htmlFor="signin-password">Password</Label>
          <Input id="signin-password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>

      <div className="mt-auto pt-6">
        <Button className="w-full" size="lg" onClick={handleSignIn} disabled={!email || !password || loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
          Sign In
        </Button>
      </div>
    </div>
  );
}

function MdcnStep({ onContinue }: { onContinue: () => void }) {
  const { user, refreshProfile } = useAuth();
  const [mdcn, setMdcn] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const [checkTimeout, setCheckTimeout] = useState<ReturnType<typeof setTimeout> | null>(null);

  const checkDuplicate = (value: string) => {
    if (checkTimeout) clearTimeout(checkTimeout);
    if (value.length < 5) { setDuplicate(false); return; }
    const t = setTimeout(async () => {
      const { data } = await supabase.from('profiles').select('id').eq('mdcn_number', value).neq('id', user?.id ?? '');
      setDuplicate(!!(data && data.length > 0));
    }, 500);
    setCheckTimeout(t);
  };

  const handleSubmit = async () => {
    if (!user || mdcn.length < 5 || duplicate) return;
    setLoading(true);

    await supabase.from('profiles').update({ mdcn_number: mdcn.trim() }).eq('id', user.id);
    await supabase.from('verification_queue').upsert({
      doctor_id: user.id,
      mdcn_number: mdcn.trim(),
      full_name: user.user_metadata?.full_name ?? '',
    }, { onConflict: 'doctor_id' });

    setLoading(false);
    setSubmitted(true);
    await refreshProfile();
  };

  if (submitted) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen px-6 py-12 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <Calendar className="h-8 w-8 text-muted-foreground" />
        </div>
        <h2 className="text-xl font-bold">Submitted</h2>
        <p className="mt-2 text-sm text-muted-foreground">We'll notify you by email and in-app once approved — usually within 24 hours.</p>
        <p className="mt-4 text-xs text-muted-foreground">MDCN: {mdcn}</p>
        <Button className="mt-8" onClick={onContinue}>Set up profile while you wait →</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen px-6 py-8">
      <h2 className="text-2xl font-bold text-foreground">MDCN Verification</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        We manually verify every doctor's MDCN licence. This protects the integrity of our community and typically takes 1–24 hours.
      </p>

      <div className="mt-8">
        <Label htmlFor="mdcn">MDCN Licence Number</Label>
        <Input
          id="mdcn"
          value={mdcn}
          onChange={e => { setMdcn(e.target.value); checkDuplicate(e.target.value); }}
          placeholder="e.g. MDCN/R/12345"
        />
        {duplicate && (
          <p className="mt-1 text-xs text-destructive">This MDCN number is already registered to another account. Contact support if this is an error.</p>
        )}
      </div>

      <div className="mt-auto pt-6">
        <Button className="w-full" size="lg" onClick={handleSubmit} disabled={mdcn.length < 5 || duplicate || loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
          Submit for Verification
        </Button>
      </div>
    </div>
  );
}

function ProfileSetupStep() {
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();
  const [specialty, setSpecialty] = useState('');
  const [hospital, setHospital] = useState('');
  const [city, setCity] = useState('');
  const [yearsExp, setYearsExp] = useState('');
  const [loading, setLoading] = useState(false);

  const { SPECIALTIES, NIGERIAN_CITIES } = require('@/lib/constants');

  const handleSave = async () => {
    if (!user || !specialty || !hospital || !city) return;
    setLoading(true);
    await supabase.from('profiles').update({
      specialty, hospital, city,
      years_experience: yearsExp ? parseInt(yearsExp) : null,
    }).eq('id', user.id);
    await refreshProfile();
    setLoading(false);
    navigate('/verification-pending');
  };

  return (
    <div className="flex flex-col min-h-screen px-6 py-8">
      <h2 className="text-2xl font-bold text-foreground">Set up your profile</h2>
      <p className="mt-1 text-sm text-muted-foreground">Help colleagues find and connect with you</p>

      <div className="mt-8 space-y-5">
        <div>
          <Label>Specialty</Label>
          <select value={specialty} onChange={e => setSpecialty(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="">Select specialty</option>
            {SPECIALTIES.map((s: string) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <Label>Hospital / Institution</Label>
          <Input value={hospital} onChange={e => setHospital(e.target.value)} placeholder="Lagos University Teaching Hospital" />
        </div>
        <div>
          <Label>City</Label>
          <select value={city} onChange={e => setCity(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="">Select city</option>
            {NIGERIAN_CITIES.map((c: string) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <Label>Years of Experience (optional)</Label>
          <Input type="number" value={yearsExp} onChange={e => setYearsExp(e.target.value)} placeholder="5" min="0" max="60" />
        </div>
      </div>

      <div className="mt-auto pt-6">
        <Button className="w-full" size="lg" onClick={handleSave} disabled={!specialty || !hospital || !city || loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
          Save & Continue
        </Button>
      </div>
    </div>
  );
}

export default function Onboarding() {
  const [step, setStep] = useState<'welcome' | 'signup' | 'signin' | 'mdcn' | 'profile'>('welcome');

  return (
    <div className="mobile-container bg-background">
      {step === 'welcome' && <WelcomeStep onCreateAccount={() => setStep('signup')} onSignIn={() => setStep('signin')} />}
      {step === 'signup' && <SignUpStep onBack={() => setStep('welcome')} onSuccess={() => setStep('mdcn')} />}
      {step === 'signin' && <SignInStep onBack={() => setStep('welcome')} />}
      {step === 'mdcn' && <MdcnStep onContinue={() => setStep('profile')} />}
      {step === 'profile' && <ProfileSetupStep />}
    </div>
  );
}
