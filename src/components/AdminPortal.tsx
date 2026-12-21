import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Download,
  Lock,
  LogOut,
  MessageSquare,
  Package as PackageIcon,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Stethoscope,
  Trash2,
} from "lucide-react";
import ClinicImage from "./ClinicImage";
import type {
  AdminStatus,
  Appointment,
  AppointmentStatus,
  ClinicSettings,
  DashboardData,
  Enquiry,
  Package,
  Service,
} from "../types";

const ADMIN_HERO_IMG = "/src/assets/images/hero_physio_clinic_1797856438428.jpg";

type AdminTab = "appointments" | "services" | "packages" | "enquiries" | "settings";

interface AdminPortalProps {
  token: string | null;
  onTokenChange: (token: string | null) => void;
  onBackToSite: () => void;
}

const STATUS_OPTIONS: AppointmentStatus[] = [
  "Pending",
  "Confirmed",
  "Completed",
  "Cancelled",
];

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function statusTextClass(status: AppointmentStatus): string {
  switch (status) {
    case "Confirmed":
      return "text-[#087f78] font-semibold";
    case "Completed":
      return "text-[#102b35] font-semibold";
    case "Cancelled":
      return "text-[#b42318] font-semibold";
    default:
      return "text-[#b45309] font-semibold";
  }
}

function formatDateTime(value: string): string {
  if (!value) return "";
  return value.replace("T", " ").slice(0, 16);
}

