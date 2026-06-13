import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from "@/i18n";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  FileText, Printer, Pill, Stethoscope, MoreVertical, Filter, Pencil, Plus, X,
  Trash2, Eye, ArrowLeft, UserCheck, ClipboardList, ArrowRight, Save,
  QrCode, Copy, History, BellRing, Scan, BookOpen, Microscope,
} from "lucide-react";
import { useLocation } from "wouter";
import { apiRequest, queryClient, getApiUrl, normalizePaginatedResponse } from "@/lib/queryClient";
import { printPrescription, type PrescriptionLine } from "@/lib/prescription-print";
import { useAuth, usePermissions } from "@/contexts/auth-context";
import { SearchInputWithBarcode } from "@/components/search-input-with-barcode";
import { TablePagination } from "@/components/table-pagination";
import { SearchableSelect } from "@/components/searchable-select";
import { useToast } from "@/hooks/use-toast";
import { useGlobalBarcodeScanner } from "@/hooks/use-global-barcode-scanner";
import { billNoMatches } from "@/lib/bill-utils";
import type { Patient, Doctor, ClinicSettings, Service, Injection, Medicine, Package as PackageType } from "@shared/schema";

const dateToYMD = (d: Date) => d.toISOString().split("T")[0];

function parsePrescriptionJson(prescription: string | null | undefined): {
  lines: PrescriptionLine[];
  notes: string;
  chiefComplaint: string;
  history: string;
  examFindings: string;
  investigations: string;
  advice: string;
  followUpDate: string;
} {
  const empty = { lines: [], notes: "", chiefComplaint: "", history: "", examFindings: "", investigations: "", advice: "", followUpDate: "" };
  if (!prescription || !prescription.trim()) return empty;
  const t = prescription.trim();
  if (t.startsWith("{")) {
    try {
      const p = JSON.parse(t) as Record<string, unknown>;
      const rawLines = Array.isArray(p.lines) ? p.lines : [];
      const lines: PrescriptionLine[] = (rawLines as Array<Record<string, unknown>>).map((line) => {
        const name = [line.name, line.medicineName, line.itemName].find((v) => typeof v === "string" && (v as string).trim()) as string | undefined;
        return {
          medicineId: line.medicineId != null ? Number(line.medicineId) : undefined,
          serviceId: line.serviceId != null ? Number(line.serviceId) : undefined,
          injectionId: line.injectionId != null ? Number(line.injectionId) : undefined,
          packageId: line.packageId != null ? Number(line.packageId) : undefined,
          type: typeof line.type === "string" ? line.type : undefined,
          name: name?.trim() ?? "",
          dosage: typeof line.dosage === "string" ? line.dosage : "",
          duration: typeof line.duration === "string" ? line.duration : "",
          frequency: typeof line.frequency === "string" ? line.frequency : "",
          instructions: typeof line.instructions === "string" ? line.instructions : "",
        };
      });
      return {
        lines,
        notes: typeof p.notes === "string" ? p.notes : "",
        chiefComplaint: typeof p.chiefComplaint === "string" ? p.chiefComplaint : "",
        history: typeof p.history === "string" ? p.history : "",
        examFindings: typeof p.examFindings === "string" ? p.examFindings : "",
        investigations: typeof p.investigations === "string" ? p.investigations : "",
        advice: typeof p.advice === "string" ? p.advice : "",
        followUpDate: typeof p.followUpDate === "string" ? p.followUpDate : "",
      };
    } catch {
      return { ...empty, notes: t };
    }
  }
  return empty;
}

