import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Table, TableHeader, TableBody, TableRow, TableHead, TableCell,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { QUERY_STALE_TIMES, QUERY_RETRY_CONFIG } from '@/lib/constants';
import { format, formatDistanceToNow } from 'date-fns';
import { Loader2, ShieldCheck, LogOut, Users, BookOpen, Calendar, AlertCircle, FileText, Activity } from 'lucide-react';

const ngn = (n: number) => `₦${(n || 0).toLocaleString()}`;

export default function AdminPanel() {
  const { profile, signOut } = useAuth();
  const [tab, setTab] = useState('verifications');

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary">
              <ShieldCheck className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-foreground">MedLink NG Admin</h1>
              <p className="text-xs text-muted-foreground">Signed in as {profile?.full_name}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={signOut}>
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-6">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid w-full grid-cols-2 md:grid-cols-6">
            <TabsTrigger value="verifications"><Users className="mr-1 h-4 w-4" />Verifications</TabsTrigger>
            <TabsTrigger value="stats"><Activity className="mr-1 h-4 w-4" />Stats</TabsTrigger>
            <TabsTrigger value="events"><Calendar className="mr-1 h-4 w-4" />Events</TabsTrigger>
            <TabsTrigger value="journals"><BookOpen className="mr-1 h-4 w-4" />Journals</TabsTrigger>
            <TabsTrigger value="disputes"><AlertCircle className="mr-1 h-4 w-4" />Disputes</TabsTrigger>
            <TabsTrigger value="audit"><FileText className="mr-1 h-4 w-4" />Audit Log</TabsTrigger>
          </TabsList>

          <TabsContent value="verifications" className="mt-6"><VerificationsSection /></TabsContent>
          <TabsContent value="stats" className="mt-6"><StatsSection /></TabsContent>
          <TabsContent value="events" className="mt-6"><EventsSection /></TabsContent>
          <TabsContent value="journals" className="mt-6"><JournalsSection /></TabsContent>
          <TabsContent value="disputes" className="mt-6"><DisputesSection /></TabsContent>
          <TabsContent value="audit" className="mt-6"><AuditSection /></TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

/* ---------------- Verifications ---------------- */
function VerificationsSection() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();
  const [rejecting, setRejecting] = useState<{ id: string; doctor_id: string; name: string } | null>(null);
  const [note, setNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-verifications'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('verification_queue')
        .select('*')
        .eq('status', 'pending')
        .order('submitted_at', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    ...QUERY_RETRY_CONFIG,
  });

  const approve = async (row: any) => {
    setBusyId(row.id);
    try {
      const { error: pErr } = await supabase
        .from('profiles')
        .update({ verification_status: 'verified', verification_note: null })
        .eq('id', row.doctor_id);
      if (pErr) throw pErr;

      const { error: qErr } = await supabase
        .from('verification_queue')
        .update({ status: 'approved', reviewed_at: new Date().toISOString(), reviewed_by: user?.id })
        .eq('id', row.id);
      if (qErr) throw qErr;

      await supabase.from('audit_log').insert({
        actor_id: user?.id,
        action: 'VERIFY_DOCTOR',
        target_table: 'profiles',
        target_id: row.doctor_id,
        metadata: { mdcn_number: row.mdcn_number },
      });

      toast({ title: 'Doctor verified', description: row.full_name });
      qc.invalidateQueries({ queryKey: ['admin-verifications'] });
      qc.invalidateQueries({ queryKey: ['admin-stats'] });
      qc.invalidateQueries({ queryKey: ['admin-audit'] });
    } catch (e: any) {
      toast({ title: 'Failed to approve', description: e.message, variant: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  const submitReject = async () => {
    if (!rejecting) return;
    if (note.trim().length < 20) {
      toast({ title: 'Note too short', description: 'Please provide at least 20 characters.', variant: 'destructive' });
      return;
    }
    setBusyId(rejecting.id);
    try {
      const { error: pErr } = await supabase
        .from('profiles')
        .update({ verification_status: 'rejected', verification_note: note })
        .eq('id', rejecting.doctor_id);
      if (pErr) throw pErr;

      const { error: qErr } = await supabase
        .from('verification_queue')
        .update({ status: 'rejected', reviewed_at: new Date().toISOString(), reviewed_by: user?.id, note })
        .eq('id', rejecting.id);
      if (qErr) throw qErr;

      await supabase.from('audit_log').insert({
        actor_id: user?.id,
        action: 'REJECT_DOCTOR',
        target_table: 'profiles',
        target_id: rejecting.doctor_id,
        metadata: { reason: note },
      });

      toast({ title: 'Doctor rejected', description: rejecting.name });
      setRejecting(null);
      setNote('');
      qc.invalidateQueries({ queryKey: ['admin-verifications'] });
      qc.invalidateQueries({ queryKey: ['admin-audit'] });
    } catch (e: any) {
      toast({ title: 'Failed to reject', description: e.message, variant: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  if (isLoading) return <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />;

  return (
    <Card className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-2xl font-semibold">Verification Queue</h2>
        <Badge variant="secondary">{data?.length || 0} pending</Badge>
      </div>
      {!data?.length ? (
        <p className="py-12 text-center text-muted-foreground">Queue is clear</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>MDCN Number</TableHead>
              <TableHead>Hospital</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((row: any) => (
              <TableRow key={row.id}>
                <TableCell className="font-medium">{row.full_name}</TableCell>
                <TableCell className="font-mono text-sm">{row.mdcn_number}</TableCell>
                <TableCell>{row.hospital || '—'}</TableCell>
                <TableCell>{row.city || '—'}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {formatDistanceToNow(new Date(row.submitted_at), { addSuffix: true })}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button size="sm" onClick={() => approve(row)} disabled={busyId === row.id}>
                      {busyId === row.id ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Approve'}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setRejecting({ id: row.id, doctor_id: row.doctor_id, name: row.full_name })}
                    >
                      Reject
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={!!rejecting} onOpenChange={(o) => !o && (setRejecting(null), setNote(''))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject {rejecting?.name}</DialogTitle>
            <DialogDescription>Provide a clear reason (minimum 20 characters). The doctor will see this note.</DialogDescription>
          </DialogHeader>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. The submitted MDCN number does not match our records. Please re-check and re-submit."
            rows={4}
          />
          <p className="text-xs text-muted-foreground">{note.length} / 20 minimum</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRejecting(null); setNote(''); }}>Cancel</Button>
            <Button variant="destructive" onClick={submitReject} disabled={busyId === rejecting?.id}>
              {busyId === rejecting?.id ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Reject Doctor'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/* ---------------- Stats ---------------- */
function StatsSection() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => {
      const [doctors, journals, events, txns, pending, disputes] = await Promise.all([
        supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('verification_status', 'verified'),
        supabase.from('journals').select('*', { count: 'exact', head: true }).eq('status', 'published'),
        supabase.from('events').select('*', { count: 'exact', head: true }).eq('status', 'published').gt('start_date', new Date().toISOString()),
        supabase.from('transactions').select('amount').eq('status', 'successful'),
        supabase.from('verification_queue').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('payment_disputes').select('*', { count: 'exact', head: true }).eq('status', 'open'),
      ]);
      const totalRevenue = (txns.data || []).reduce((sum: number, t: any) => sum + (t.amount || 0), 0);
      return {
        doctors: doctors.count || 0,
        journals: journals.count || 0,
        events: events.count || 0,
        revenue: totalRevenue,
        pending: pending.count || 0,
        disputes: disputes.count || 0,
      };
    },
    staleTime: QUERY_STALE_TIMES.platformStats,
    ...QUERY_RETRY_CONFIG,
  });

  if (isLoading) return <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />;

  const stats = [
    { label: 'Verified Doctors', value: data?.doctors, icon: Users, color: 'text-primary' },
    { label: 'Published Journals', value: data?.journals, icon: BookOpen, color: 'text-secondary' },
    { label: 'Upcoming Events', value: data?.events, icon: Calendar, color: 'text-accent' },
    { label: 'Total Revenue', value: ngn(data?.revenue || 0), icon: Activity, color: 'text-primary' },
    { label: 'Pending Verifications', value: data?.pending, icon: ShieldCheck, color: 'text-accent' },
    { label: 'Open Disputes', value: data?.disputes, icon: AlertCircle, color: 'text-destructive' },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {stats.map((s) => (
        <Card key={s.label} className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">{s.label}</p>
              <p className="mt-2 font-display text-3xl font-bold text-foreground">{s.value}</p>
            </div>
            <s.icon className={`h-8 w-8 ${s.color}`} />
          </div>
        </Card>
      ))}
    </div>
  );
}

/* ---------------- Events ---------------- */
function EventsSection() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();
  const [cancelling, setCancelling] = useState<any>(null);
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-events'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .order('start_date', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    ...QUERY_RETRY_CONFIG,
  });

  const submitCancel = async () => {
    if (!cancelling) return;
    if (reason.trim().length < 20) {
      toast({ title: 'Reason too short', description: 'Min 20 characters.', variant: 'destructive' });
      return;
    }
    if (!confirmed) {
      toast({ title: 'Please confirm', description: 'Acknowledge the refund initiation.', variant: 'destructive' });
      return;
    }
    setBusy(true);
    try {
      // Best-effort: try edge function first, fall back to direct update + audit log
      const { error: fnErr } = await supabase.functions.invoke('cancel-event', {
        body: { event_id: cancelling.id, cancellation_reason: reason },
      });

      if (fnErr) {
        // Fallback path (no refunds processed without edge function / Paystack)
        const { error } = await supabase
          .from('events')
          .update({ status: 'cancelled', cancellation_reason: reason })
          .eq('id', cancelling.id);
        if (error) throw error;
        await supabase.from('audit_log').insert({
          actor_id: user?.id,
          action: 'CANCEL_EVENT',
          target_table: 'events',
          target_id: cancelling.id,
          metadata: { reason, refunds_initiated: 0, note: 'edge_function_unavailable' },
        });
        toast({
          title: 'Event cancelled',
          description: 'Refunds require the cancel-event edge function. Please deploy it to process refunds automatically.',
        });
      } else {
        toast({ title: 'Event cancelled', description: 'Refunds initiated for paid registrations.' });
      }

      setCancelling(null);
      setReason('');
      setConfirmed(false);
      qc.invalidateQueries({ queryKey: ['admin-events'] });
      qc.invalidateQueries({ queryKey: ['admin-audit'] });
    } catch (e: any) {
      toast({ title: 'Failed to cancel', description: e.message, variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) return <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />;

  const statusBadge = (s: string) => {
    if (s === 'published') return <Badge>Published</Badge>;
    if (s === 'cancelled') return <Badge variant="destructive">Cancelled</Badge>;
    return <Badge variant="secondary">{s}</Badge>;
  };

  return (
    <Card className="p-6">
      <h2 className="mb-4 font-display text-2xl font-semibold">Manage Events</h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>City</TableHead>
            <TableHead>Start</TableHead>
            <TableHead>Spots</TableHead>
            <TableHead>Fee</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data?.map((e: any) => (
            <TableRow key={e.id}>
              <TableCell className="max-w-xs truncate font-medium">{e.title}</TableCell>
              <TableCell>{e.event_type}</TableCell>
              <TableCell>{e.is_virtual ? 'Virtual' : e.city || '—'}</TableCell>
              <TableCell className="text-sm">{format(new Date(e.start_date), 'PP')}</TableCell>
              <TableCell>{e.spots_remaining ?? '—'}/{e.total_spots ?? '—'}</TableCell>
              <TableCell>{e.fee ? ngn(e.fee) : 'Free'}</TableCell>
              <TableCell>{statusBadge(e.status)}</TableCell>
              <TableCell className="text-right">
                {e.status !== 'cancelled' && (
                  <Button size="sm" variant="destructive" onClick={() => setCancelling(e)}>
                    Cancel
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Dialog open={!!cancelling} onOpenChange={(o) => !o && (setCancelling(null), setReason(''), setConfirmed(false))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel "{cancelling?.title}"</DialogTitle>
            <DialogDescription>
              This is permanent. All paid registrations will be refunded.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Cancellation reason (min 20 chars)</Label>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className="mt-1" />
              <p className="mt-1 text-xs text-muted-foreground">{reason.length} / 20</p>
            </div>
            <div className="flex items-start gap-2">
              <Checkbox id="confirm-cancel" checked={confirmed} onCheckedChange={(c) => setConfirmed(c === true)} />
              <Label htmlFor="confirm-cancel" className="text-sm leading-snug">
                I understand this will initiate refunds for all registered doctors.
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCancelling(null); setReason(''); setConfirmed(false); }}>
              Back
            </Button>
            <Button variant="destructive" onClick={submitCancel} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Cancel Event & Initiate Refunds'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/* ---------------- Journals ---------------- */
function JournalsSection() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();
  const [removing, setRemoving] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-journals'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('journals')
        .select('*, profiles:author_id(full_name)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    ...QUERY_RETRY_CONFIG,
  });

  const submitRemove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      const { error } = await supabase
        .from('journals')
        .update({ status: 'removed' })
        .eq('id', removing.id);
      if (error) throw error;

      await supabase.from('audit_log').insert({
        actor_id: user?.id,
        action: 'REMOVE_JOURNAL',
        target_table: 'journals',
        target_id: removing.id,
        metadata: { title: removing.title },
      });

      toast({ title: 'Journal removed' });
      setRemoving(null);
      qc.invalidateQueries({ queryKey: ['admin-journals'] });
      qc.invalidateQueries({ queryKey: ['admin-audit'] });
    } catch (e: any) {
      toast({ title: 'Failed to remove', description: e.message, variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) return <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />;

  return (
    <Card className="p-6">
      <h2 className="mb-4 font-display text-2xl font-semibold">Manage Journals</h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>Author</TableHead>
            <TableHead>Specialty</TableHead>
            <TableHead>Reads</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data?.map((j: any) => (
            <TableRow key={j.id}>
              <TableCell className="max-w-md truncate font-medium">{j.title}</TableCell>
              <TableCell>{j.profiles?.full_name || '—'}</TableCell>
              <TableCell>{j.specialty}</TableCell>
              <TableCell>{j.read_count}</TableCell>
              <TableCell>
                {j.status === 'removed' ? (
                  <Badge variant="destructive">Removed</Badge>
                ) : (
                  <Badge>{j.status}</Badge>
                )}
              </TableCell>
              <TableCell className="text-right">
                {j.status !== 'removed' && (
                  <Button size="sm" variant="destructive" onClick={() => setRemoving(j)}>
                    Remove
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Dialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove journal?</DialogTitle>
            <DialogDescription>
              "{removing?.title}" will be hidden from doctors. This action is logged.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoving(null)}>Cancel</Button>
            <Button variant="destructive" onClick={submitRemove} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Remove Journal'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/* ---------------- Disputes ---------------- */
function DisputesSection() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();
  const [resolving, setResolving] = useState<any>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [resolutionAction, setResolutionAction] = useState<string>('resolved');
  const [busy, setBusy] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-disputes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payment_disputes')
        .select('*, profiles:doctor_id(full_name, email), transactions:transaction_id(amount, description, paystack_reference)')
        .in('status', ['open', 'investigating'])
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    ...QUERY_RETRY_CONFIG,
  });

  const submitResolve = async () => {
    if (!resolving) return;
    if (resolutionNote.trim().length < 10) {
      toast({ title: 'Note too short', description: 'Add details for the doctor.', variant: 'destructive' });
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase
        .from('payment_disputes')
        .update({
          status: 'resolved',
          resolution_note: `[${resolutionAction}] ${resolutionNote}`,
          resolved_by: user?.id,
          resolved_at: new Date().toISOString(),
        })
        .eq('id', resolving.id);
      if (error) throw error;

      await supabase.from('audit_log').insert({
        actor_id: user?.id,
        action: 'RESOLVE_DISPUTE',
        target_table: 'payment_disputes',
        target_id: resolving.id,
        metadata: { action: resolutionAction, note: resolutionNote },
      });

      toast({ title: 'Dispute resolved' });
      setResolving(null);
      setResolutionNote('');
      setResolutionAction('resolved');
      qc.invalidateQueries({ queryKey: ['admin-disputes'] });
      qc.invalidateQueries({ queryKey: ['admin-stats'] });
      qc.invalidateQueries({ queryKey: ['admin-audit'] });
    } catch (e: any) {
      toast({ title: 'Failed to resolve', description: e.message, variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) return <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />;

  return (
    <Card className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-2xl font-semibold">Payment Disputes</h2>
        <Badge variant="secondary">{data?.length || 0} open</Badge>
      </div>
      {!data?.length ? (
        <p className="py-12 text-center text-muted-foreground">No open disputes</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Doctor</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Reference</TableHead>
              <TableHead>Filed</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((d: any) => (
              <TableRow key={d.id}>
                <TableCell className="font-medium">{d.profiles?.full_name || '—'}</TableCell>
                <TableCell>{d.transactions?.amount ? ngn(d.transactions.amount) : '—'}</TableCell>
                <TableCell className="max-w-xs truncate">{d.description}</TableCell>
                <TableCell className="font-mono text-xs">{d.transactions?.paystack_reference || '—'}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {formatDistanceToNow(new Date(d.created_at), { addSuffix: true })}
                </TableCell>
                <TableCell className="text-right">
                  <Button size="sm" onClick={() => setResolving(d)}>Resolve</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={!!resolving} onOpenChange={(o) => !o && (setResolving(null), setResolutionNote(''))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resolve Dispute</DialogTitle>
            <DialogDescription>
              From {resolving?.profiles?.full_name}: "{resolving?.description}"
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Action</Label>
              <Select value={resolutionAction} onValueChange={setResolutionAction}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="resolved">Dispute resolved (no action)</SelectItem>
                  <SelectItem value="manual_refund">Initiate manual refund</SelectItem>
                  <SelectItem value="escalated">Escalate to support</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Resolution note (visible to doctor)</Label>
              <Textarea value={resolutionNote} onChange={(e) => setResolutionNote(e.target.value)} rows={4} className="mt-1" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setResolving(null); setResolutionNote(''); }}>Cancel</Button>
            <Button onClick={submitResolve} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Submit Resolution'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/* ---------------- Audit Log ---------------- */
function AuditSection() {
  const [filter, setFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-audit', filter],
    queryFn: async () => {
      let q = supabase
        .from('audit_log')
        .select('*, profiles:actor_id(full_name)')
        .order('created_at', { ascending: false })
        .limit(200);
      if (filter !== 'all') q = q.eq('action', filter);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    ...QUERY_RETRY_CONFIG,
  });

  const ACTIONS = [
    'all', 'VERIFY_DOCTOR', 'REJECT_DOCTOR', 'CANCEL_EVENT',
    'REMOVE_JOURNAL', 'RESOLVE_DISPUTE', 'PAYMENT_CONFIRMED',
    'PAYMENT_FAILED', 'REFUND_INITIATED', 'REFUND_COMPLETED',
    'FREE_REGISTRATION', 'DISPUTE_FILED',
  ];

  const filtered = (data || []).filter((row: any) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      row.action?.toLowerCase().includes(s) ||
      row.profiles?.full_name?.toLowerCase().includes(s) ||
      row.target_table?.toLowerCase().includes(s) ||
      JSON.stringify(row.metadata || {}).toLowerCase().includes(s)
    );
  });

  if (isLoading) return <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />;

  return (
    <Card className="p-6">
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <h2 className="font-display text-2xl font-semibold">Audit Log</h2>
        <div className="flex gap-2">
          <Input placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} className="w-48" />
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              {ACTIONS.map((a) => (
                <SelectItem key={a} value={a}>{a === 'all' ? 'All actions' : a}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {!filtered.length ? (
        <p className="py-12 text-center text-muted-foreground">No audit entries</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Timestamp</TableHead>
              <TableHead>Admin / Actor</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Target</TableHead>
              <TableHead>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((row: any) => (
              <TableRow key={row.id}>
                <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                  {format(new Date(row.created_at), 'PP p')}
                </TableCell>
                <TableCell className="text-sm">{row.profiles?.full_name || <span className="text-muted-foreground">system</span>}</TableCell>
                <TableCell><Badge variant="outline">{row.action}</Badge></TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {row.target_table || '—'}
                  {row.target_id && <span className="ml-1 font-mono text-xs">#{String(row.target_id).slice(0, 8)}</span>}
                </TableCell>
                <TableCell className="max-w-md">
                  <code className="text-xs text-muted-foreground">
                    {row.metadata ? JSON.stringify(row.metadata) : '—'}
                  </code>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}
