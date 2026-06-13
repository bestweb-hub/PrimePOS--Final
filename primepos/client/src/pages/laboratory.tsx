import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getApiUrl, queryClient as qc } from "@/lib/queryClient";
import { FlaskConical, Plus, Search, Pencil, Trash2, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";

const CATEGORIES = ["Hematology", "Biochemistry", "Microbiology", "Urinalysis", "Endocrinology", "Serology", "Pathology", "Radiology", "Other"];
const SAMPLE_TYPES = ["Blood", "Urine", "Stool", "Swab", "Sputum", "CSF", "Serum", "Plasma", "Other"];
const STATUSES = ["processing", "completed", "delivered", "cancelled"];

const STATUS_STYLE: Record<string, string> = {
  processing:  "bg-amber-100 text-amber-700 border-amber-200",
  completed:   "bg-emerald-100 text-emerald-700 border-emerald-200",
  delivered:   "bg-green-100 text-green-700 border-green-200",
  cancelled:   "bg-red-100 text-red-700 border-red-200",
};

const EMPTY_FORM = { testName: "", category: "", sampleType: "Blood", price: "", turnaroundTime: "", description: "", status: "processing" };

export default function LaboratoryPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch]           = useState("");
  const [page, setPage]               = useState(1);
  const [dialogOpen, setDialogOpen]   = useState(false);
  const [editing, setEditing]         = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [form, setForm]               = useState({ ...EMPTY_FORM });

  const PAGE_SIZE = 20;

  const { data, isLoading } = useQuery<{ items: any[]; total: number }>({
    queryKey: ["/api/lab-tests-paginated", search, page],
    queryFn: async () => {
      const r = await fetch(
        getApiUrl(`/api/lab-tests-paginated?limit=${PAGE_SIZE}&page=${page}${search ? `&search=${encodeURIComponent(search)}` : ""}`),
        { credentials: "include" }
      );
      if (!r.ok) return { items: [], total: 0 };
      return r.json();
    },
  });

  const labs  = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const pending   = labs.filter(l => l.status === "processing").length;
  const completed = labs.filter(l => l.status === "completed" || l.status === "delivered").length;

  const openAdd = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setDialogOpen(true);
  };

  const openEdit = (lab: any) => {
    setEditing(lab);
    setForm({
      testName:       lab.testName  ?? "",
      category:       lab.category  ?? "",
      sampleType:     lab.sampleType ?? "Blood",
      price:          String(lab.price ?? ""),
      turnaroundTime: lab.turnaroundTime ?? "",
      description:    lab.description ?? "",
      status:         lab.status ?? "processing",
    });
    setDialogOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!form.testName.trim() || !form.category || !form.price) throw new Error("Test name, category, and price are required.");
      if (editing) {
        return apiRequest("PATCH", `/api/lab-tests/${editing.id}`, {
          testName: form.testName.trim(),
          category: form.category,
          sampleType: form.sampleType,
          price: form.price,
          turnaroundTime: form.turnaroundTime || null,
          description: form.description || null,
          status: form.status,
        });
      }
      // Create — get auto code first
      const codeRes = await fetch(getApiUrl("/api/lab-tests/next-code"), { credentials: "include" });
      const { code } = await codeRes.json();
      return apiRequest("POST", "/api/lab-tests", {
        testCode: code,
        testName: form.testName.trim(),
        category: form.category,
        sampleType: form.sampleType,
        price: form.price,
        turnaroundTime: form.turnaroundTime || null,
        description: form.description || null,
        sampleCollectionRequired: false,
        status: form.status,
      });
    },
    onSuccess: () => {
      toast({ title: editing ? "Lab test updated" : "Lab test added" });
      queryClient.invalidateQueries({ queryKey: ["/api/lab-tests-paginated"] });
      setDialogOpen(false);
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/lab-tests/${id}`),
    onSuccess: () => {
      toast({ title: "Lab test deleted" });
      queryClient.invalidateQueries({ queryKey: ["/api/lab-tests-paginated"] });
      setDeleteTarget(null);
    },
    onError: (e: any) => toast({ title: e.message, variant: "destructive" }),
  });

  const f = (key: string, val: string) => setForm(prev => ({ ...prev, [key]: val }));

  return (
    <div className="flex flex-col h-full">
      <PageHeader
        title="Laboratory"
        description="Manage lab test orders"
        actions={
          <Button size="sm" onClick={openAdd}>
            <Plus className="h-4 w-4 mr-1" /> Add Lab Test
          </Button>
        }
      />

      <div className="flex-1 overflow-auto p-4 md:p-6 space-y-4">

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Total",     value: total,     icon: FlaskConical, color: "text-amber-500",   bg: "bg-amber-500/10"   },
            { label: "Pending",   value: pending,   icon: Clock,        color: "text-orange-500",  bg: "bg-orange-500/10"  },
            { label: "Completed", value: completed, icon: CheckCircle2, color: "text-emerald-500", bg: "bg-emerald-500/10" },
          ].map(({ label, value, icon: Icon, color, bg }) => (
            <Card key={label}>
              <CardContent className="p-3 flex items-center gap-3">
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${bg}`}>
                  <Icon className={`h-4.5 w-4.5 ${color}`} />
                </div>
                <div>
                  <p className="text-lg font-bold leading-none">{value}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search by test name, patient, category…"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>

        {/* Table */}
        <Card>
          <CardHeader className="py-3 px-4 border-b">
            <CardTitle className="text-sm font-semibold">Lab Tests ({total})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <p className="text-xs text-center py-10 text-muted-foreground">Loading…</p>
            ) : labs.length === 0 ? (
              <div className="flex flex-col items-center py-12">
                <FlaskConical className="h-10 w-10 text-amber-200 mb-2" />
                <p className="text-sm font-medium text-muted-foreground">No lab tests found</p>
                <Button size="sm" variant="outline" className="mt-3" onClick={openAdd}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add First Test
                </Button>
              </div>
            ) : (
              <div className="divide-y">
                {labs.map((lab: any) => (
                  <div key={lab.id} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/20 transition-colors">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-950/30">
                      <FlaskConical className="h-4 w-4 text-amber-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{lab.testName}</p>
                      <div className="flex items-center gap-2 flex-wrap mt-0.5">
                        <span className="text-[11px] text-muted-foreground">{lab.testCode}</span>
                        {lab.category && <Badge variant="outline" className="text-[9px] h-4 px-1">{lab.category}</Badge>}
                        {lab.sampleType && <span className="text-[11px] text-muted-foreground">{lab.sampleType}</span>}
                        {lab.patientName && <span className="text-[11px] text-blue-600">· {lab.patientName}</span>}
                        {lab.turnaroundTime && <span className="text-[11px] text-muted-foreground">TAT: {lab.turnaroundTime}</span>}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-bold text-amber-600">${Number(lab.price ?? 0).toFixed(2)}</p>
                    </div>
                    <Badge className={`text-[9px] border shrink-0 ${STATUS_STYLE[lab.status] ?? "bg-muted text-muted-foreground"}`}>
                      {lab.status}
                    </Badge>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(lab)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteTarget(lab)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t">
                <p className="text-xs text-muted-foreground">Page {page} of {totalPages} · {total} total</p>
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</Button>
                  <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Lab Test" : "Add Lab Test"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-1">
            <div>
              <Label className="text-xs">Test Name *</Label>
              <Input className="mt-1" placeholder="e.g. CBC (Complete Blood Count)" value={form.testName} onChange={e => f("testName", e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Category *</Label>
                <Select value={form.category} onValueChange={v => f("category", v)}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select…" /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Sample Type</Label>
                <Select value={form.sampleType} onValueChange={v => f("sampleType", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SAMPLE_TYPES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Price *</Label>
                <Input className="mt-1" type="number" min="0" step="0.01" placeholder="0.00" value={form.price} onChange={e => f("price", e.target.value)} />
              </div>
              <div>
                <Label className="text-xs">Turnaround Time</Label>
                <Input className="mt-1" placeholder="e.g. 2h, 24h" value={form.turnaroundTime} onChange={e => f("turnaroundTime", e.target.value)} />
              </div>
            </div>
            {editing && (
              <div>
                <Label className="text-xs">Status</Label>
                <Select value={form.status} onValueChange={v => f("status", v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUSES.map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label className="text-xs">Description / Notes</Label>
              <Input className="mt-1" placeholder="Optional notes…" value={form.description} onChange={e => f("description", e.target.value)} />
            </div>
            <div className="flex gap-2 pt-1">
              <Button className="flex-1" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Saving…" : editing ? "Save Changes" : "Add Test"}
              </Button>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={open => !open && setDeleteTarget(null)}
        title="Delete Lab Test"
        description={`Are you sure you want to delete "${deleteTarget?.testName}"?`}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
