import { useState, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_STALE_TIMES, QUERY_RETRY_CONFIG, SPECIALTIES } from '@/lib/constants';
import { BottomNav } from '@/components/BottomNav';
import { SkeletonList } from '@/components/SkeletonCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Search, Plus, BookOpen, Bookmark, Loader2, X, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';

export default function JournalsPage() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSpecialty, setFilterSpecialty] = useState('');
  const [showUpload, setShowUpload] = useState(false);

  const PAGE_SIZE = 10;

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useInfiniteQuery({
    queryKey: ['journals', searchTerm, filterSpecialty],
    queryFn: async ({ pageParam }) => {
      let query = supabase.from('journals').select('*, profiles!journals_author_id_fkey(full_name)')
        .eq('status', 'published').order('created_at', { ascending: false }).limit(PAGE_SIZE);
      if (pageParam) query = query.lt('created_at', pageParam);
      if (filterSpecialty) query = query.eq('specialty', filterSpecialty);
      if (searchTerm.trim()) {
        const term = searchTerm.trim().split(/\s+/).join(' & ');
        query = query.textSearch('fts', term);
      }
      const { data } = await query;
      return data ?? [];
    },
    getNextPageParam: (lastPage) => lastPage.length === PAGE_SIZE ? lastPage[lastPage.length - 1].created_at : undefined,
    initialPageParam: undefined as string | undefined,
    staleTime: QUERY_STALE_TIMES.journalList,
    ...QUERY_RETRY_CONFIG,
  });

  const allJournals = data?.pages.flat() ?? [];

  const handleReadPdf = async (journalId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('generate-signed-url', {
        body: { journal_id: journalId },
      });
      if (error) throw error;
      if (data?.url) window.open(data.url, '_blank');
      else toast.error('PDF not yet available for this paper');
    } catch (err: any) {
      if (err?.status === 429) toast.error("You've opened too many papers recently. Please wait a few minutes.");
      else toast.error('Failed to load PDF');
    }
  };

  const handleSave = async (journalId: string) => {
    if (!user) return;
    const { error } = await supabase.from('journal_saves').insert({ doctor_id: user.id, journal_id: journalId });
    if (error?.code === '23505') {
      await supabase.from('journal_saves').delete().eq('doctor_id', user.id).eq('journal_id', journalId);
      toast('Bookmark removed');
    } else {
      toast.success('Journal saved');
    }
  };

  return (
    <div className="mobile-container bg-background pb-20">
      <div className="px-6 pt-12 pb-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Journals</h1>
          <Button size="sm" onClick={() => setShowUpload(true)}><Plus className="h-4 w-4 mr-1" /> Upload</Button>
        </div>

        <div className="mt-4 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-10" placeholder="Search journals…" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
        </div>

        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          <button onClick={() => setFilterSpecialty('')} className={`text-xs px-3 py-1.5 rounded-full whitespace-nowrap ${!filterSpecialty ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>All</button>
          {SPECIALTIES.slice(0, 8).map(s => (
            <button key={s} onClick={() => setFilterSpecialty(s === filterSpecialty ? '' : s)}
              className={`text-xs px-3 py-1.5 rounded-full whitespace-nowrap ${s === filterSpecialty ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{s}</button>
          ))}
        </div>
      </div>

      <div className="px-6 space-y-3">
        {isLoading ? <SkeletonList count={5} /> : allJournals.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-12">No journals found</p>
        ) : allJournals.map((j: any) => (
          <div key={j.id} className="border border-border rounded-xl p-4 bg-card">
            <div className="flex items-start justify-between">
              <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">{j.specialty}</span>
              <button onClick={() => handleSave(j.id)}><Bookmark className="h-4 w-4 text-muted-foreground" /></button>
            </div>
            <h3 className="font-semibold text-sm mt-2 line-clamp-2">{j.title}</h3>
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{j.abstract}</p>
            <div className="flex items-center justify-between mt-3">
              <p className="text-xs text-muted-foreground">{(j as any).profiles?.full_name} · {j.read_count} reads</p>
              {j.pdf_path && (
                <Button size="sm" variant="outline" onClick={() => handleReadPdf(j.id)}>
                  <FileText className="h-3 w-3 mr-1" /> Read
                </Button>
              )}
            </div>
          </div>
        ))}

        {hasNextPage && (
          <Button variant="outline" className="w-full" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Load more
          </Button>
        )}
      </div>

      {showUpload && <UploadJournalSheet onClose={() => setShowUpload(false)} />}
      <BottomNav />
    </div>
  );
}

function UploadJournalSheet({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [abstract, setAbstract] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const handleSubmit = async () => {
    if (!user || !title || !abstract || !specialty) return;
    if (title.length < 10) { toast.error('Title must be at least 10 characters'); return; }
    if (abstract.length < 100) { toast.error('Abstract must be at least 100 characters'); return; }

    setUploading(true);
    let pdfPath: string | null = null;

    if (file) {
      const fileName = `${user.id}/${Date.now()}-${file.name}`;
      const { error } = await supabase.storage.from('journals-pdfs').upload(fileName, file);
      if (error) { toast.error('Failed to upload PDF'); setUploading(false); return; }
      pdfPath = fileName;
    }

    const { error } = await supabase.from('journals').insert({
      author_id: user.id,
      title: title.trim(),
      abstract: abstract.trim(),
      specialty,
      pdf_path: pdfPath,
    });

    setUploading(false);
    if (error) { toast.error('Failed to publish journal'); return; }
    toast.success('Journal published successfully');
    queryClient.invalidateQueries({ queryKey: ['journals'] });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-foreground/40" onClick={onClose} />
      <div className="relative w-full max-w-[430px] max-h-[85vh] bg-card rounded-t-2xl overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg">Upload Paper</h3>
          <button onClick={onClose}><X className="h-5 w-5 text-muted-foreground" /></button>
        </div>

        <div className="space-y-4">
          <div>
            <Label>Title (min 10 chars)</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Paper title" />
          </div>
          <div>
            <Label>Abstract (min 100 chars)</Label>
            <Textarea value={abstract} onChange={e => setAbstract(e.target.value)} rows={4} placeholder="Paper abstract…" />
            <p className="text-xs text-muted-foreground mt-1">{abstract.length}/100 characters</p>
          </div>
          <div>
            <Label>Specialty</Label>
            <select value={specialty} onChange={e => setSpecialty(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
              <option value="">Select specialty</option>
              {SPECIALTIES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <Label>PDF (max 25MB)</Label>
            <Input type="file" accept="application/pdf" onChange={e => setFile(e.target.files?.[0] ?? null)} />
            {file && <p className="text-xs text-muted-foreground mt-1">{file.name}</p>}
          </div>
          <Button className="w-full" onClick={handleSubmit} disabled={!title || !abstract || !specialty || uploading}>
            {uploading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Publish
          </Button>
        </div>
      </div>
    </div>
  );
}
