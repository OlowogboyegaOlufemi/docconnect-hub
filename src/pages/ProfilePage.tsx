import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { BottomNav } from '@/components/BottomNav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { SPECIALTIES, NIGERIAN_CITIES } from '@/lib/constants';
import { LogOut, Edit2, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export default function ProfilePage() {
  const { profile, signOut, refreshProfile } = useAuth();
  const queryClient = useQueryClient();
  const [showEdit, setShowEdit] = useState(false);

  if (!profile) return null;

  const initials = profile.full_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  const handleToggle = async (key: string, value: boolean) => {
    const updated = { ...profile.notification_preferences, [key]: value };
    await supabase.from('profiles').update({ notification_preferences: updated }).eq('id', profile.id);
    await refreshProfile();
  };

  return (
    <div className="mobile-container bg-background pb-20">
      <div className="px-6 pt-12 pb-6">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground text-xl font-bold">
            {initials}
          </div>
          <div className="flex-1">
            <h1 className="text-xl font-bold">{profile.full_name}</h1>
            <p className="text-sm text-muted-foreground">{profile.email}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{profile.specialty ?? 'No specialty'} · {profile.hospital ?? 'No hospital'}</p>
          </div>
        </div>

        <Button variant="outline" className="w-full mt-4" onClick={() => setShowEdit(true)}>
          <Edit2 className="h-4 w-4 mr-2" /> Edit Profile
        </Button>
      </div>

      <div className="px-6 space-y-4">
        <div className="border border-border rounded-xl p-4 bg-card space-y-3">
          <h3 className="font-semibold text-sm">Details</h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><p className="text-xs text-muted-foreground">MDCN</p><p>{profile.mdcn_number || '—'}</p></div>
            <div><p className="text-xs text-muted-foreground">City</p><p>{profile.city || '—'}</p></div>
            <div><p className="text-xs text-muted-foreground">Experience</p><p>{profile.years_experience ? `${profile.years_experience} years` : '—'}</p></div>
            <div><p className="text-xs text-muted-foreground">Status</p><p className="capitalize">{profile.verification_status}</p></div>
          </div>
        </div>

        <div className="border border-border rounded-xl p-4 bg-card space-y-4">
          <h3 className="font-semibold text-sm">Notification Preferences</h3>
          {[
            { key: 'journal_specialty', label: 'New journals in my specialty' },
            { key: 'events_city', label: 'Events in my city' },
            { key: 'payments', label: 'Payment updates' },
            { key: 'announcements', label: 'Platform announcements' },
          ].map(({ key, label }) => (
            <div key={key} className="flex items-center justify-between">
              <span className="text-sm">{label}</span>
              <Switch
                checked={profile.notification_preferences?.[key] ?? true}
                onCheckedChange={(v) => handleToggle(key, v)}
              />
            </div>
          ))}
        </div>

        <Button variant="outline" className="w-full text-destructive border-destructive/30" onClick={signOut}>
          <LogOut className="h-4 w-4 mr-2" /> Sign Out
        </Button>
      </div>

      {showEdit && <EditProfileSheet onClose={() => setShowEdit(false)} />}
      <BottomNav />
    </div>
  );
}

function EditProfileSheet({ onClose }: { onClose: () => void }) {
  const { profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [specialty, setSpecialty] = useState(profile?.specialty ?? '');
  const [hospital, setHospital] = useState(profile?.hospital ?? '');
  const [city, setCity] = useState(profile?.city ?? '');
  const [yearsExp, setYearsExp] = useState(profile?.years_experience?.toString() ?? '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    await supabase.from('profiles').update({
      full_name: fullName.trim(),
      specialty, hospital, city,
      years_experience: yearsExp ? parseInt(yearsExp) : null,
    }).eq('id', profile.id);
    await refreshProfile();
    setSaving(false);
    toast.success('Profile updated');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-foreground/40" onClick={onClose} />
      <div className="relative w-full max-w-[430px] max-h-[85vh] bg-card rounded-t-2xl overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg">Edit Profile</h3>
          <button onClick={onClose}><X className="h-5 w-5 text-muted-foreground" /></button>
        </div>
        <div className="space-y-4">
          <div><Label>Full Name</Label><Input value={fullName} onChange={e => setFullName(e.target.value)} /></div>
          <div>
            <Label>Specialty</Label>
            <select value={specialty} onChange={e => setSpecialty(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
              <option value="">Select</option>
              {SPECIALTIES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div><Label>Hospital</Label><Input value={hospital} onChange={e => setHospital(e.target.value)} /></div>
          <div>
            <Label>City</Label>
            <select value={city} onChange={e => setCity(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
              <option value="">Select</option>
              {NIGERIAN_CITIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div><Label>Years of Experience</Label><Input type="number" value={yearsExp} onChange={e => setYearsExp(e.target.value)} min="0" max="60" /></div>
          <Button className="w-full" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Save Changes
          </Button>
        </div>
      </div>
    </div>
  );
}
