import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_STALE_TIMES, QUERY_RETRY_CONFIG } from '@/lib/constants';

const DUES_CONFIG: Record<string, { amount: number; label: string }> = {
  nma_annual: { amount: 25000, label: 'NMA Annual Dues' },
  mdcn_fee: { amount: 15000, label: 'MDCN Annual Practising Fee' },
  state_chapter: { amount: 5000, label: 'State Chapter Dues' },
};
import { BottomNav } from '@/components/BottomNav';
import { SkeletonList } from '@/components/SkeletonCard';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckCircle, XCircle, Clock, AlertCircle, Loader2, X, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

export default function PaymentsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [disputeTransaction, setDisputeTransaction] = useState<any>(null);
  const [disputeDesc, setDisputeDesc] = useState('');
  const [filing, setFiling] = useState(false);

  const { data: transactions, isLoading } = useQuery({
    queryKey: ['transactions'],
    queryFn: async () => {
      const { data } = await supabase.from('transactions').select('*')
        .eq('doctor_id', user!.id).order('created_at', { ascending: false });
      return data ?? [];
    },
    staleTime: QUERY_STALE_TIMES.transactionHistory,
    ...QUERY_RETRY_CONFIG,
    enabled: !!user,
  });

  const { data: disputes } = useQuery({
    queryKey: ['disputes'],
    queryFn: async () => {
      const { data } = await supabase.from('payment_disputes').select('transaction_id, status')
        .eq('doctor_id', user!.id);
      return data ?? [];
    },
    enabled: !!user,
  });

  const disputeMap = new Map(disputes?.map(d => [d.transaction_id, d.status]) ?? []);

  const handlePayDues = async (duesType: string) => {
    if (!navigator.onLine) { toast.error('Payments require an internet connection'); return; }
    try {
      const { data, error } = await supabase.functions.invoke('process-dues-payment', {
        body: { dues_type: duesType },
      });
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }
      if (data?.authorization_url) window.open(data.authorization_url, '_blank');
    } catch (err: any) {
      if (err?.status === 429) toast.error("You've made too many requests. Please wait a few minutes.");
      else toast.error('Failed to initiate payment');
    }
  };

  const handleFileDispute = async () => {
    if (!disputeTransaction || disputeDesc.length < 20) return;
    setFiling(true);
    try {
      const { data, error } = await supabase.functions.invoke('file-dispute', {
        body: { transaction_id: disputeTransaction.id, description: disputeDesc },
      });
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }
      toast.success('Dispute filed successfully');
      queryClient.invalidateQueries({ queryKey: ['disputes'] });
      setDisputeTransaction(null);
      setDisputeDesc('');
    } catch (err: any) {
      if (err?.status === 429) toast.error("You've reached the dispute limit. Try again later.");
      else toast.error('Failed to file dispute');
    } finally {
      setFiling(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'successful': return <CheckCircle className="h-4 w-4 text-success" />;
      case 'failed': return <XCircle className="h-4 w-4 text-destructive" />;
      case 'refunded': return <RotateCcw className="h-4 w-4 text-info" />;
      default: return <Clock className="h-4 w-4 text-accent" />;
    }
  };

  // Check which dues are already paid this year
  const paidDues = new Set(
    transactions?.filter(t => t.transaction_type === 'dues' && t.status === 'successful' && t.description.includes(new Date().getFullYear().toString()))
      .map(t => {
        if (t.description.includes('NMA')) return 'nma_annual';
        if (t.description.includes('MDCN')) return 'mdcn_fee';
        return 'state_chapter';
      }) ?? []
  );

  return (
    <div className="mobile-container bg-background pb-20">
      <div className="px-6 pt-12 pb-4">
        <h1 className="text-2xl font-bold">Payments</h1>
      </div>

      <Tabs defaultValue="history" className="px-6">
        <TabsList className="w-full">
          <TabsTrigger value="history" className="flex-1">History</TabsTrigger>
          <TabsTrigger value="dues" className="flex-1">Pay Dues</TabsTrigger>
        </TabsList>

        <TabsContent value="history" className="mt-4 space-y-3">
          {isLoading ? <SkeletonList count={5} /> : transactions && transactions.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-12">No transactions yet</p>
          ) : transactions?.map((t: any) => (
            <div key={t.id} className="border border-border rounded-xl p-4 bg-card">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  {getStatusIcon(t.status)}
                  <div>
                    <p className="text-sm font-medium">{t.description}</p>
                    <p className="text-xs text-muted-foreground">{format(new Date(t.created_at), 'MMM d, yyyy · h:mm a')}</p>
                  </div>
                </div>
                <p className="text-sm font-bold">₦{t.amount.toLocaleString()}</p>
              </div>
              <p className="text-xs text-muted-foreground mt-2">Ref: {t.paystack_reference || '—'}</p>
              {t.status === 'pending' && (
                <div className="flex items-center gap-1 mt-2">
                  <span className="h-2 w-2 rounded-full bg-accent animate-pulse" />
                  <span className="text-xs text-muted-foreground">Awaiting confirmation…</span>
                </div>
              )}
              {t.status === 'failed' && !disputeMap.has(t.id) && (
                <Button size="sm" variant="outline" className="mt-2" onClick={() => setDisputeTransaction(t)}>
                  <AlertCircle className="h-3 w-3 mr-1" /> File a Dispute
                </Button>
              )}
              {disputeMap.has(t.id) && (
                <p className="text-xs text-muted-foreground mt-2">Dispute filed ({disputeMap.get(t.id)})</p>
              )}
              {t.status === 'refunded' && (
                <p className="text-xs text-info mt-2">Refund processing — allow 5–10 business days</p>
              )}
            </div>
          ))}
        </TabsContent>

        <TabsContent value="dues" className="mt-4 space-y-3">
          {(Object.entries(DUES_CONFIG) as [string, { amount: number; label: string }][]).map(([key, config]) => (
            <div key={key} className="border border-border rounded-xl p-4 bg-card flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">{config.label}</p>
                <p className="text-lg font-bold text-primary">₦{config.amount.toLocaleString()}</p>
              </div>
              {paidDues.has(key) ? (
                <span className="text-xs bg-muted text-muted-foreground px-3 py-1.5 rounded-full">Already paid</span>
              ) : (
                <Button size="sm" onClick={() => handlePayDues(key)} disabled={!navigator.onLine}>Pay Now</Button>
              )}
            </div>
          ))}
        </TabsContent>
      </Tabs>

      {/* Dispute modal */}
      {disputeTransaction && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => setDisputeTransaction(null)} />
          <div className="relative w-full max-w-[430px] bg-card rounded-t-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">File a Dispute</h3>
              <button onClick={() => setDisputeTransaction(null)}><X className="h-5 w-5 text-muted-foreground" /></button>
            </div>
            <p className="text-sm text-muted-foreground mb-3">Transaction: {disputeTransaction.description} · ₦{disputeTransaction.amount.toLocaleString()}</p>
            <div>
              <Label>Describe your issue (min 20 chars)</Label>
              <Textarea value={disputeDesc} onChange={e => setDisputeDesc(e.target.value)} rows={3} placeholder="Explain what happened…" />
              <p className="text-xs text-muted-foreground mt-1">{disputeDesc.length}/20 characters</p>
            </div>
            <Button className="w-full mt-4" onClick={handleFileDispute} disabled={disputeDesc.length < 20 || filing}>
              {filing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Submit Dispute
            </Button>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}