// Neutralize spreadsheet formula prefixes and apply RFC-4180 CSV quoting
function csvCell(value: unknown): string {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [
    headers.map(csvCell).join(","),
    ...rows.map((row) => row.map(csvCell).join(",")),
  ];
  const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function todayDateStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function AdminPortal({
  token,
  onTokenChange,
  onBackToSite,
}: AdminPortalProps) {
  const [adminStatus, setAdminStatus] = useState<AdminStatus | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(true);

  // Auth form state
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState("");

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>("appointments");
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Filters & search
  const [statusFilter, setStatusFilter] = useState<"All" | AppointmentStatus>("All");
  const [appointmentSearch, setAppointmentSearch] = useState("");
  const [enquirySearch, setEnquirySearch] = useState("");

  // Inline confirmation IDs
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: "appointment" | "service" | "package" | "enquiry";
    id: number;
  } | null>(null);

  // Editable drafts
  const [serviceDrafts, setServiceDrafts] = useState<Record<number, Service>>({});
  const [packageDrafts, setPackageDrafts] = useState<Record<number, Package>>({});

  // New item forms
  const [showNewService, setShowNewService] = useState(false);
  const [newService, setNewService] = useState({
    name: "",
    description: "",
    price: "",
    duration: "30 minutes",
  });

  const [showNewPackage, setShowNewPackage] = useState(false);
  const [newPackage, setNewPackage] = useState({
    name: "",
    description: "",
    price: "",
  });

  // Clinic settings draft
  const [clinicDraft, setClinicDraft] = useState<ClinicSettings>({
    name: "Harsha Clinic",
    phone: "",
    email: "",
    address: "",
    hours: "Monday – Saturday · 9:00 AM to 7:00 PM",
  });
  const [savingClinic, setSavingClinic] = useState(false);

  // Password management state
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [confirmNextPassword, setConfirmNextPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  // Hash generator helper (when Admin Secrets override DB password)
  const [hashInput, setHashInput] = useState("");
  const [generatedHash, setGeneratedHash] = useState("");
  const [generatingHash, setGeneratingHash] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);

  const flashNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev && prev.text === text ? null : prev));
    }, 4000);
  }, []);

  const fetchAdminStatus = useCallback(async () => {
    setCheckingStatus(true);
    try {
      const res = await fetch("/api/admin/status");
      if (res.ok) {
        const data = (await res.json()) as AdminStatus;
        setAdminStatus(data);
      }
    } catch {
      setAuthError("Unable to reach the server. Please refresh.");
    } finally {
      setCheckingStatus(false);
    }
  }, []);

  useEffect(() => {
    fetchAdminStatus();
  }, [fetchAdminStatus]);

  const apiRequest = useCallback(
    async <T,>(url: string, options: RequestInit = {}): Promise<T> => {
      const response = await fetch(url, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(options.headers || {}),
        },
      });

      const data = (await response.json()) as T & { error?: string };

      if (response.status === 401) {
        onTokenChange(null);
        setDashboard(null);
        throw new Error("Session expired. Please sign in again.");
      }

      if (!response.ok) {
        throw new Error(data.error || "Request failed.");
      }

      return data;
    },
    [token, onTokenChange]
  );

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setLoadingDashboard(true);
    try {
      const data = await apiRequest<DashboardData>("/api/admin/dashboard");
      setDashboard(data);

      const sDrafts: Record<number, Service> = {};
      data.services.forEach((s) => {
        sDrafts[s.id] = { ...s };
      });
      setServiceDrafts(sDrafts);

      const pDrafts: Record<number, Package> = {};
      data.packages.forEach((p) => {
        pDrafts[p.id] = { ...p };
      });
      setPackageDrafts(pDrafts);

      if (data.clinic) {
        setClinicDraft({
          name: data.clinic.name || "Harsha Clinic",
          phone: data.clinic.phone || "",
          email: data.clinic.email || "",
          address: data.clinic.address || "",
          hours: data.clinic.hours || "",
        });
      }
    } catch (error) {
      flashNotice(
        "error",
        error instanceof Error ? error.message : "Failed to load dashboard."
      );
    } finally {
      setLoadingDashboard(false);
    }
  }, [token, apiRequest, flashNotice]);

  useEffect(() => {
    if (token) {
      loadDashboard();
    }
  }, [token, loadDashboard]);

  async function handleSetupSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");

    if (password.length < 8) {
      setAuthError("Choose a password with at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setAuthError("Passwords do not match.");
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch("/api/admin/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });

      const result = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !result.token) {
        throw new Error(result.error || "Could not complete admin setup.");
      }

      setPassword("");
      setConfirmPassword("");
      setAdminStatus({ needsSetup: false, usesEnvConfig: false });
      onTokenChange(result.token);
      flashNotice("success", "Admin account created and signed in.");
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "Setup failed. Please try again."
      );
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLoginSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    setAuthSubmitting(true);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });

      const result = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !result.token) {
        throw new Error(result.error || "Invalid username or password.");
      }

      setPassword("");
      onTokenChange(result.token);
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "Sign in failed. Please try again."
      );
    } finally {
      setAuthSubmitting(false);
    }
  }

  function handleLogout() {
    onTokenChange(null);
    setDashboard(null);
    setNotice(null);
    setConfirmDelete(null);
  }

  async function handleAppointmentStatusChange(id: number, status: AppointmentStatus) {
    try {
      await apiRequest(`/api/admin/appointments/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setDashboard((prev) =>
        prev
          ? {
              ...prev,
              appointments: prev.appointments.map((item) =>
                item.id === id ? { ...item, status } : item
              ),
            }
          : prev
      );
      flashNotice("success", `Appointment marked as ${status}.`);
    } catch (error) {
      flashNotice(
        "error",
        error instanceof Error ? error.message : "Unable to update status."
      );
    }
  }

  async function handleSaveService(id: number) {
    const draft = serviceDrafts[id];
    if (!draft) return;

    try {
      await apiRequest(`/api/admin/services/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: draft.name,
          description: draft.description || "",
          price: Number(draft.price),
          duration: draft.duration || "",
        }),
      });
      flashNotice("success", "Treatment updated.");
      await loadDashboard();
    } catch (error) {
      flashNotice(
        "error",
        error instanceof Error ? error.message : "Unable to save treatment."
      );
    }
  }

  async function handleCreateService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await apiRequest("/api/admin/services", {
        method: "POST",
        body: JSON.stringify({
          name: newService.name,
          description: newService.description,
          price: Number(newService.price),
          duration: newService.duration,
        }),
      });
      setNewService({ name: "", description: "", price: "", duration: "30 minutes" });
      setShowNewService(false);
      flashNotice("success", "New treatment added.");
      await loadDashboard();
    } catch (error) {
      flashNotice(
        "error",
        error instanceof Error ? error.message : "Unable to add treatment."
      );
    }
  }

  async function handleSavePackage(id: number) {
    const draft = packageDrafts[id];
    if (!draft) return;

    try {
      await apiRequest(`/api/admin/packages/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: draft.name,
          description: draft.description || "",
          price: Number(draft.price),
        }),
      });
      flashNotice("success", "Package updated.");
      await loadDashboard();
    } catch (error) {
      flashNotice(
        "error",
        error instanceof Error ? error.message : "Unable to save package."
      );
    }
  }

  async function handleCreatePackage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await apiRequest("/api/admin/packages", {
        method: "POST",
        body: JSON.stringify({
          name: newPackage.name,
          description: newPackage.description,
          price: Number(newPackage.price),
        }),
      });
      setNewPackage({ name: "", description: "", price: "" });
      setShowNewPackage(false);
      flashNotice("success", "New package added.");
      await loadDashboard();
    } catch (error) {
      flashNotice(
        "error",
        error instanceof Error ? error.message : "Unable to add package."
      );
    }
  }

  async function executeDelete() {
    if (!confirmDelete) return;
    const { kind, id } = confirmDelete;
    const endpointMap = {
      appointment: `/api/admin/appointments/${id}`,
      service: `/api/admin/services/${id}`,
      package: `/api/admin/packages/${id}`,
      enquiry: `/api/admin/enquiries/${id}`,
    };

    try {
      await apiRequest(endpointMap[kind], { method: "DELETE" });
      setConfirmDelete(null);
      flashNotice("success", `Deleted ${kind}.`);
      await loadDashboard();
    } catch (error) {
      flashNotice(
        "error",
        error instanceof Error ? error.message : "Unable to delete item."
      );
    }
  }

  const filteredAppointments = useMemo<Appointment[]>(() => {
    const items = dashboard?.appointments || [];
    const query = appointmentSearch.trim().toLowerCase();
    return items.filter((item) => {
      const matchesStatus = statusFilter === "All" || item.status === statusFilter;
      if (!matchesStatus) return false;
      if (!query) return true;
      return (
        item.name.toLowerCase().includes(query) ||
        item.phone.toLowerCase().includes(query) ||
        item.service.toLowerCase().includes(query) ||
        item.appointment_date.includes(query)
      );
    });
  }, [dashboard, statusFilter, appointmentSearch]);

  const filteredEnquiries = useMemo<Enquiry[]>(() => {
    const items = dashboard?.enquiries || [];
    const query = enquirySearch.trim().toLowerCase();
    if (!query) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        item.phone.toLowerCase().includes(query) ||
        (item.email || "").toLowerCase().includes(query) ||
        item.message.toLowerCase().includes(query)
    );
  }, [dashboard, enquirySearch]);

  const pendingCount = useMemo(
    () => (dashboard?.appointments || []).filter((a) => a.status === "Pending").length,
    [dashboard]
  );
  const confirmedCount = useMemo(
    () => (dashboard?.appointments || []).filter((a) => a.status === "Confirmed").length,
    [dashboard]
  );

  // Unauthenticated view (First-run claim OR Sign in)
  if (!token) {
    const needsSetup = Boolean(adminStatus?.needsSetup);
    return (
      <div className="min-h-screen bg-[#edf4f2] flex flex-col justify-between">
        <header className="bg-[#fcfdfd]/95 backdrop-blur-md border-b border-[#e1ece9]">
          <div className="max-w-6xl mx-auto px-6 h-[72px] flex items-center justify-between gap-6">
            <button
              type="button"
              onClick={onBackToSite}
              className="font-display text-lg font-extrabold tracking-tight text-[#0c232c] whitespace-nowrap shrink-0 cursor-pointer"
            >
              HARSHA <span className="text-[#066f69]">CLINIC</span>
            </button>
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4d6168] hover:text-[#0c232c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to website</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-6 py-12 md:py-16">
          <div className="w-full max-w-4xl bg-white rounded-2xl border border-[#d4e2df] shadow-xl shadow-[#0c232c]/[0.06] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Editorial clinic panel (desktop) */}
            <div className="hidden lg:block lg:col-span-5 relative bg-[#0c232c]">
              <ClinicImage
                src={ADMIN_HERO_IMG}
                alt="Harsha Clinic sunlit physiotherapy interior"
                loading="eager"
                className="w-full h-full object-cover"
                fallbackTitle="Harsha Clinic"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(to top, rgba(12,35,44,0.92) 0%, rgba(12,35,44,0.35) 55%, rgba(12,35,44,0.2) 100%)",
                }}
              />
              <div className="absolute bottom-8 left-7 right-7 text-white">
                <p className="text-xs font-medium text-[#89e0d2] mb-2">
                  Clinic Workspace
                </p>
                <p className="font-display font-bold text-xl leading-snug mb-2">
                  Manage bookings, schedules, and treatments in one calm console.
                </p>
                <p className="text-xs text-[#c7d7da] leading-relaxed">
                  Changes to treatments, packages, and clinic hours appear live on the patient site.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 p-8 md:p-11 flex flex-col justify-center">
              <div className="w-10 h-10 rounded-xl bg-[#edf4f2] text-[#066f69] flex items-center justify-center mb-5">
                <Lock className="w-5 h-5" />
              </div>

            {checkingStatus ? (
              <div className="space-y-3 animate-pulse">
                <div className="h-6 w-48 bg-[#e6efed] rounded" />
                <div className="h-4 w-full bg-[#eef5f4] rounded" />
                <div className="h-10 w-full bg-[#eef5f4] rounded mt-6" />
              </div>
            ) : needsSetup ? (
              <>
                <h1 className="font-display font-bold text-2xl text-[#0c232c] mb-2">
                  Set Up Clinic Admin
                </h1>
                <p className="text-sm text-[#53656c] leading-relaxed mb-6">
                  Create your administrator account to manage appointments,
                  treatments, pricing, packages, and enquiries. This setup locks
                  automatically once saved.
                </p>

                <form onSubmit={handleSetupSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="setup-username" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                      Admin username
                    </label>
                    <input
                      id="setup-username"
                      required
                      minLength={3}
                      maxLength={100}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15"
                    />
                  </div>
                  <div>
                    <label htmlFor="setup-password" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                      New password (min 8 characters)
                    </label>
                    <input
                      id="setup-password"
                      type="password"
                      required
                      minLength={8}
                      maxLength={200}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15"
                    />
                  </div>
                  <div>
                    <label htmlFor="setup-confirm" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                      Confirm password
                    </label>
                    <input
                      id="setup-confirm"
                      type="password"
                      required
                      minLength={8}
                      maxLength={200}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15"
                    />
                  </div>

                  {authError && (
                    <p role="alert" className="text-sm text-[#b42318] bg-[#fdf3f2] border border-[#f2cfcb] rounded-lg px-3.5 py-2.5">
                      {authError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full py-3 rounded-lg bg-[#066f69] hover:bg-[#045651] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {authSubmitting ? "Saving account..." : "Create Admin Account"}
                  </button>
                </form>
              </>
            ) : (
              <>
                <h1 className="font-display font-bold text-2xl text-[#0c232c] mb-2">
                  Staff Admin Sign In
                </h1>
                <p className="text-sm text-[#53656c] leading-relaxed mb-6">
                  This login is for clinic staff only. Patients can book appointments
                  directly on the website without signing in.
                </p>

                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="login-username" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                      Username
                    </label>
                    <input
                      id="login-username"
                      required
                      maxLength={100}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      autoComplete="username"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15"
                    />
                  </div>
                  <div>
                    <label htmlFor="login-password" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                      Password
                    </label>
                    <input
                      id="login-password"
                      type="password"
                      required
                      maxLength={200}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15"
                    />
                  </div>

                  {authError && (
                    <p role="alert" className="text-sm text-[#b42318] bg-[#fdf3f2] border border-[#f2cfcb] rounded-lg px-3.5 py-2.5">
                      {authError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full py-3 rounded-lg bg-[#066f69] hover:bg-[#045651] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {authSubmitting ? "Signing in..." : "Sign In"}
                  </button>
                </form>

                <div className="mt-6 pt-5 border-t border-[#e6efed] text-center">
                  <button
                    type="button"
                    onClick={onBackToSite}
                    className="text-sm font-semibold text-[#066f69] hover:text-[#045651] cursor-pointer"
                  >
                    Go to patient booking page
                  </button>
                </div>
              </>
            )}
            </div>
          </div>
        </main>

        <footer className="py-6 text-center text-xs text-[#697b81]">
          Harsha Clinic Administration Console
        </footer>
      </div>
    );
  }

  async function handleSaveClinic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingClinic(true);
    try {
      const result = await apiRequest<{ success: boolean; clinic: ClinicSettings }>(
        "/api/admin/clinic",
        {
          method: "PUT",
          body: JSON.stringify(clinicDraft),
        }
      );
      setClinicDraft(result.clinic);
      setDashboard((prev) => (prev ? { ...prev, clinic: result.clinic } : prev));
      flashNotice("success", "Clinic information updated on the website.");
    } catch (error) {
      flashNotice(
        "error",
        error instanceof Error ? error.message : "Unable to update clinic details."
      );
    } finally {
      setSavingClinic(false);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (nextPassword.length < 8) {
      flashNotice("error", "New password must be at least 8 characters.");
      return;
    }
    if (nextPassword !== confirmNextPassword) {
      flashNotice("error", "New passwords do not match.");
      return;
    }
    setChangingPassword(true);
    try {
      const result = await apiRequest<{ message?: string }>("/api/admin/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword: nextPassword }),
      });
      setCurrentPassword("");
      setNextPassword("");
      setConfirmNextPassword("");
      flashNotice("success", result.message || "Admin password updated.");
    } catch (error) {
      flashNotice(
        "error",
        error instanceof Error ? error.message : "Unable to update password."
      );
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleGenerateHash(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (hashInput.length < 8) {
      flashNotice("error", "Enter at least 8 characters to generate a hash.");
      return;
    }
    setGeneratingHash(true);
    setCopiedHash(false);
    try {
      const result = await apiRequest<{ hash: string }>("/api/admin/hash-password", {
        method: "POST",
        body: JSON.stringify({ password: hashInput }),
      });
      setGeneratedHash(result.hash);
      setHashInput("");
      flashNotice("success", "Bcrypt hash generated. Copy it into ADMIN_PASSWORD_HASH.");
    } catch (error) {
      flashNotice(
        "error",
        error instanceof Error ? error.message : "Unable to generate hash."
      );
    } finally {
      setGeneratingHash(false);
    }
  }

  async function handleCopyHash() {
    if (!generatedHash) return;
    try {
      await navigator.clipboard.writeText(generatedHash);
      setCopiedHash(true);
      window.setTimeout(() => setCopiedHash(false), 2500);
    } catch {
      flashNotice("error", "Could not copy automatically. Please select and copy manually.");
    }
  }

  function handleExportAppointmentsCsv() {
    if (filteredAppointments.length === 0) {
      flashNotice("error", "No appointments to export in the current view.");
      return;
    }
    downloadCsv(
      `harsha-clinic-appointments-${todayDateStamp()}.csv`,
      ["ID", "Patient Name", "Phone", "Email", "Treatment", "Date", "Time", "Status", "Notes", "Submitted At"],
      filteredAppointments.map((a) => [
        a.id,
        a.name,
        a.phone,
        a.email || "",
        a.service,
        a.appointment_date,
        a.appointment_time,
        a.status,
        a.message || "",
        a.created_at,
      ])
    );
    flashNotice("success", `Exported ${filteredAppointments.length} appointment(s) to CSV.`);
  }

  function handleExportEnquiriesCsv() {
    if (filteredEnquiries.length === 0) {
      flashNotice("error", "No enquiries to export in the current view.");
      return;
    }
    downloadCsv(
      `harsha-clinic-enquiries-${todayDateStamp()}.csv`,
      ["ID", "Name", "Phone", "Email", "Message", "Received At"],
      filteredEnquiries.map((e) => [
        e.id,
        e.name,
        e.phone,
        e.email || "",
        e.message,
        e.created_at,
      ])
    );
    flashNotice("success", `Exported ${filteredEnquiries.length} enquiry(s) to CSV.`);
  }

  function handlePrintSummary() {
    window.print();
  }

  const navItems: Array<{
    id: AdminTab;
    label: string;
    count?: number;
    icon: typeof Calendar;
  }> = [
    {
      id: "appointments",
      label: "Appointments",
      count: dashboard?.appointments.length || 0,
      icon: Calendar,
    },
    {
      id: "services",
      label: "Treatments",
      count: dashboard?.services.length || 0,
      icon: Stethoscope,
    },
    {
      id: "packages",
      label: "Packages",
      count: dashboard?.packages.length || 0,
      icon: PackageIcon,
    },
    {
      id: "enquiries",
      label: "Enquiries",
      count: dashboard?.enquiries.length || 0,
      icon: MessageSquare,
    },
    {
      id: "settings",
      label: "Settings",
      icon: Settings,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f4f8f7] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex print:hidden lg:flex-col lg:w-64 lg:shrink-0 bg-[#0c232c] text-white border-r border-[#0c232c] sticky top-0 h-screen">
        <div className="px-6 py-6 border-b border-white/10">
          <p className="font-display font-extrabold text-lg tracking-tight">
            HARSHA <span className="text-[#89e0d2]">CLINIC</span>
          </p>
          <p className="text-xs text-[#9eb2b6] mt-1">
            Signed in as {dashboard?.username || username}
          </p>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setConfirmDelete(null);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[#066f69] text-white"
                    : "text-[#c7d7da] hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === "number" && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? "text-white/90" : "text-[#8ea5aa]"
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-3 py-4 border-t border-white/10 space-y-1">
          <button
            type="button"
            onClick={onBackToSite}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm text-[#c7d7da] hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>View Clinic Website</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm text-[#f4b3ae] hover:bg-white/5 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="print:hidden bg-white border-b border-[#e2ecea] px-6 h-[68px] flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display font-extrabold text-base text-[#0c232c] whitespace-nowrap">
              HARSHA <span className="text-[#066f69]">ADMIN</span>
            </span>
            <span className="hidden lg:inline text-sm text-[#53656c]">
              Clinic Administration <span className="mx-1.5 text-[#b9c8cb]">/</span>{" "}
              <span className="font-semibold text-[#0c232c] capitalize">
                {activeTab}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loadingDashboard}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d5e3e1] text-xs font-semibold text-[#0c232c] hover:bg-[#f1f8f7] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDashboard ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onBackToSite}
              className="lg:hidden px-3.5 py-2 rounded-lg border border-[#d5e3e1] text-xs font-semibold text-[#0c232c] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Site
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="lg:hidden px-3.5 py-2 rounded-lg bg-[#0c232c] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Mobile Tab Strip */}
        <div className="lg:hidden print:hidden bg-white border-b border-[#e2ecea] px-4 py-2 flex gap-1.5 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setConfirmDelete(null);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id
                  ? "bg-[#066f69] text-white"
                  : "bg-[#f1f8f7] text-[#53656c]"
              }`}
            >
              {typeof item.count === "number" ? `${item.label} (${item.count})` : item.label}
            </button>
          ))}
        </div>

        <main className="flex-1 p-6 md:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* Notice Banner */}
          {notice && (
            <div
              role="status"
              className={`print:hidden flex items-center justify-between gap-3 px-4 py-3 rounded-lg text-sm font-medium border ${
                notice.type === "success"
                  ? "bg-[#edf7f5] border-[#bce0d9] text-[#065752]"
                  : "bg-[#fdf3f2] border-[#f2cfcb] text-[#b42318]"
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-xs underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Metrics Overview Strip (real DB counts) */}
          <div className="print:hidden grid grid-cols-2 lg:grid-cols-4 bg-white rounded-xl border border-[#dce7e5] divide-y lg:divide-y-0 divide-x divide-[#e6efed]">
            <div className="p-5">
              <p className="text-xs font-medium text-[#53656c]">Total Appointments</p>
              <p className="font-display font-bold text-2xl text-[#0c232c] tabular-nums mt-1">
                {dashboard?.appointments.length ?? 0}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#53656c]">Pending Review</p>
              <p className="font-display font-bold text-2xl text-[#b45309] tabular-nums mt-1">
                {pendingCount}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#53656c]">Confirmed</p>
              <p className="font-display font-bold text-2xl text-[#066f69] tabular-nums mt-1">
                {confirmedCount}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#53656c]">Open Enquiries</p>
              <p className="font-display font-bold text-2xl text-[#0c232c] tabular-nums mt-1">
                {dashboard?.enquiries.length ?? 0}
              </p>
            </div>
          </div>

          {/* APPOINTMENTS TAB */}
          {activeTab === "appointments" && (
            <section className="bg-white rounded-xl border border-[#dce7e5] print:border-0 overflow-hidden">
              {/* Print-only Clinic Summary Header */}
              <div className="hidden print:block pb-5 mb-5 border-b border-[#0c232c]">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h1 className="font-display font-bold text-2xl text-[#0c232c]">
                      {dashboard?.clinic?.name || "Harsha Clinic"}
                    </h1>
                    <p className="text-xs text-[#53656c] mt-1">
                      Appointment Schedule Summary · Status: {statusFilter}
                      {appointmentSearch.trim() ? ` · Search: "${appointmentSearch.trim()}"` : ""}
                    </p>
                  </div>
                  <div className="text-right text-xs text-[#53656c] tabular-nums">
                    <p>Printed: {todayDateStamp()}</p>
                    <p>Total Listed: {filteredAppointments.length}</p>
                  </div>
                </div>
                {(dashboard?.clinic?.phone || dashboard?.clinic?.address || dashboard?.clinic?.hours) && (
                  <p className="text-xs text-[#53656c] mt-2">
                    {[dashboard?.clinic?.address, dashboard?.clinic?.phone, dashboard?.clinic?.hours]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>

              <div className="print:hidden p-5 md:p-6 border-b border-[#e6efed] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#0c232c]">
                    Patient Appointments
                  </h2>
                  <p className="text-xs text-[#53656c] mt-0.5">
                    Update booking status as requests are reviewed and confirmed.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative flex-1 sm:flex-none">
                    <Search className="w-4 h-4 text-[#7c8f95] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={appointmentSearch}
                      onChange={(e) => setAppointmentSearch(e.target.value)}
                      placeholder="Search patient, phone, service..."
                      className="pl-9 pr-3.5 py-2 rounded-lg border border-[#d5e3e1] text-sm w-full sm:w-56 focus:outline-none focus:border-[#066f69]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleExportAppointmentsCsv}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d5e3e1] text-xs font-semibold text-[#0c232c] hover:bg-[#f1f8f7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintSummary}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0c232c] hover:bg-[#193d4a] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Summary</span>
                  </button>
                </div>
              </div>

              <div className="print:hidden px-5 md:px-6 py-3 bg-[#f9fcfb] border-b border-[#e6efed] flex items-center gap-1.5 overflow-x-auto">
                {(["All", ...STATUS_OPTIONS] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      statusFilter === status
                        ? "bg-white text-[#0c232c] border border-[#cde0dd] font-semibold"
                        : "text-[#53656c] hover:text-[#0c232c]"
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto">
                {loadingDashboard && !dashboard ? (
                  <div className="p-8 text-sm text-[#53656c]">Loading appointments...</div>
                ) : filteredAppointments.length === 0 ? (
                  <div className="p-12 text-center">
                    <p className="text-sm font-medium text-[#0c232c]">
                      No appointments match this view.
                    </p>
                    <p className="text-xs text-[#53656c] mt-1">
                      Patient requests submitted from the public booking form will appear here.
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse min-w-[760px]">
                    <thead>
                      <tr className="border-b border-[#e6efed] text-xs font-semibold text-[#53656c]">
                        <th className="py-3 px-6">Patient</th>
                        <th className="py-3 px-4">Phone</th>
                        <th className="py-3 px-4">Treatment</th>
                        <th className="py-3 px-4">Requested Date</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="print:hidden py-3 px-6 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#edf3f2] text-sm">
                      {filteredAppointments.map((apt) => (
                        <tr key={apt.id} className="hover:bg-[#fafdfd] align-top">
                          <td className="py-3.5 px-6">
                            <p className="font-semibold text-[#0c232c]">{apt.name}</p>
                            {apt.email && (
                              <p className="text-xs text-[#53656c] mt-0.5">{apt.email}</p>
                            )}
                            {apt.message && (
                              <p className="text-xs text-[#53656c] mt-1 max-w-xs">
                                {apt.message}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#0c232c] tabular-nums whitespace-nowrap">
                            {apt.phone}
                          </td>
                          <td className="py-3.5 px-4 text-[#0c232c]">{apt.service}</td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#0c232c] tabular-nums whitespace-nowrap">
                            {apt.appointment_date} · {apt.appointment_time}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`hidden print:inline text-xs ${statusTextClass(apt.status)}`}>
                              {apt.status}
                            </span>
                            <select
                              aria-label={`Status for ${apt.name}`}
                              value={apt.status}
                              onChange={(e) =>
                                handleAppointmentStatusChange(
                                  apt.id,
                                  e.target.value as AppointmentStatus
                                )
                              }
                              className={`print:hidden px-2.5 py-1.5 rounded-lg border border-[#d5e3e1] bg-white text-xs cursor-pointer focus:outline-none focus:border-[#066f69] ${statusTextClass(
                                apt.status
                              )}`}
                            >
                              {STATUS_OPTIONS.map((status) => (
                                <option key={status} value={status}>
                                  {status}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="print:hidden py-3.5 px-6 text-right whitespace-nowrap">
                            {confirmDelete?.kind === "appointment" &&
                            confirmDelete.id === apt.id ? (
                              <div className="inline-flex items-center gap-2 text-xs">
                                <button
                                  type="button"
                                  onClick={executeDelete}
                                  className="px-2.5 py-1 rounded bg-[#b42318] text-white font-semibold cursor-pointer"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDelete(null)}
                                  className="text-[#53656c] hover:text-[#0c232c] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Delete appointment for ${apt.name}`}
                                onClick={() =>
                                  setConfirmDelete({ kind: "appointment", id: apt.id })
                                }
                                className="p-1.5 rounded text-[#7c8f95] hover:text-[#b42318] hover:bg-[#fdf3f2] transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          )}

          {/* TREATMENTS TAB */}
          {activeTab === "services" && (
            <section className="bg-white rounded-xl border border-[#dce7e5] overflow-hidden">
              <div className="p-5 md:p-6 border-b border-[#e6efed] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#0c232c]">
                    Treatments &amp; Pricing
                  </h2>
                  <p className="text-xs text-[#53656c] mt-0.5">
                    Changes reflect immediately on the public clinic website and booking form.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewService((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#066f69] hover:bg-[#045651] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showNewService ? "Close Form" : "Add Treatment"}</span>
                </button>
              </div>

              {showNewService && (
                <form
                  onSubmit={handleCreateService}
                  className="p-5 md:p-6 bg-[#f8fbfa] border-b border-[#e6efed] grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-3">
                    <label className="block text-xs font-medium text-[#0c232c] mb-1">
                      Treatment name
                    </label>
                    <input
                      required
                      maxLength={100}
                      value={newService.name}
                      onChange={(e) =>
                        setNewService((s) => ({ ...s, name: e.target.value }))
                      }
                      placeholder="e.g. Knee Rehabilitation"
                      className="w-full px-3 py-2 rounded-lg border border-[#d5e3e1] bg-white text-sm"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <label className="block text-xs font-medium text-[#0c232c] mb-1">
                      Description
                    </label>
                    <input
                      maxLength={500}
                      value={newService.description}
                      onChange={(e) =>
                        setNewService((s) => ({ ...s, description: e.target.value }))
                      }
                      placeholder="Brief treatment description"
                      className="w-full px-3 py-2 rounded-lg border border-[#d5e3e1] bg-white text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-[#0c232c] mb-1">
                      Price (INR)
                    </label>
                    <input
                      required
                      type="number"
                      min={0}
                      max={1000000}
                      value={newService.price}
                      onChange={(e) =>
                        setNewService((s) => ({ ...s, price: e.target.value }))
                      }
                      placeholder="750"
                      className="w-full px-3 py-2 rounded-lg border border-[#d5e3e1] bg-white text-sm tabular-nums"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-[#0c232c] mb-1">
                      Duration
                    </label>
                    <input
                      maxLength={50}
                      value={newService.duration}
                      onChange={(e) =>
                        setNewService((s) => ({ ...s, duration: e.target.value }))
                      }
                      placeholder="45 minutes"
                      className="w-full px-3 py-2 rounded-lg border border-[#d5e3e1] bg-white text-sm"
                    />
                  </div>
                  <div className="md:col-span-1">
                    <button
                      type="submit"
                      className="w-full py-2 rounded-lg bg-[#0c232c] text-white text-xs font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-[#edf3f2]">
                {(dashboard?.services || []).map((service) => {
                  const draft = serviceDrafts[service.id] || service;
                  return (
                    <div
                      key={service.id}
                      className="p-5 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-3 items-end"
                    >
                      <div className="lg:col-span-3">
                        <label className="block text-[11px] font-medium text-[#53656c] mb-1">
                          Name
                        </label>
                        <input
                          value={draft.name}
                          maxLength={100}
                          onChange={(e) =>
                            setServiceDrafts((prev) => ({
                              ...prev,
                              [service.id]: { ...draft, name: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69]"
                        />
                      </div>
                      <div className="lg:col-span-4">
                        <label className="block text-[11px] font-medium text-[#53656c] mb-1">
                          Description
                        </label>
                        <input
                          value={draft.description || ""}
                          maxLength={500}
                          onChange={(e) =>
                            setServiceDrafts((prev) => ({
                              ...prev,
                              [service.id]: { ...draft, description: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69]"
                        />
                      </div>
                      <div className="lg:col-span-1">
                        <label className="block text-[11px] font-medium text-[#53656c] mb-1">
                          Price (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={1000000}
                          value={draft.price}
                          onChange={(e) =>
                            setServiceDrafts((prev) => ({
                              ...prev,
                              [service.id]: { ...draft, price: Number(e.target.value) },
                            }))
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-[#d5e3e1] text-sm tabular-nums text-[#0c232c] focus:outline-none focus:border-[#066f69]"
                        />
                      </div>
                      <div className="lg:col-span-2">
                        <label className="block text-[11px] font-medium text-[#53656c] mb-1">
                          Duration
                        </label>
                        <input
                          value={draft.duration || ""}
                          maxLength={50}
                          onChange={(e) =>
                            setServiceDrafts((prev) => ({
                              ...prev,
                              [service.id]: { ...draft, duration: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69]"
                        />
                      </div>
                      <div className="lg:col-span-2 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveService(service.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#066f69] hover:bg-[#045651] text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                        {confirmDelete?.kind === "service" &&
                        confirmDelete.id === service.id ? (
                          <button
                            type="button"
                            onClick={executeDelete}
                            className="px-2.5 py-2 rounded-lg bg-[#b42318] text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Delete ${service.name}`}
                            onClick={() =>
                              setConfirmDelete({ kind: "service", id: service.id })
                            }
                            className="p-2 rounded-lg text-[#7c8f95] hover:text-[#b42318] hover:bg-[#fdf3f2] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* PACKAGES TAB */}
          {activeTab === "packages" && (
            <section className="bg-white rounded-xl border border-[#dce7e5] overflow-hidden">
              <div className="p-5 md:p-6 border-b border-[#e6efed] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#0c232c]">
                    Treatment Packages
                  </h2>
                  <p className="text-xs text-[#53656c] mt-0.5">
                    Manage multi-session recovery plans and package rates.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewPackage((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#066f69] hover:bg-[#045651] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showNewPackage ? "Close Form" : "Add Package"}</span>
                </button>
              </div>

              {showNewPackage && (
                <form
                  onSubmit={handleCreatePackage}
                  className="p-5 md:p-6 bg-[#f8fbfa] border-b border-[#e6efed] grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-3">
                    <label className="block text-xs font-medium text-[#0c232c] mb-1">
                      Package name
                    </label>
                    <input
                      required
                      maxLength={100}
                      value={newPackage.name}
                      onChange={(e) =>
                        setNewPackage((p) => ({ ...p, name: e.target.value }))
                      }
                      placeholder="e.g. Mobility Maintenance"
                      className="w-full px-3 py-2 rounded-lg border border-[#d5e3e1] bg-white text-sm"
                    />
                  </div>
                  <div className="md:col-span-6">
                    <label className="block text-xs font-medium text-[#0c232c] mb-1">
                      Description
                    </label>
                    <input
                      maxLength={500}
                      value={newPackage.description}
                      onChange={(e) =>
                        setNewPackage((p) => ({ ...p, description: e.target.value }))
                      }
                      placeholder="Sessions included and who this plan suits"
                      className="w-full px-3 py-2 rounded-lg border border-[#d5e3e1] bg-white text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-[#0c232c] mb-1">
                      Price (INR)
                    </label>
                    <input
                      required
                      type="number"
                      min={0}
                      max={1000000}
                      value={newPackage.price}
                      onChange={(e) =>
                        setNewPackage((p) => ({ ...p, price: e.target.value }))
                      }
                      placeholder="4200"
                      className="w-full px-3 py-2 rounded-lg border border-[#d5e3e1] bg-white text-sm tabular-nums"
                    />
                  </div>
                  <div className="md:col-span-1">
                    <button
                      type="submit"
                      className="w-full py-2 rounded-lg bg-[#0c232c] text-white text-xs font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-[#edf3f2]">
                {(dashboard?.packages || []).map((pkg) => {
                  const draft = packageDrafts[pkg.id] || pkg;
                  return (
                    <div
                      key={pkg.id}
                      className="p-5 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-3 items-end"
                    >
                      <div className="lg:col-span-3">
                        <label className="block text-[11px] font-medium text-[#53656c] mb-1">
                          Name
                        </label>
                        <input
                          value={draft.name}
                          maxLength={100}
                          onChange={(e) =>
                            setPackageDrafts((prev) => ({
                              ...prev,
                              [pkg.id]: { ...draft, name: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69]"
                        />
                      </div>
                      <div className="lg:col-span-5">
                        <label className="block text-[11px] font-medium text-[#53656c] mb-1">
                          Description
                        </label>
                        <input
                          value={draft.description || ""}
                          maxLength={500}
                          onChange={(e) =>
                            setPackageDrafts((prev) => ({
                              ...prev,
                              [pkg.id]: { ...draft, description: e.target.value },
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69]"
                        />
                      </div>
                      <div className="lg:col-span-2">
                        <label className="block text-[11px] font-medium text-[#53656c] mb-1">
                          Price ({formatInr(draft.price || 0)})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={1000000}
                          value={draft.price}
                          onChange={(e) =>
                            setPackageDrafts((prev) => ({
                              ...prev,
                              [pkg.id]: { ...draft, price: Number(e.target.value) },
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#d5e3e1] text-sm tabular-nums text-[#0c232c] focus:outline-none focus:border-[#066f69]"
                        />
                      </div>
                      <div className="lg:col-span-2 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleSavePackage(pkg.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#066f69] hover:bg-[#045651] text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                        {confirmDelete?.kind === "package" &&
                        confirmDelete.id === pkg.id ? (
                          <button
                            type="button"
                            onClick={executeDelete}
                            className="px-2.5 py-2 rounded-lg bg-[#b42318] text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Delete ${pkg.name}`}
                            onClick={() =>
                              setConfirmDelete({ kind: "package", id: pkg.id })
                            }
                            className="p-2 rounded-lg text-[#7c8f95] hover:text-[#b42318] hover:bg-[#fdf3f2] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* ENQUIRIES TAB */}
          {activeTab === "enquiries" && (
            <section className="bg-white rounded-xl border border-[#dce7e5] overflow-hidden">
              <div className="p-5 md:p-6 border-b border-[#e6efed] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#0c232c]">
                    Contact Enquiries
                  </h2>
                  <p className="text-xs text-[#53656c] mt-0.5">
                    Questions and package requests submitted through the contact form.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative flex-1 sm:flex-none">
                    <Search className="w-4 h-4 text-[#7c8f95] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={enquirySearch}
                      onChange={(e) => setEnquirySearch(e.target.value)}
                      placeholder="Search enquiries..."
                      className="pl-9 pr-3.5 py-2 rounded-lg border border-[#d5e3e1] text-sm w-full sm:w-56 focus:outline-none focus:border-[#066f69]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleExportEnquiriesCsv}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d5e3e1] text-xs font-semibold text-[#0c232c] hover:bg-[#f1f8f7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                {filteredEnquiries.length === 0 ? (
                  <div className="p-12 text-center">
                    <p className="text-sm font-medium text-[#0c232c]">
                      No enquiries found.
                    </p>
                    <p className="text-xs text-[#53656c] mt-1">
                      Messages sent from the Contact section will appear here.
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse min-w-[680px]">
                    <thead>
                      <tr className="border-b border-[#e6efed] text-xs font-semibold text-[#53656c]">
                        <th className="py-3 px-6">Sender</th>
                        <th className="py-3 px-4">Phone</th>
                        <th className="py-3 px-4">Message</th>
                        <th className="py-3 px-4">Received</th>
                        <th className="py-3 px-6 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#edf3f2] text-sm">
                      {filteredEnquiries.map((item) => (
                        <tr key={item.id} className="hover:bg-[#fafdfd] align-top">
                          <td className="py-3.5 px-6">
                            <p className="font-semibold text-[#0c232c]">{item.name}</p>
                            {item.email && (
                              <p className="text-xs text-[#53656c] mt-0.5">{item.email}</p>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#0c232c] tabular-nums whitespace-nowrap">
                            {item.phone}
                          </td>
                          <td className="py-3.5 px-4 text-[#0c232c] max-w-md leading-relaxed">
                            {item.message}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#53656c] tabular-nums whitespace-nowrap">
                            {formatDateTime(item.created_at)}
                          </td>
                          <td className="py-3.5 px-6 text-right whitespace-nowrap">
                            {confirmDelete?.kind === "enquiry" &&
                            confirmDelete.id === item.id ? (
                              <div className="inline-flex items-center gap-2 text-xs">
                                <button
                                  type="button"
                                  onClick={executeDelete}
                                  className="px-2.5 py-1 rounded bg-[#b42318] text-white font-semibold cursor-pointer"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDelete(null)}
                                  className="text-[#53656c] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Delete enquiry from ${item.name}`}
                                onClick={() =>
                                  setConfirmDelete({ kind: "enquiry", id: item.id })
                                }
                                className="p-1.5 rounded text-[#7c8f95] hover:text-[#b42318] hover:bg-[#fdf3f2] transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          )}
          {/* SETTINGS TAB */}
          {activeTab === "settings" && (
            <div className="space-y-6">
              {/* Clinic Details */}
              <section className="bg-white rounded-xl border border-[#dce7e5] p-6 md:p-7">
                <div className="mb-6">
                  <h2 className="font-display font-bold text-lg text-[#0c232c]">
                    Clinic Information
                  </h2>
                  <p className="text-xs text-[#53656c] mt-0.5">
                    Details saved here appear live across the appointment booking section,
                    contact section, and printed schedules.
                  </p>
                </div>

                <form onSubmit={handleSaveClinic} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="clinic-name" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                        Clinic name <span className="text-[#066f69]">*</span>
                      </label>
                      <input
                        id="clinic-name"
                        required
                        maxLength={100}
                        value={clinicDraft.name}
                        onChange={(e) =>
                          setClinicDraft((prev) => ({ ...prev, name: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15"
                      />
                    </div>
                    <div>
                      <label htmlFor="clinic-phone" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                        Phone number
                      </label>
                      <input
                        id="clinic-phone"
                        maxLength={40}
                        value={clinicDraft.phone}
                        onChange={(e) =>
                          setClinicDraft((prev) => ({ ...prev, phone: e.target.value }))
                        }
                        placeholder="+91 98765 43210"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] tabular-nums focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15"
                      />
                    </div>
                    <div>
                      <label htmlFor="clinic-email" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                        Email address
                      </label>
                      <input
                        id="clinic-email"
                        type="email"
                        maxLength={150}
                        value={clinicDraft.email}
                        onChange={(e) =>
                          setClinicDraft((prev) => ({ ...prev, email: e.target.value }))
                        }
                        placeholder="contact@harshaclinic.com"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15"
                      />
                    </div>
                    <div>
                      <label htmlFor="clinic-hours" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                        Working hours
                      </label>
                      <input
                        id="clinic-hours"
                        maxLength={150}
                        value={clinicDraft.hours}
                        onChange={(e) =>
                          setClinicDraft((prev) => ({ ...prev, hours: e.target.value }))
                        }
                        placeholder="Monday – Saturday · 9:00 AM to 7:00 PM"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="clinic-address" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                      Street address &amp; city
                    </label>
                    <input
                      id="clinic-address"
                      maxLength={300}
                      value={clinicDraft.address}
                      onChange={(e) =>
                        setClinicDraft((prev) => ({ ...prev, address: e.target.value }))
                      }
                      placeholder="123 Health Avenue, City, State"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15"
                    />
                  </div>
                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={savingClinic}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#066f69] hover:bg-[#045651] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>{savingClinic ? "Saving..." : "Save Clinic Details"}</span>
                    </button>
                  </div>
                </form>
              </section>

              {/* Admin Password Management */}
              <section className="bg-white rounded-xl border border-[#dce7e5] p-6 md:p-7">
                <div className="mb-6">
                  <h2 className="font-display font-bold text-lg text-[#0c232c]">
                    Admin Password
                  </h2>
                  <p className="text-xs text-[#53656c] mt-0.5">
                    {dashboard?.usesEnvConfig
                      ? "Your admin login is currently managed by Settings → Secrets."
                      : "Update your staff administrator password stored securely as a bcrypt hash."}
                  </p>
                </div>

                {dashboard?.usesEnvConfig ? (
                  <div className="space-y-5">
                    <div className="p-4 rounded-lg bg-[#f4f8f7] border border-[#d5e3e1] text-sm text-[#0c232c] leading-relaxed">
                      Because <strong>ADMIN_PASSWORD</strong> or{" "}
                      <strong>ADMIN_PASSWORD_HASH</strong> is set in{" "}
                      <strong>Settings → Secrets</strong>, those values take priority over
                      any in-app password. To rotate your password, update the secret value
                      there and restart the server.
                    </div>

                    <form onSubmit={handleGenerateHash} className="space-y-3 pt-2 border-t border-[#e6efed]">
                      <p className="text-sm font-semibold text-[#0c232c]">
                        Generate a bcrypt hash for ADMIN_PASSWORD_HASH
                      </p>
                      <div className="flex flex-col sm:flex-row gap-3">
                        <input
                          type="password"
                          minLength={8}
                          maxLength={200}
                          required
                          value={hashInput}
                          onChange={(e) => setHashInput(e.target.value)}
                          placeholder="Enter a new password (min 8 characters)"
                          className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69]"
                        />
                        <button
                          type="submit"
                          disabled={generatingHash}
                          className="px-5 py-2.5 rounded-lg bg-[#0c232c] hover:bg-[#193d4a] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {generatingHash ? "Generating..." : "Generate Hash"}
                        </button>
                      </div>
                      {generatedHash && (
                        <div className="mt-3 p-3.5 rounded-lg bg-[#f9fcfb] border border-[#d5e3e1] flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                          <code className="font-mono text-xs text-[#0c232c] break-all">
                            {generatedHash}
                          </code>
                          <button
                            type="button"
                            onClick={handleCopyHash}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#cde0dd] bg-white text-xs font-semibold text-[#0c232c] hover:bg-[#f1f8f7] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {copiedHash ? <Check className="w-3.5 h-3.5 text-[#066f69]" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedHash ? "Copied" : "Copy Hash"}</span>
                          </button>
                        </div>
                      )}
                    </form>
                  </div>
                ) : (
                  <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                    <div>
                      <label htmlFor="pw-current" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                        Current password
                      </label>
                      <input
                        id="pw-current"
                        type="password"
                        required
                        maxLength={200}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        autoComplete="current-password"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15"
                      />
                    </div>
                    <div>
                      <label htmlFor="pw-next" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                        New password (min 8 characters)
                      </label>
                      <input
                        id="pw-next"
                        type="password"
                        required
                        minLength={8}
                        maxLength={200}
                        value={nextPassword}
                        onChange={(e) => setNextPassword(e.target.value)}
                        autoComplete="new-password"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15"
                      />
                    </div>
                    <div>
                      <label htmlFor="pw-confirm" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                        Confirm new password
                      </label>
                      <input
                        id="pw-confirm"
                        type="password"
                        required
                        minLength={8}
                        maxLength={200}
                        value={confirmNextPassword}
                        onChange={(e) => setConfirmNextPassword(e.target.value)}
                        autoComplete="new-password"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#0c232c] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={changingPassword}
                      className="px-5 py-2.5 rounded-lg bg-[#066f69] hover:bg-[#045651] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      {changingPassword ? "Updating..." : "Update Password"}
                    </button>
                  </form>
                )}
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