export default function PrescriptionsPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const auth = useAuth();
  const { canView, canAdd, canEdit, canDelete } = usePermissions("opd");
  const [, setLocation] = useLocation();

  // ── Filter state ──
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date(); d.setMonth(d.getMonth() - 1); return dateToYMD(d);
  });
  const [toDate, setToDate] = useState(() => dateToYMD(new Date()));
  const [doctorFilter, setDoctorFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(searchTerm), 400);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [searchTerm]);
  useEffect(() => { setPage(1); }, [debouncedSearch, fromDate, toDate, doctorFilter]);

  // ── Edit form state ──
  const [editVisit, setEditVisit] = useState<any | null>(null);
  const [editDoctor, setEditDoctor] = useState("");
  const [editChiefComplaint, setEditChiefComplaint] = useState("");
  const [editHistory, setEditHistory] = useState("");
  const [editExamFindings, setEditExamFindings] = useState("");
  const [editDiagnosis, setEditDiagnosis] = useState("");
  const [editInvestigations, setEditInvestigations] = useState("");
  const [editAdvice, setEditAdvice] = useState("");
  const [editFollowUpDate, setEditFollowUpDate] = useState("");
  const [editLines, setEditLines] = useState<PrescriptionLine[]>([]);
  const [editNotes, setEditNotes] = useState("");
  const [editBarcodeInput, setEditBarcodeInput] = useState("");
  const [editSearchValue, setEditSearchValue] = useState("");

  // ── View / delete state ──
  const [viewVisit, setViewVisit] = useState<any | null>(null);
  const [selectedVisitIds, setSelectedVisitIds] = useState<Set<number>>(new Set());
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; ids: number[] }>({ open: false, ids: [] });

  const prescriptionBarcodeValue = (viewVisit?.visitId || "").replace(/[^A-Za-z0-9\-]/g, "") || "";

  // ── Queries ──
  const visitsQueryKey = ["/api/prescriptions-paginated", page, pageSize, fromDate, toDate, doctorFilter, debouncedSearch];
  const { data: visitsData, isLoading: visitsLoading } = useQuery<{ items: any[]; total: number }>({
    queryKey: visitsQueryKey,
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(Math.max(1, pageSize)));
      params.set("fromDate", fromDate);
      params.set("toDate", toDate);
      if (doctorFilter && doctorFilter !== "all") params.set("doctorName", doctorFilter);
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      const res = await fetch(getApiUrl(`/api/prescriptions-paginated?${params}`), { credentials: "include" });
      if (!res.ok) throw new Error(await res.text());
      return normalizePaginatedResponse(await res.json());
    },
  });
  const visits = visitsData?.items ?? [];
  const visitsTotal = visitsData?.total ?? 0;

  const { data: stats } = useQuery<any>({
    queryKey: ["/api/prescriptions-stats", fromDate, toDate, doctorFilter],
    queryFn: async () => {
      const p = new URLSearchParams();
      p.set("fromDate", fromDate); p.set("toDate", toDate);
      if (doctorFilter && doctorFilter !== "all") p.set("doctorName", doctorFilter);
      const res = await fetch(getApiUrl(`/api/prescriptions-stats?${p}`), { credentials: "include" });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
  });

  const needsMedData = !!editVisit || !!viewVisit;
  const { data: patients = [] } = useQuery<Patient[]>({ queryKey: ["/api/patients"] });
  const { data: doctors = [] } = useQuery<Doctor[]>({ queryKey: ["/api/doctors"] });
  const doctorsList = (doctors as Doctor[]) || [];
  const getDoctorSpec = (doctorName: string) => {
    const d = doctorsList.find((doc) => doc.name === doctorName);
    return d?.specialization ? (d.specialization as string).split(",").map((x) => x.trim()).filter(Boolean) : [];
  };
  const { data: settings } = useQuery<ClinicSettings | null>({ queryKey: ["/api/settings"] });
  const { data: services = [] } = useQuery<Service[]>({ queryKey: ["/api/services"], enabled: needsMedData });
  const { data: injections = [] } = useQuery<Injection[]>({ queryKey: ["/api/injections"], enabled: needsMedData });
  const { data: medicines = [] } = useQuery<Medicine[]>({ queryKey: ["/api/medicines"], enabled: needsMedData });
  const { data: packagesList = [] } = useQuery<PackageType[]>({ queryKey: ["/api/packages"], enabled: needsMedData });

  // ── Patient's previous prescriptions (for "copy previous") ──
  const { data: patientVisits = [] } = useQuery<any[]>({
    queryKey: ["/api/opd-visits", editVisit?.patientId],
    queryFn: async () => {
      const res = await fetch(getApiUrl(`/api/opd-visits?patientId=${editVisit!.patientId}`), { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!editVisit?.patientId,
  });

  // ── Handlers ──
  const handlePrint = (row: any) => {
    const patient = patients.find((p) => p.id === row.patientId);
    const printedAtStr = new Date().toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    const specStr = getDoctorSpec(row.doctorName || "").join(", ") || undefined;
    const doctorOption = row.doctorUser
      ? { ...row.doctorUser, specialization: (specStr || row.doctorUser.specialization) ?? null }
      : (row.doctorName ? { fullName: row.doctorName, qualification: null, signatureUrl: null, specialization: specStr || null } : undefined);
    printPrescription(
      { visitId: row.visitId, doctorName: row.doctorName, visitDate: row.visitDate, prescription: row.prescription, diagnosis: row.diagnosis, symptoms: row.symptoms },
      patient ?? null,
      settings ? { clinicName: settings.clinicName ?? undefined, address: settings.address ?? undefined, phone: settings.phone ?? undefined, email: settings.email ?? undefined, logo: settings.logo ?? undefined, printPageSize: settings.printPageSize ?? undefined } : null,
      { doctor: doctorOption, printedBy: auth?.fullName ?? "—", printedAt: printedAtStr }
    );
  };

  const updateVisitMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Record<string, string> }) => {
      const res = await apiRequest("PATCH", `/api/opd-visits/${id}`, data);
      return res.json();
    },
    onSuccess: (updated: any, variables: { id: number; data: Record<string, string>; printAfterSave?: boolean }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/opd-visits"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prescriptions-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prescriptions-stats"] });
      if (variables.printAfterSave && editVisit) {
        const patient = patients.find((p: Patient) => p.id === editVisit.patientId);
        const settingsForPrint = settings ? { clinicName: settings.clinicName ?? undefined, address: settings.address ?? undefined, phone: settings.phone ?? undefined, email: settings.email ?? undefined, logo: settings.logo ?? undefined, printPageSize: settings.printPageSize ?? undefined } : null;
        const printedAtStr = new Date().toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
        const specStr = getDoctorSpec(updated.doctorName || "").join(", ") || undefined;
        const doctorOption = editVisit.doctorUser
          ? { ...editVisit.doctorUser, specialization: (specStr || (editVisit.doctorUser as any).specialization) ?? null }
          : (updated.doctorName ? { fullName: updated.doctorName, qualification: null, signatureUrl: null, specialization: specStr || null } : undefined);
        printPrescription(
          { visitId: editVisit.visitId, doctorName: updated.doctorName, visitDate: updated.visitDate, prescription: updated.prescription, diagnosis: updated.diagnosis, symptoms: updated.symptoms },
          patient ?? null, settingsForPrint,
          { doctor: doctorOption, printedBy: auth?.fullName ?? "—", printedAt: printedAtStr }
        );
      }
      setEditVisit(null);
      toast({ title: "Prescription saved successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const bulkDeleteVisitsMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      const res = await apiRequest("POST", "/api/opd-visits/bulk-delete", { ids });
      return res.json();
    },
    onSuccess: (_data: { deleted: number }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/opd-visits"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prescriptions-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prescriptions-stats"] });
      setSelectedVisitIds(new Set());
      setDeleteConfirm({ open: false, ids: [] });
      toast({ title: "Prescriptions deleted", description: `${_data.deleted ?? 0} item(s) removed.` });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const openEdit = (row: any) => {
    const parsed = parsePrescriptionJson(row.prescription);
    setEditVisit(row);
    setEditDoctor(row.doctorName || "");
    setEditChiefComplaint(parsed.chiefComplaint || row.symptoms || "");
    setEditHistory(parsed.history || "");
    setEditExamFindings(parsed.examFindings || "");
    setEditDiagnosis(row.diagnosis || "");
    setEditInvestigations(parsed.investigations || "");
    setEditAdvice(parsed.advice || "");
    setEditFollowUpDate(parsed.followUpDate || "");
    setEditLines(parsed.lines);
    setEditNotes(parsed.notes || row.notes || "");
    setEditBarcodeInput("");
    setEditSearchValue("");
    setViewVisit(null);
  };

  const handleEditSave = (printAfterSave?: boolean) => {
    if (!editVisit) return;
    const prescriptionPayload = JSON.stringify({
      lines: editLines.map((l) => ({
        medicineId: l.medicineId, serviceId: l.serviceId, injectionId: l.injectionId, packageId: l.packageId,
        type: l.type, name: l.name ?? "",
        dosage: l.dosage || "", duration: l.duration || "", frequency: l.frequency || "", instructions: l.instructions || "",
      })),
      notes: editNotes,
      chiefComplaint: editChiefComplaint,
      history: editHistory,
      examFindings: editExamFindings,
      investigations: editInvestigations,
      advice: editAdvice,
      followUpDate: editFollowUpDate,
    });
    updateVisitMutation.mutate({
      id: editVisit.id,
      data: {
        doctorName: editDoctor,
        symptoms: editChiefComplaint,
        diagnosis: editDiagnosis,
        prescription: prescriptionPayload,
        notes: editNotes,
      },
      printAfterSave,
    });
  };

  const handleCopyPrevious = () => {
    const prev = (patientVisits as any[])
      .filter((v: any) => v.id !== editVisit?.id && v.prescription)
      .sort((a: any, b: any) => new Date(b.visitDate).getTime() - new Date(a.visitDate).getTime())[0];
    if (!prev) { toast({ title: "No previous prescription found", variant: "destructive" }); return; }
    const parsed = parsePrescriptionJson(prev.prescription);
    setEditLines(parsed.lines);
    setEditNotes(parsed.notes);
    setEditAdvice(parsed.advice);
    setEditInvestigations(parsed.investigations);
    toast({ title: "Previous prescription loaded", description: `From visit ${prev.visitId}` });
  };

  const handleEditBarcodeSearch = async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    try {
      const res = await apiRequest("GET", `/api/medicines/lookup?code=${encodeURIComponent(trimmed)}`);
      const med = await res.json();
      if (med?.name) {
        setEditLines((prev) => [...prev, { medicineId: med.id, name: med.name, dosage: "", duration: "", frequency: "", instructions: "" }]);
        setEditBarcodeInput("");
        toast({ title: "Medicine added", description: med.name });
      } else {
        toast({ title: "Not found", description: "No medicine for this code", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Lookup failed", variant: "destructive" });
    }
  };

  const addMedicineFromSearch = (v: string) => {
    setEditSearchValue("");
    if (!v) return;
    const [kind, idStr] = v.split(":");
    const id = Number(idStr);
    const base = { dosage: "", duration: "", frequency: "", instructions: "" as string };
    if (kind === "svc") {
      const s = (services as Service[]).find((sv) => sv.id === id);
      if (s) setEditLines((prev) => [...prev, { ...base, type: "service", serviceId: id, name: s.name ?? "" }]);
    } else if (kind === "inj") {
      const inj = (injections as Injection[]).find((i) => i.id === id);
      if (inj) setEditLines((prev) => [...prev, { ...base, type: "injection", injectionId: id, name: inj.name ?? "" }]);
    } else if (kind === "med") {
      const med = (medicines as Medicine[]).find((m) => m.id === id);
      if (med) setEditLines((prev) => [...prev, { ...base, type: "medicine", medicineId: id, name: med.name ?? "" }]);
    } else if (kind === "pkg") {
      const pkg = (packagesList as PackageType[]).find((p) => p.id === id);
      if (pkg) setEditLines((prev) => [...prev, { ...base, type: "package", packageId: id, name: pkg.name ?? "" }]);
    }
  };

  const handlePrescriptionBarcodeSearch = (v: string) => {
    if (!canView) return;
    const val = (v || "").trim();
    if (!val) return;
    const byVisit = visits.find((row: any) => row.visitId && billNoMatches(val, row.visitId));
    if (byVisit) { setSearchTerm(val); setViewVisit(byVisit); toast({ title: "Prescription found", description: byVisit.visitId }); return; }
    const pat = patients.find((p: Patient) => (p.patientId || "").toLowerCase() === val.toLowerCase());
    if (pat) {
      setSearchTerm(pat.name || val);
      const byPatient = visits.filter((row: any) => row.patientId === pat.id);
      if (byPatient.length === 1) { setViewVisit(byPatient[0]); toast({ title: "Prescription found", description: byPatient[0].visitId }); }
      else if (byPatient.length > 1) { toast({ title: "Multiple prescriptions", description: `${byPatient.length} for ${pat.name}. Refine search.` }); }
      return;
    }
    setSearchTerm(val);
  };

  useGlobalBarcodeScanner(handlePrescriptionBarcodeSearch);

  const updateLine = (idx: number, field: keyof PrescriptionLine, value: string) => {
    setEditLines((prev) => prev.map((l, i) => i === idx ? { ...l, [field]: value } : l));
  };

  const medSearchOptions = useMemo(() => [
    ...(services as Service[]).filter((s) => s.isActive).map((s) => ({ value: `svc:${s.id}`, label: `Service · ${s.name}`, searchText: s.name })),
    ...(medicines as Medicine[]).filter((m) => m.isActive).map((m) => ({ value: `med:${m.id}`, label: `Medicine · ${m.name}`, searchText: m.name })),
    ...(injections as Injection[]).filter((i) => i.isActive).map((i) => ({ value: `inj:${i.id}`, label: `Injection · ${i.name}`, searchText: i.name })),
    ...(packagesList as PackageType[]).filter((p) => p.isActive).map((p) => ({ value: `pkg:${p.id}`, label: `Package · ${p.name}`, searchText: p.name })),
  ], [services, medicines, injections, packagesList]);

  const columns = [
    { header: "Visit ID", accessor: (row: any) => <span className="font-mono text-xs font-medium">{row.visitId}</span> },
    { header: "Date", accessor: (row: any) => <span className="text-sm">{row.visitDate ? new Date(row.visitDate).toLocaleDateString() : "-"}</span> },
    { header: "Patient", accessor: (row: any) => <span className="font-medium">{row.patientName || "-"}</span> },
    {
      header: "Doctor",
      accessor: (row: any) => {
        const specs = getDoctorSpec(row.doctorName || "");
        return specs.length === 0 ? <span className="text-muted-foreground">{row.doctorName || "-"}</span> : (
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground font-medium">{row.doctorName}</span>
            <span className="text-[11px] text-muted-foreground/80">{specs.join(", ")}</span>
          </div>
        );
      },
    },
    { header: "Diagnosis", accessor: (row: any) => <span className="text-sm text-muted-foreground max-w-[180px] truncate block" title={row.diagnosis || ""}>{row.diagnosis || "-"}</span> },
    {
      header: "Actions",
      accessor: (row: any) => (
        <div className="flex items-center gap-1">
          {canView && (
            <Button variant="ghost" size="sm" className="gap-1.5 text-blue-600 hover:text-blue-700"
              onClick={(e) => { e.stopPropagation(); setViewVisit(row); }}
              data-testid={`action-view-${row.id}`}>
              <Eye className="h-4 w-4" /> View
            </Button>
          )}
          {canEdit && (
            <Button variant="ghost" size="sm" className="gap-1.5 text-violet-600 hover:text-violet-700"
              onClick={(e) => { e.stopPropagation(); openEdit(row); }}
              data-testid={`action-edit-${row.id}`}>
              <Pencil className="h-4 w-4" /> Edit
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" onClick={(e) => e.stopPropagation()}><MoreVertical className="h-4 w-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canView && (
                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handlePrint(row); }} className="gap-2">
                  <Printer className="h-4 w-4" /> Print prescription
                </DropdownMenuItem>
              )}
              {canDelete && (
                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setDeleteConfirm({ open: true, ids: [row.id] }); }} className="gap-2 text-red-600 dark:text-red-400">
                  <Trash2 className="h-4 w-4" /> Delete
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ];

  // ════════════════════════════════════════════════
  // WRITE MODE — inline prescription form
  // ════════════════════════════════════════════════
  if (editVisit) {
    const patient = patients.find((p: Patient) => p.id === editVisit.patientId);
    const visitDateStr = editVisit.visitDate ? new Date(editVisit.visitDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : dateToYMD(new Date());

    return (
      <div className="flex flex-col h-full">
        {/* Write mode header */}
        <div className="shrink-0 border-b bg-background px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => setEditVisit(null)} className="gap-1.5">
              <ArrowLeft className="h-4 w-4" /> Back to list
            </Button>
            <div>
              <p className="text-sm font-bold leading-tight">{editVisit.patientName || "Patient"} <span className="text-muted-foreground font-normal">· {editVisit.visitId}</span></p>
              <p className="text-[11px] text-muted-foreground">Visit: {visitDateStr}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditVisit(null)}>Cancel</Button>
            <Button size="sm" variant="secondary" onClick={() => handleEditSave()} disabled={updateVisitMutation.isPending} className="gap-1.5">
              <Save className="h-4 w-4" /> Save
            </Button>
            <Button size="sm" onClick={() => handleEditSave(true)} disabled={updateVisitMutation.isPending} className="gap-1.5 bg-violet-600 hover:bg-violet-700">
              <Printer className="h-4 w-4" /> Save &amp; Print
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 md:p-6 space-y-5">

          {/* Patient flow */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { icon: UserCheck, label: "Patient arrives" },
              { icon: ClipboardList, label: "Token issued" },
              { icon: Stethoscope, label: "Doctor consultation" },
              { icon: FileText, label: "Prescription written", active: true },
              { icon: Printer, label: "Print / share" },
              { icon: Pill, label: "Pharmacy dispenses" },
            ].map(({ icon: Icon, label, active }, i, arr) => (
              <div key={label} className="flex items-center gap-1.5">
                <div className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 ${active ? "bg-violet-600 border-violet-600 text-white" : "border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-950/30 text-violet-700 dark:text-violet-300"}`}>
                  <Icon className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">{label}</span>
                </div>
                {i < arr.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/40 shrink-0" />}
              </div>
            ))}
          </div>

          {/* Quick actions */}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={handleCopyPrevious}>
              <Copy className="h-3.5 w-3.5 text-blue-500" /> Copy previous prescription
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => setEditLines([])}>
              <History className="h-3.5 w-3.5 text-orange-500" /> Clear medicines
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => handlePrint(editVisit)}>
              <Printer className="h-3.5 w-3.5 text-violet-500" /> Preview print
            </Button>
          </div>

          {/* ── Prescription form fields ── */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Prescription form fields</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">

              {/* Chief complaint */}
              <div className="rounded-xl border border-l-[3px] bg-card p-3.5 space-y-1.5" style={{ borderLeftColor: "#7c3aed" }}>
                <Label className="text-xs font-semibold text-violet-700 dark:text-violet-400">Chief complaint</Label>
                <p className="text-[10px] text-muted-foreground">Patient's main problem in their own words</p>
                <Textarea
                  value={editChiefComplaint}
                  onChange={(e) => setEditChiefComplaint(e.target.value)}
                  placeholder="e.g. Fever for 3 days, headache..."
                  rows={2} className="resize-none text-sm"
                />
              </div>

              {/* History */}
              <div className="rounded-xl border border-l-[3px] bg-card p-3.5 space-y-1.5" style={{ borderLeftColor: "#6366f1" }}>
                <Label className="text-xs font-semibold" style={{ color: "#6366f1" }}>History</Label>
                <p className="text-[10px] text-muted-foreground">Duration, previous treatment, related history</p>
                <Textarea
                  value={editHistory}
                  onChange={(e) => setEditHistory(e.target.value)}
                  placeholder="e.g. Similar episode 2 months ago, on BP meds..."
                  rows={2} className="resize-none text-sm"
                />
              </div>

              {/* Examination findings */}
              <div className="rounded-xl border border-l-[3px] bg-card p-3.5 space-y-1.5" style={{ borderLeftColor: "#0ea5e9" }}>
                <Label className="text-xs font-semibold" style={{ color: "#0ea5e9" }}>Examination findings</Label>
                <p className="text-[10px] text-muted-foreground">BP, temperature, pulse, weight, doctor's findings</p>
                <Textarea
                  value={editExamFindings}
                  onChange={(e) => setEditExamFindings(e.target.value)}
                  placeholder="e.g. BP 130/85, Temp 37.8°C, Pulse 88..."
                  rows={2} className="resize-none text-sm"
                />
              </div>

              {/* Diagnosis */}
              <div className="rounded-xl border border-l-[3px] bg-card p-3.5 space-y-1.5" style={{ borderLeftColor: "#10b981" }}>
                <Label className="text-xs font-semibold" style={{ color: "#10b981" }}>Diagnosis</Label>
                <p className="text-[10px] text-muted-foreground">Disease name — ICD-10 code support optional</p>
                <Textarea
                  value={editDiagnosis}
                  onChange={(e) => setEditDiagnosis(e.target.value)}
                  placeholder="e.g. URTI, Gastritis, Hypertension..."
                  rows={2} className="resize-none text-sm"
                />
              </div>

              {/* Investigations */}
              <div className="rounded-xl border border-l-[3px] bg-card p-3.5 space-y-1.5" style={{ borderLeftColor: "#f59e0b" }}>
                <Label className="text-xs font-semibold" style={{ color: "#f59e0b" }}>Investigations</Label>
                <p className="text-[10px] text-muted-foreground">Lab tests, X-ray, USG ordered from here</p>
                <Textarea
                  value={editInvestigations}
                  onChange={(e) => setEditInvestigations(e.target.value)}
                  placeholder="e.g. CBC, CXR, Blood sugar fasting..."
                  rows={2} className="resize-none text-sm"
                />
              </div>

              {/* Advice */}
              <div className="rounded-xl border border-l-[3px] bg-card p-3.5 space-y-1.5" style={{ borderLeftColor: "#ec4899" }}>
                <Label className="text-xs font-semibold" style={{ color: "#ec4899" }}>Advice</Label>
                <p className="text-[10px] text-muted-foreground">Diet, rest, lifestyle instructions from doctor</p>
                <Textarea
                  value={editAdvice}
                  onChange={(e) => setEditAdvice(e.target.value)}
                  placeholder="e.g. Drink plenty of water, avoid cold food..."
                  rows={2} className="resize-none text-sm"
                />
              </div>

              {/* Follow-up date */}
              <div className="rounded-xl border border-l-[3px] bg-card p-3.5 space-y-1.5" style={{ borderLeftColor: "#8b5cf6" }}>
                <Label className="text-xs font-semibold" style={{ color: "#8b5cf6" }}>Follow-up date</Label>
                <p className="text-[10px] text-muted-foreground">Next visit date — SMS reminder sent automatically</p>
                <Input
                  type="date"
                  value={editFollowUpDate}
                  onChange={(e) => setEditFollowUpDate(e.target.value)}
                  className="text-sm"
                />
              </div>

              {/* Doctor signature */}
              <div className="rounded-xl border border-l-[3px] bg-card p-3.5 space-y-1.5" style={{ borderLeftColor: "#14b8a6" }}>
                <Label className="text-xs font-semibold" style={{ color: "#14b8a6" }}>Doctor signature</Label>
                <p className="text-[10px] text-muted-foreground">Prescribing doctor — appears on printed prescription</p>
                {doctorsList.length > 0 ? (
                  <Select value={editDoctor} onValueChange={setEditDoctor}>
                    <SelectTrigger className="text-sm">
                      <SelectValue placeholder="Select doctor" />
                    </SelectTrigger>
                    <SelectContent>
                      {doctorsList.map((d) => (
                        <SelectItem key={d.id} value={d.name || ""}>
                          {d.specialization ? `${d.name} (${(d.specialization as string).trim()})` : d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={editDoctor}
                    onChange={(e) => setEditDoctor(e.target.value)}
                    placeholder="Type doctor name (e.g. Dr. Sarah Mitchell)"
                    className="text-sm"
                  />
                )}
              </div>

              {/* Prescription date */}
              <div className="rounded-xl border border-l-[3px] bg-card p-3.5 space-y-1.5" style={{ borderLeftColor: "#ef4444" }}>
                <Label className="text-xs font-semibold" style={{ color: "#ef4444" }}>Prescription date</Label>
                <p className="text-[10px] text-muted-foreground">Auto-filled — cannot be backdated</p>
                <Input
                  type="text"
                  value={visitDateStr}
                  readOnly
                  className="text-sm bg-muted/30 cursor-not-allowed"
                />
              </div>

            </div>
          </div>

          {/* ── Medicine entry table ── */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Medicine entry table</p>

            {/* Add medicine row — search / barcode */}
            <div className="flex gap-2 mb-3 flex-wrap">
              <div className="flex-1 min-w-[200px]">
                <SearchableSelect
                  value={editSearchValue}
                  onValueChange={addMedicineFromSearch}
                  placeholder="Search and add medicine / service / injection..."
                  searchPlaceholder="Type name to search..."
                  emptyText="No items found."
                  className="w-full"
                  options={medSearchOptions}
                />
              </div>
              <SearchInputWithBarcode
                placeholder="Scan barcode..."
                value={editBarcodeInput}
                onChange={(e) => setEditBarcodeInput(e.target.value)}
                onSearch={handleEditBarcodeSearch}
                className="w-40"
              />
              <Button type="button" variant="outline" size="sm" className="gap-1.5"
                onClick={() => setEditLines((p) => [...p, { name: "", dosage: "", duration: "", frequency: "", instructions: "" }])}>
                <Plus className="h-4 w-4" /> Add row
              </Button>
            </div>

            {/* Medicine table */}
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-violet-600 text-white">
                      <th className="px-3 py-2.5 text-left font-semibold text-[11px] tracking-wide w-8">#</th>
                      <th className="px-3 py-2.5 text-left font-semibold text-[11px] tracking-wide min-w-[180px]">Medicine name</th>
                      <th className="px-3 py-2.5 text-left font-semibold text-[11px] tracking-wide w-28">Dosage</th>
                      <th className="px-3 py-2.5 text-left font-semibold text-[11px] tracking-wide w-28">Frequency</th>
                      <th className="px-3 py-2.5 text-left font-semibold text-[11px] tracking-wide w-24">Duration</th>
                      <th className="px-3 py-2.5 text-left font-semibold text-[11px] tracking-wide">Instructions</th>
                      <th className="px-3 py-2.5 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {editLines.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-4 px-4">
                          {editNotes && !editNotes.startsWith("{") ? (
                            <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-2">
                              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">Previous prescription (text format)</p>
                              <p className="text-sm text-amber-800 dark:text-amber-300 font-mono whitespace-pre-wrap">{editNotes}</p>
                              <div className="flex gap-2 pt-1">
                                <Button type="button" size="sm" variant="outline" className="text-xs gap-1.5 border-amber-400 text-amber-700 hover:bg-amber-100"
                                  onClick={() => {
                                    const lines = editNotes.split(/[,\n]/).map(s => s.trim()).filter(Boolean).map(name => ({ name, dosage: "", duration: "", frequency: "", instructions: "" }));
                                    setEditLines(lines);
                                    setEditNotes("");
                                  }}>
                                  <Plus className="h-3.5 w-3.5" /> Convert to table rows
                                </Button>
                                <Button type="button" size="sm" variant="outline" className="text-xs gap-1.5"
                                  onClick={() => setEditLines([{ name: "", dosage: "", duration: "", frequency: "", instructions: "" }])}>
                                  <Plus className="h-3.5 w-3.5" /> Add blank row
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="text-center py-4 text-muted-foreground text-sm">
                              No medicines added yet. Search above or click <button type="button" className="underline text-violet-600" onClick={() => setEditLines([{ name: "", dosage: "", duration: "", frequency: "", instructions: "" }])}>+ Add row</button>.
                            </div>
                          )}
                        </td>
                      </tr>
                    ) : (
                      editLines.map((line, idx) => (
                        <tr key={idx} className="hover:bg-muted/20">
                          <td className="px-3 py-2 text-xs text-muted-foreground font-mono">{idx + 1}</td>
                          <td className="px-2 py-1.5">
                            <Input
                              value={line.name ?? ""}
                              onChange={(e) => updateLine(idx, "name", e.target.value)}
                              placeholder="Medicine name"
                              className="h-8 text-sm border-0 bg-transparent focus-visible:bg-muted/30 focus-visible:ring-1 px-2"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <Input
                              value={line.dosage || ""}
                              onChange={(e) => updateLine(idx, "dosage", e.target.value)}
                              placeholder="e.g. 1 tab"
                              className="h-8 text-sm border-0 bg-transparent focus-visible:bg-muted/30 focus-visible:ring-1 px-2"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <Input
                              value={line.frequency || ""}
                              onChange={(e) => updateLine(idx, "frequency", e.target.value)}
                              placeholder="e.g. 3× daily"
                              className="h-8 text-sm border-0 bg-transparent focus-visible:bg-muted/30 focus-visible:ring-1 px-2"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <Input
                              value={line.duration || ""}
                              onChange={(e) => updateLine(idx, "duration", e.target.value)}
                              placeholder="e.g. 5 days"
                              className="h-8 text-sm border-0 bg-transparent focus-visible:bg-muted/30 focus-visible:ring-1 px-2"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <Input
                              value={line.instructions || ""}
                              onChange={(e) => updateLine(idx, "instructions", e.target.value)}
                              placeholder="e.g. After meal"
                              className="h-8 text-sm border-0 bg-transparent focus-visible:bg-muted/30 focus-visible:ring-1 px-2"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <Button type="button" variant="ghost" size="icon" className="h-7 w-7"
                              onClick={() => setEditLines((p) => p.filter((_, i) => i !== idx))}>
                              <X className="h-3.5 w-3.5 text-red-400" />
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                    {editLines.length > 0 && (
                      <tr>
                        <td colSpan={7} className="px-3 py-2">
                          <button type="button"
                            className="flex items-center gap-1.5 text-xs text-violet-600 dark:text-violet-400 font-medium hover:opacity-70 transition-opacity"
                            onClick={() => setEditLines((p) => [...p, { name: "", dosage: "", duration: "", frequency: "", instructions: "" }])}>
                            <Plus className="h-3.5 w-3.5" /> Add medicine row
                          </button>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>

          {/* Notes */}
          <div>
            <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Additional notes</Label>
            <Textarea
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="Any extra notes for pharmacist or patient..."
              rows={2} className="resize-none text-sm mt-2"
            />
          </div>

          {/* Bottom save bar */}
          <div className="flex justify-end gap-2 pt-2 pb-6">
            <Button variant="outline" onClick={() => setEditVisit(null)}>Cancel</Button>
            <Button variant="secondary" onClick={() => handleEditSave()} disabled={updateVisitMutation.isPending} className="gap-1.5">
              <Save className="h-4 w-4" /> Save only
            </Button>
            <Button onClick={() => handleEditSave(true)} disabled={updateVisitMutation.isPending} className="gap-1.5 bg-violet-600 hover:bg-violet-700">
              <Printer className="h-4 w-4" /> Save &amp; Print
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ════════════════════════════════════════════════
  // LIST MODE — default view
  // ════════════════════════════════════════════════
  return (
    <div className="flex flex-col h-full">
      <PageHeader
        title="Prescriptions"
        description="Digital prescription writing, medicine management, print & share"
        actions={
          canAdd ? (
            <Button variant="default" onClick={() => setLocation("/opd")} className="bg-gradient-to-r from-violet-600 to-purple-600">
              <Plus className="h-4 w-4 mr-1.5" /> New Prescription (OPD)
            </Button>
          ) : null
        }
      />

      <div className="flex flex-col flex-1 min-h-0">
        <div className="flex-1 overflow-auto p-4 md:p-6 space-y-5">

          {/* ── Banner ── */}
          <div className="relative overflow-hidden rounded-2xl p-5 text-white shadow-lg"
            style={{ background: "linear-gradient(135deg,#7c3aed 0%,#6d28d9 50%,#4c1d95 100%)" }}>
            <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-10 bg-white" />
            <div className="pointer-events-none absolute right-24 bottom-0 h-32 w-32 rounded-full opacity-5 bg-white" />
            <div className="flex items-center gap-4 mb-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 shrink-0">
                <FileText className="h-7 w-7 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold leading-tight">Prescription Module</h2>
                <p className="text-white/70 text-sm mt-0.5">Click any prescription below to open the full writing form</p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { label: "Total (filtered)", value: stats?.total ?? visitsTotal },
                { label: "Doctors", value: Array.isArray(stats?.byDoctor) ? stats.byDoctor.length : 0 },
                { label: "With medicines", value: visits.filter((v: any) => { try { const p = JSON.parse(v.prescription || "{}"); return Array.isArray(p.lines) && p.lines.length > 0; } catch { return false; } }).length },
                { label: "Today", value: visits.filter((v: any) => v.visitDate && new Date(v.visitDate).toDateString() === new Date().toDateString()).length },
              ].map(s => (
                <div key={s.label} className="rounded-xl bg-white/10 p-2.5 text-center">
                  <p className="text-xl font-bold">{s.value}</p>
                  <p className="text-[10px] text-white/70 leading-tight">{s.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ── Patient flow ── */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { icon: UserCheck, label: "Patient arrives" },
              { icon: ClipboardList, label: "Token issued" },
              { icon: Stethoscope, label: "Doctor consultation" },
              { icon: FileText, label: "Prescription written" },
              { icon: Printer, label: "Print / share" },
              { icon: Pill, label: "Pharmacy dispenses" },
            ].map(({ icon: Icon, label }, i, arr) => (
              <div key={label} className="flex items-center gap-1.5">
                <div className="flex items-center gap-1.5 rounded-full border border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-950/30 px-3 py-1.5">
                  <Icon className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                  <span className="text-xs font-medium text-violet-700 dark:text-violet-300">{label}</span>
                </div>
                {i < arr.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/40 shrink-0" />}
              </div>
            ))}
          </div>

          {/* ── Feature cards ── */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-2.5">All features</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                { icon: Scan,       title: "Medicine auto-suggest",        desc: "Search medicines, services, injections by name. Auto-fills from master list.",          color: "#7c3aed", action: null },
                { icon: BookOpen,   title: "Prescription templates",       desc: "Common prescriptions saved as templates — select & fill in seconds.",                   color: "#6366f1", action: null },
                { icon: Copy,       title: "Copy previous prescription",   desc: "Click Edit on any prescription to load & copy their last medicines instantly.",         color: "#0ea5e9", action: null },
                { icon: Microscope, title: "Order tests from prescription",desc: "Add lab tests in the Investigations field — linked to Lab module.",                    color: "#10b981", action: null },
                { icon: History,    title: "Version history",              desc: "Every save is recorded. Re-open any past prescription to see changes.",                color: "#f59e0b", action: null },
                { icon: Printer,    title: "Print prescription (A5 / A4)",desc: "Clinic logo, doctor name, professional format — Save & Print to generate instantly.",  color: "#ec4899", action: null },
                { icon: FileText,   title: "PDF export",                   desc: "Use Save & Print — browser print dialog lets you save as PDF for WhatsApp or records.", color: "#8b5cf6", action: null },
                { icon: BellRing,   title: "Follow-up date & reminder",   desc: "Set follow-up date in the form — shown on printed prescription.",                      color: "#ef4444", action: null },
                { icon: Pill,       title: "Pharmacy auto-link",           desc: "Scan patient ID to load today's prescription directly for dispensing.",                color: "#14b8a6", action: null },
                { icon: Eye,        title: "Patient visit history",        desc: "All past prescriptions listed in the table — click any row to view or edit.",          color: "#f97316", action: null },
                { icon: UserCheck,  title: "Doctor-only edit access",      desc: "Permissions controlled per user role — only authorised doctors can edit.",             color: "#0284c7", action: null },
                { icon: QrCode,     title: "QR code on prescription",      desc: "Visit ID barcode printed on every prescription — scan to look up instantly.",         color: "#22c55e", action: null },
              ].map(({ icon: Icon, title, desc, color }) => (
                <div key={title} className="flex items-start gap-3 rounded-xl border border-border/60 bg-card p-3.5 hover:shadow-sm transition-shadow"
                  style={{ borderLeftColor: color, borderLeftWidth: "3px" }}>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl mt-0.5"
                    style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
                    <Icon className="h-4 w-4" style={{ color }} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold leading-tight">{title}</p>
                    <p className="text-[10px] text-muted-foreground leading-snug mt-0.5">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Divider ── */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-border" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Prescription records</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          {/* ── Filters ── */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2"><Filter className="h-4 w-4" /> Filters</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-4">
              <div className="space-y-1">
                <Label className="text-xs">From date</Label>
                <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-40" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">To date</Label>
                <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-40" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Doctor</Label>
                <Select value={doctorFilter} onValueChange={setDoctorFilter}>
                  <SelectTrigger className="w-48"><SelectValue placeholder="All doctors" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All doctors</SelectItem>
                    {doctorsList.map((d) => (
                      <SelectItem key={d.id} value={d.name || ""}>
                        {d.specialization ? `${d.name} (${(d.specialization as string).trim()})` : d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* ── By-doctor breakdown ── */}
          {Array.isArray(stats?.byDoctor) && stats.byDoctor.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {stats.byDoctor.map((item: { doctorName: string; count: number }) => (
                <Badge key={item.doctorName} variant="secondary" className="text-xs cursor-pointer hover:bg-violet-100 dark:hover:bg-violet-900"
                  onClick={() => setDoctorFilter(item.doctorName)}>
                  <Stethoscope className="h-3 w-3 mr-1" />{item.doctorName}: {item.count}
                </Badge>
              ))}
            </div>
          )}

          {/* ── Prescription table ── */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 p-4 pb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-sm font-semibold">Prescriptions</CardTitle>
                <Badge variant="secondary" className="text-[10px]">{visitsTotal}</Badge>
                {canDelete && selectedVisitIds.size > 0 && (
                  <Button variant="destructive" size="sm" className="h-8 gap-1"
                    onClick={() => setDeleteConfirm({ open: true, ids: Array.from(selectedVisitIds) })}
                    data-testid="button-delete-selected-prescriptions">
                    <Trash2 className="h-3.5 w-3.5" /> Delete ({selectedVisitIds.size})
                  </Button>
                )}
              </div>
              <div className="w-64">
                <SearchInputWithBarcode
                  placeholder="Search / Scan visit or patient"
                  className="h-8 text-sm"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onSearch={handlePrescriptionBarcodeSearch}
                  data-testid="input-search-prescriptions"
                />
              </div>
            </CardHeader>
            <CardContent>
              {visitsLoading ? (
                <div className="text-sm text-muted-foreground py-8 text-center">Loading...</div>
              ) : visits.length === 0 ? (
                <div className="text-sm text-muted-foreground py-8 text-center">No prescriptions in the selected range.</div>
              ) : (
                <DataTable columns={columns} data={visits} onRowClick={(row) => setViewVisit(row)}
                  selectedIds={selectedVisitIds} onSelectionChange={setSelectedVisitIds} />
              )}
            </CardContent>
          </Card>
        </div>

        {visitsTotal > 0 && (
          <div className="shrink-0 bg-background px-4 py-3">
            <TablePagination page={page} pageSize={pageSize} total={visitsTotal} onPageChange={setPage}
              onPageSizeChange={(v) => { setPageSize(v); setPage(1); }} fixedAtBottom />
          </div>
        )}
      </div>

      {/* ── View prescription dialog ── */}
      <Dialog open={!!viewVisit} onOpenChange={(open) => { if (!open) setViewVisit(null); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-3xl max-h-[90vh] overflow-y-auto p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>Prescription — {viewVisit?.visitId}</DialogTitle>
            <DialogDescription>{viewVisit && `${viewVisit.patientName || ""} · ${viewVisit.doctorName || ""}`}</DialogDescription>
          </DialogHeader>
          {viewVisit && (() => {
            const { lines, notes, chiefComplaint, history, examFindings, investigations, advice, followUpDate } = parsePrescriptionJson(viewVisit.prescription);
            const patient = patients.find((p) => p.id === viewVisit.patientId);
            const dateStr = viewVisit.visitDate ? new Date(viewVisit.visitDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0];
            const barcodeVal = (viewVisit.visitId || "").replace(/[^A-Za-z0-9\-]/g, "");
            return (
              <div>
                <div className="bg-card border-b px-6 pt-6 pb-4 text-center">
                  {settings?.logo && <img src={settings.logo} alt="Logo" className="h-12 object-contain mx-auto mb-2" />}
                  <h2 className="text-xl font-black tracking-wider uppercase text-violet-600 dark:text-violet-400">{settings?.clinicName || "Clinic"}</h2>
                  <div className="text-[11px] text-muted-foreground mt-1.5">
                    {settings?.address && <p>{settings.address}</p>}
                    <p>{[settings?.phone, settings?.email].filter(Boolean).join(", ")}</p>
                  </div>
                </div>
                <div className="px-6 py-5 space-y-4">
                  <div className="flex items-start justify-between gap-6 flex-wrap">
                    <div className="space-y-1">
                      <p className="text-sm"><span className="text-violet-600 dark:text-violet-400 font-bold text-[11px] uppercase tracking-wide">Visit #:</span> <span className="font-bold font-mono">{viewVisit.visitId || "-"}</span></p>
                      <p className="text-sm"><span className="text-violet-600 dark:text-violet-400 font-bold text-[11px] uppercase tracking-wide">Date:</span> <span className="font-semibold">{new Date(dateStr).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</span></p>
                      <p className="text-sm text-muted-foreground">Dr: <span className="font-semibold text-foreground">{viewVisit.doctorName || "-"}</span></p>
                    </div>
                    {barcodeVal && (
                      <div className="text-right shrink-0">
                        <div style={{ fontFamily: "'Libre Barcode 128', monospace", fontSize: 40, letterSpacing: 2, lineHeight: 1 }}>{barcodeVal}</div>
                        <p className="text-[10px] font-mono mt-0.5 text-muted-foreground">{barcodeVal}</p>
                      </div>
                    )}
                  </div>
                  <div className="flex items-start justify-between gap-8 flex-wrap">
                    <div>
                      <p className="text-xs font-bold text-violet-600 dark:text-violet-400 mb-1">PATIENT</p>
                      <p className="font-bold text-sm">{viewVisit.patientName || patient?.name || "-"}</p>
                      {patient?.patientId && <p className="text-xs text-muted-foreground">ID: {patient.patientId}</p>}
                      {patient?.gender && <p className="text-xs text-muted-foreground">{patient.gender}{patient?.age != null ? `, Age ${patient.age}` : ""}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-violet-600 dark:text-violet-400 mb-1">DOCTOR</p>
                      <p className="font-bold text-sm">{viewVisit.doctorName || "-"}</p>
                      {getDoctorSpec(viewVisit.doctorName || "").length > 0 && (
                        <p className="text-xs text-muted-foreground">{getDoctorSpec(viewVisit.doctorName || "").join(", ")}</p>
                      )}
                    </div>
                  </div>

                  {/* Clinical details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    {(chiefComplaint || viewVisit.symptoms) && <div><p className="text-[10px] font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wide mb-0.5">Chief Complaint</p><p>{chiefComplaint || viewVisit.symptoms}</p></div>}
                    {history && <div><p className="text-[10px] font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wide mb-0.5">History</p><p>{history}</p></div>}
                    {examFindings && <div><p className="text-[10px] font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wide mb-0.5">Examination</p><p>{examFindings}</p></div>}
                    {(viewVisit.diagnosis) && <div><p className="text-[10px] font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wide mb-0.5">Diagnosis</p><p className="font-semibold">{viewVisit.diagnosis}</p></div>}
                    {investigations && <div><p className="text-[10px] font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wide mb-0.5">Investigations</p><p>{investigations}</p></div>}
                    {advice && <div><p className="text-[10px] font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wide mb-0.5">Advice</p><p>{advice}</p></div>}
                    {followUpDate && <div><p className="text-[10px] font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wide mb-0.5">Follow-up</p><p>{followUpDate}</p></div>}
                  </div>

                  {/* Medicine table */}
                  {lines.length > 0 && (
                    <div className="rounded-md overflow-hidden border">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-violet-600 dark:bg-violet-700 text-white">
                            <th className="text-center py-2 px-3 text-[10px] uppercase tracking-widest font-bold w-10">#</th>
                            <th className="text-left py-2 px-3 text-[10px] uppercase tracking-widest font-bold">Medicine</th>
                            <th className="text-left py-2 px-3 text-[10px] uppercase tracking-widest font-bold w-20">Dosage</th>
                            <th className="text-left py-2 px-3 text-[10px] uppercase tracking-widest font-bold w-24">Frequency</th>
                            <th className="text-left py-2 px-3 text-[10px] uppercase tracking-widest font-bold w-20">Duration</th>
                            <th className="text-left py-2 px-3 text-[10px] uppercase tracking-widest font-bold">Instructions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {lines.map((line, i) => (
                            <tr key={i} className="border-b border-border/40 last:border-b-0">
                              <td className="py-2 px-3 text-center font-bold tabular-nums text-xs">{i + 1}</td>
                              <td className="py-2 px-3 font-medium">{line.name || "-"}</td>
                              <td className="py-2 px-3 text-muted-foreground">{line.dosage || "-"}</td>
                              <td className="py-2 px-3 text-muted-foreground">{line.frequency || "-"}</td>
                              <td className="py-2 px-3 text-muted-foreground">{line.duration || "-"}</td>
                              <td className="py-2 px-3 text-muted-foreground">{line.instructions || "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {notes && <div><p className="text-[10px] font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wide mb-1">Notes</p><p className="text-sm">{notes}</p></div>}
                  <div className="text-center pt-4 pb-2 border-t">
                    <p className="text-xs font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wider">Thank you for choosing {settings?.clinicName || "our clinic"}!</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 px-6 pb-5">
                  <Button variant="outline" onClick={() => setViewVisit(null)}>Close</Button>
                  {canEdit && (
                    <Button onClick={() => openEdit(viewVisit)} className="bg-violet-600 hover:bg-violet-700">
                      <Pencil className="h-4 w-4 mr-1.5" /> Edit
                    </Button>
                  )}
                  {canView && (
                    <Button onClick={() => { handlePrint(viewVisit); setViewVisit(null); }} variant="secondary">
                      <Printer className="h-4 w-4 mr-1.5" /> Print
                    </Button>
                  )}
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteConfirm.open}
        onOpenChange={(open) => setDeleteConfirm((c) => ({ ...c, open }))}
        title="Delete prescriptions"
        description={deleteConfirm.ids.length === 1
          ? "Are you sure you want to delete this prescription? This cannot be undone."
          : `Delete ${deleteConfirm.ids.length} prescriptions? This cannot be undone.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="destructive"
        onConfirm={() => { if (deleteConfirm.ids.length > 0) bulkDeleteVisitsMutation.mutate(deleteConfirm.ids); }}
      />
    </div>
  );
}
