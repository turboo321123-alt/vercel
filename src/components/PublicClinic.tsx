import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowRight,
  CalendarCheck,
  Check,
  Clock,
  Mail,
  MapPin,
  Menu,
  Phone,
  X,
} from "lucide-react";
import ClinicImage from "./ClinicImage";
import type { ClinicSettings, Package, Service } from "../types";

const HERO_IMG = "/src/assets/images/hero_physio_clinic_1797856438428.jpg";
const ABOUT_IMG = "/src/assets/images/about_treatment_care_1797856439036.jpg";
const SPORTS_IMG = "/src/assets/images/sports_rehab_session_1797856439648.jpg";
const POSTURE_IMG = "/src/assets/images/posture_back_therapy_1797856439080.jpg";

interface PublicClinicProps {
  onOpenAdmin: () => void;
}

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function PublicClinic({ onOpenAdmin }: PublicClinicProps) {
  const [clinic, setClinic] = useState<ClinicSettings>({
    name: "Harsha Clinic",
    phone: "",
    email: "",
    address: "",
    hours: "Monday – Saturday · 9:00 AM to 7:00 PM",
  });
  const clinicName = clinic.name || "Harsha Clinic";
  const [services, setServices] = useState<Service[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Appointment form state
  const [aptName, setAptName] = useState("");
  const [aptPhone, setAptPhone] = useState("");
  const [aptEmail, setAptEmail] = useState("");
  const [aptService, setAptService] = useState("");
  const [aptDate, setAptDate] = useState("");
  const [aptTime, setAptTime] = useState("10:00");
  const [aptMessage, setAptMessage] = useState("");
  const [aptSubmitting, setAptSubmitting] = useState(false);
  const [aptFeedback, setAptFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Contact form state
  const [enqName, setEnqName] = useState("");
  const [enqPhone, setEnqPhone] = useState("");
  const [enqEmail, setEnqEmail] = useState("");
  const [enqMessage, setEnqMessage] = useState("");
  const [enqSubmitting, setEnqSubmitting] = useState(false);
  const [enqFeedback, setEnqFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const todayIso = getTodayIso();

  useEffect(() => {
    let active = true;

    async function fetchPublicData() {
      try {
        const [clinicRes, servicesRes, packagesRes] = await Promise.all([
          fetch("/api/clinic"),
          fetch("/api/services"),
          fetch("/api/packages"),
        ]);

        if (!active) return;

        if (clinicRes.ok) {
          const clinicData = (await clinicRes.json()) as Partial<ClinicSettings>;
          setClinic({
            name: clinicData.name || "Harsha Clinic",
            phone: clinicData.phone || "",
            email: clinicData.email || "",
            address: clinicData.address || "",
            hours: clinicData.hours || "Monday – Saturday · 9:00 AM to 7:00 PM",
          });
        }

        if (servicesRes.ok) {
          const servicesData = (await servicesRes.json()) as Service[];
          setServices(servicesData);
        } else {
          setLoadError("Unable to load treatments right now. Please refresh.");
        }

        if (packagesRes.ok) {
          const packagesData = (await packagesRes.json()) as Package[];
          setPackages(packagesData);
        } else {
          setLoadError((prev) =>
            prev || "Unable to load treatment packages right now. Please refresh."
          );
        }
      } catch {
        if (active) {
          setLoadError("Connection error while loading clinic information.");
        }
      } finally {
        if (active) {
          setLoadingServices(false);
          setLoadingPackages(false);
        }
      }
    }

    fetchPublicData();
    return () => {
      active = false;
    };
  }, []);

  function scrollToSection(id: string) {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  }

  function handleSelectServiceForBooking(serviceName: string) {
    setAptService(serviceName);
    setAptFeedback(null);
    scrollToSection("appointment");
  }

  function handleEnquirePackage(pkgName: string, price: number) {
    setEnqMessage(
      `Hello, I would like to know more about the ${pkgName} package (${formatInr(price)}).`
    );
    setEnqFeedback(null);
    scrollToSection("contact");
  }

  async function handleAppointmentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAptSubmitting(true);
    setAptFeedback(null);

    try {
      const response = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: aptName,
          phone: aptPhone,
          email: aptEmail,
          service: aptService,
          appointment_date: aptDate,
          appointment_time: aptTime,
          message: aptMessage,
        }),
      });

      const result = (await response.json()) as {
        message?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(result.error || "Could not submit appointment request.");
      }

      setAptFeedback({
        type: "success",
        text:
          result.message ||
          "Appointment request submitted. Our clinic will contact you shortly.",
      });
      setAptName("");
      setAptPhone("");
      setAptEmail("");
      setAptService("");
      setAptDate("");
      setAptTime("10:00");
      setAptMessage("");
    } catch (error) {
      setAptFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.",
      });
    } finally {
      setAptSubmitting(false);
    }
  }

  async function handleContactSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEnqSubmitting(true);
    setEnqFeedback(null);

    try {
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: enqName,
          phone: enqPhone,
          email: enqEmail,
          message: enqMessage,
        }),
      });

      const result = (await response.json()) as {
        message?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(result.error || "Could not send enquiry.");
      }

      setEnqFeedback({
        type: "success",
        text: result.message || "Your enquiry has been received.",
      });
      setEnqName("");
      setEnqPhone("");
      setEnqEmail("");
      setEnqMessage("");
    } catch (error) {
      setEnqFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.",
      });
    } finally {
      setEnqSubmitting(false);
    }
  }

  const wordmarkParts = clinicName.trim().split(/\s+/);
  const firstWord = wordmarkParts[0] || "Harsha";
  const restWords = wordmarkParts.slice(1).join(" ") || "Clinic";

  return (
    <div className="min-h-screen bg-white text-[#102b35]">
      {/* Top Navigation Bar — 3-zone contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#e2ecea]">
        <div className="max-w-6xl mx-auto px-6 h-[72px] flex items-center justify-between gap-8">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("home");
            }}
            className="font-display text-lg font-extrabold tracking-tight text-[#102b35] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#087f78]"
          >
            {firstWord.toUpperCase()}{" "}
            <span className="text-[#087f78]">{restWords.toUpperCase()}</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#53656c]"
          >
            <a
              href="#about"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("about");
              }}
              className="hover:text-[#102b35] transition-colors whitespace-nowrap shrink-0"
            >
              About
            </a>
            <a
              href="#services"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("services");
              }}
              className="hover:text-[#102b35] transition-colors whitespace-nowrap shrink-0"
            >
              Treatments
            </a>
            <a
              href="#packages"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("packages");
              }}
              className="hover:text-[#102b35] transition-colors whitespace-nowrap shrink-0"
            >
              Packages
            </a>
            <a
              href="#contact"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("contact");
              }}
              className="hover:text-[#102b35] transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </a>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="hover:text-[#087f78] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Staff Admin
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection("appointment")}
              className="hidden sm:inline-flex items-center px-5 py-2.5 rounded-lg bg-[#087f78] hover:bg-[#06655f] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]"
            >
              Book Appointment
            </button>
            <button
              type="button"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#dce7e5] text-[#102b35] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden bg-white border-t border-[#e2ecea] px-6 py-4 flex flex-col gap-1"
          >
            {[
              { label: "About", id: "about" },
              { label: "Treatments", id: "services" },
              { label: "Packages", id: "packages" },
              { label: "Contact", id: "contact" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="text-left py-2.5 text-sm font-medium text-[#102b35] border-b border-[#f0f5f4] cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAdmin();
              }}
              className="text-left py-2.5 text-sm font-medium text-[#53656c] border-b border-[#f0f5f4] cursor-pointer"
            >
              Staff Admin Portal
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("appointment")}
              className="mt-3 w-full py-3 rounded-lg bg-[#087f78] text-white text-sm font-semibold cursor-pointer"
            >
              Book Appointment
            </button>
          </nav>
        )}
      </header>

      <main>
        {/* Hero Section */}
        <section id="home" className="relative bg-[#102b35] overflow-hidden">
          <div className="absolute inset-0">
            <ClinicImage
              src={HERO_IMG}
              alt="Physiotherapist guiding a patient through shoulder mobility inside Harsha Clinic"
              loading="eager"
              className="w-full h-full object-cover object-center"
              fallbackTitle="Harsha Clinic Physiotherapy"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(90deg, rgba(16,43,53,0.92) 0%, rgba(16,43,53,0.74) 46%, rgba(16,43,53,0.28) 100%)",
              }}
            />
          </div>

          <div className="relative max-w-6xl mx-auto px-6 py-24 md:py-32 lg:py-36">
            <div className="max-w-xl">
              <p className="text-sm font-medium text-[#80ded0] tracking-wide mb-4">
                Physiotherapy &amp; Rehabilitation
              </p>
              <h1
                className="font-display font-bold text-white tracking-tight leading-[1.08] mb-6"
                style={{ fontSize: "clamp(2.5rem, 5vw, 3.85rem)", textWrap: "balance" }}
              >
                Move Better. Live Better.
              </h1>
              <p className="text-base md:text-lg text-[#e3eeed] leading-relaxed mb-9 max-w-lg">
                Hands-on physiotherapy, clear movement assessments, and tailored
                rehabilitation programs built to restore strength, reduce pain, and
                keep you moving confidently.
              </p>
              <div className="flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => scrollToSection("appointment")}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#087f78] hover:bg-[#06655f] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#80ded0]"
                >
                  <span>Book Your Session</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("services")}
                  className="inline-flex items-center text-sm font-medium text-white hover:text-[#80ded0] underline underline-offset-4 decoration-white/40 hover:decoration-[#80ded0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Explore treatments
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Quiet Clinic Commitments Row */}
        <section className="border-b border-[#e2ecea] bg-white">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#e2ecea]">
            <div className="py-7 md:pr-8">
              <p className="font-display font-semibold text-[#102b35] text-base mb-1">
                One-on-One Assessment
              </p>
              <p className="text-sm text-[#53656c] leading-relaxed">
                Every visit begins with a focused clinical evaluation before treatment starts.
              </p>
            </div>
            <div className="py-7 md:px-8">
              <p className="font-display font-semibold text-[#102b35] text-base mb-1">
                Transparent Pricing
              </p>
              <p className="text-sm text-[#53656c] leading-relaxed">
                Upfront per-session fees and multi-visit recovery plans with no hidden charges.
              </p>
            </div>
            <div className="py-7 md:pl-8">
              <p className="font-display font-semibold text-[#102b35] text-base mb-1">
                Flexible Scheduling
              </p>
              <p className="text-sm text-[#53656c] leading-relaxed">
                Request your preferred date and time online and receive direct confirmation.
              </p>
            </div>
          </div>
        </section>

        {/* About & Clinical Care Approach */}
        <section id="about" className="py-20 md:py-24 bg-white">
          <div className="max-w-6xl mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-semibold text-[#087f78] mb-3">
                  About {clinicName}
                </p>
                <h2
                  className="font-display font-bold text-[#102b35] tracking-tight leading-[1.15] mb-6"
                  style={{ fontSize: "clamp(1.85rem, 3.2vw, 2.5rem)", textWrap: "balance" }}
                >
                  Care designed to help you move forward safely.
                </h2>
                <p className="text-base text-[#53656c] leading-relaxed mb-4">
                  {clinicName} delivers practical, patient-centered physiotherapy and
                  rehabilitation. Whether you are recovering from a sports strain,
                  managing persistent back or neck discomfort, or improving daily
                  posture, every plan is tailored to how your body moves.
                </p>
                <p className="text-base text-[#53656c] leading-relaxed mb-8">
                  We combine manual therapy with clear home exercise routines so
                  progress continues between clinic appointments.
                </p>

                <ul className="border-t border-[#e2ecea] divide-y divide-[#e2ecea]">
                  {[
                    "Personalized movement and recovery plans",
                    "Hands-on manual therapy and joint mobilization",
                    "Guided sports injury and post-strain rehabilitation",
                    "Practical posture and ergonomic coaching",
                    "Affordable multi-session care packages",
                  ].map((item) => (
                    <li
                      key={item}
                      className="py-3.5 flex items-center gap-3 text-sm font-medium text-[#102b35]"
                    >
                      <Check
                        className="w-4 h-4 text-[#087f78] shrink-0"
                        strokeWidth={2.25}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-6 flex flex-col gap-5">
                <div className="flex-1 min-h-[300px] rounded-xl overflow-hidden bg-[#f1f8f7]">
                  <ClinicImage
                    src={ABOUT_IMG}
                    alt="Licensed physiotherapist performing attentive manual neck and shoulder mobilization"
                    className="w-full h-full object-cover"
                    fallbackTitle="Manual Therapy"
                  />
                </div>
                <div className="grid grid-cols-2 gap-5">
                  <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#f1f8f7]">
                    <ClinicImage
                      src={SPORTS_IMG}
                      alt="Athlete performing knee and hip stability rehabilitation with a resistance band"
                      className="w-full h-full object-cover"
                      fallbackTitle="Sports Rehabilitation"
                    />
                  </div>
                  <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#f1f8f7]">
                    <ClinicImage
                      src={POSTURE_IMG}
                      alt="Guided spine mobility and posture correction session in a calm studio"
                      className="w-full h-full object-cover"
                      fallbackTitle="Posture & Spine Care"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Treatments & Pricing (live from SQLite) */}
        <section id="services" className="py-20 md:py-24 bg-[#f1f8f7] border-y border-[#e2ecea]">
          <div className="max-w-6xl mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div className="max-w-xl">
                <p className="text-sm font-semibold text-[#087f78] mb-2">
                  Treatments &amp; Pricing
                </p>
                <h2
                  className="font-display font-bold text-[#102b35] tracking-tight leading-[1.15]"
                  style={{ fontSize: "clamp(1.85rem, 3.2vw, 2.5rem)", textWrap: "balance" }}
                >
                  Physiotherapy services tailored to your recovery.
                </h2>
              </div>
              <p className="text-sm text-[#53656c] max-w-sm">
                Select any treatment below to pre-fill your appointment request with
                your preferred session.
              </p>
            </div>

            {loadError && services.length === 0 && (
              <div className="p-6 rounded-xl bg-white border border-[#e2ecea] text-sm text-[#9a2e2e]">
                {loadError}
              </div>
            )}

            {loadingServices ? (
              <div className="border-t border-[#d8e6e4] divide-y divide-[#d8e6e4]">
                {[1, 2, 3, 4].map((row) => (
                  <div key={row} className="py-7 flex items-center justify-between gap-6 animate-pulse">
                    <div className="space-y-2.5 flex-1">
                      <div className="h-5 w-52 bg-[#dceae8] rounded" />
                      <div className="h-4 w-96 max-w-full bg-[#e4efed] rounded" />
                    </div>
                    <div className="h-7 w-20 bg-[#dceae8] rounded" />
                  </div>
                ))}
              </div>
            ) : services.length === 0 ? (
              <div className="p-8 rounded-xl bg-white border border-[#e2ecea] text-sm text-[#53656c]">
                No treatments are currently listed. Please contact the clinic directly.
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-[#dce7e5] divide-y divide-[#e6efed]">
                {services.map((service, index) => (
                  <article
                    key={service.id}
                    className="p-6 md:px-8 md:py-7 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:bg-[#fafdfd] transition-colors"
                  >
                    <div className="flex items-start gap-5 flex-1 min-w-0">
                      <span className="font-mono text-sm font-medium text-[#087f78] tabular-nums pt-0.5 shrink-0">
                        {String(index + 1).padStart(2, "0")}.
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display font-bold text-lg text-[#102b35] mb-1.5">
                          {service.name}
                        </h3>
                        <p className="text-sm text-[#53656c] leading-relaxed max-w-2xl">
                          {service.description || "Personalized physiotherapy care."}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between md:justify-end gap-6 pl-9 md:pl-0 shrink-0">
                      <div className="text-left md:text-right">
                        <div className="font-display font-bold text-xl text-[#102b35] tabular-nums">
                          {formatInr(service.price)}
                        </div>
                        {service.duration && (
                          <div className="text-xs text-[#53656c] tabular-nums">
                            {service.duration}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectServiceForBooking(service.name)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#087f78] text-[#087f78] hover:bg-[#087f78] hover:text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Book</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Treatment Packages (live from SQLite) */}
        <section id="packages" className="py-20 md:py-24 bg-white">
          <div className="max-w-6xl mx-auto px-6">
            <div className="max-w-xl mb-12">
              <p className="text-sm font-semibold text-[#087f78] mb-2">
                Recovery Plans
              </p>
              <h2
                className="font-display font-bold text-[#102b35] tracking-tight leading-[1.15] mb-3"
                style={{ fontSize: "clamp(1.85rem, 3.2vw, 2.5rem)", textWrap: "balance" }}
              >
                Multi-session treatment packages.
              </h2>
              <p className="text-base text-[#53656c]">
                Choose a structured plan suited to your recovery timeline and goals.
              </p>
            </div>

            {loadingPackages ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-64 rounded-xl border border-[#e2ecea] p-7 animate-pulse bg-[#f8fbfa]"
                  />
                ))}
              </div>
            ) : packages.length === 0 ? (
              <div className="p-8 rounded-xl border border-[#e2ecea] text-sm text-[#53656c]">
                No recovery packages are listed right now. Reach out for custom plans.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                {packages.map((pkg, index) => {
                  const isFeatured = index === 1 || (packages.length === 1 && index === 0);
                  return (
                    <article
                      key={pkg.id}
                      className={`rounded-xl p-8 flex flex-col justify-between transition-colors ${
                        isFeatured
                          ? "bg-[#102b35] text-white border border-[#102b35]"
                          : "bg-white text-[#102b35] border border-[#dce7e5]"
                      }`}
                    >
                      <div>
                        <p
                          className={`text-xs font-medium mb-4 ${
                            isFeatured ? "text-[#80ded0]" : "text-[#087f78]"
                          }`}
                        >
                          {isFeatured ? "Popular recovery option" : `Plan 0${index + 1}`}
                        </p>
                        <h3 className="font-display font-bold text-2xl mb-3">
                          {pkg.name}
                        </h3>
                        <p
                          className={`text-sm leading-relaxed mb-8 ${
                            isFeatured ? "text-[#d2e0e2]" : "text-[#53656c]"
                          }`}
                        >
                          {pkg.description || "Guided physiotherapy session package."}
                        </p>
                      </div>

                      <div>
                        <div className="pt-6 border-t border-current/15 mb-6">
                          <span className="font-display font-bold text-3xl tabular-nums">
                            {formatInr(pkg.price)}
                          </span>
                          <span
                            className={`text-xs ml-2 ${
                              isFeatured ? "text-[#b6c9cc]" : "text-[#53656c]"
                            }`}
                          >
                            total package
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleEnquirePackage(pkg.name, pkg.price)}
                          className={`w-full py-3 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                            isFeatured
                              ? "bg-[#087f78] hover:bg-[#0a938b] text-white"
                              : "bg-[#f1f8f7] hover:bg-[#e1efed] text-[#102b35]"
                          }`}
                        >
                          Enquire about this plan
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Appointment Booking Section */}
        <section id="appointment" className="py-20 md:py-24 bg-[#f1f8f7] border-t border-[#e2ecea]">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-5 lg:pt-4">
              <p className="text-sm font-semibold text-[#087f78] mb-2">
                Book Your Visit
              </p>
              <h2
                className="font-display font-bold text-[#102b35] tracking-tight leading-[1.15] mb-5"
                style={{ fontSize: "clamp(1.85rem, 3.2vw, 2.5rem)", textWrap: "balance" }}
              >
                Schedule an appointment online.
              </h2>
              <p className="text-base text-[#53656c] leading-relaxed mb-8">
                Choose your preferred treatment, date, and time. Our front desk will
                review your request and confirm directly by phone.
              </p>

              <div className="border-t border-[#d8e6e4] divide-y divide-[#d8e6e4] text-sm">
                <div className="py-4 flex items-start gap-3.5">
                  <Clock className="w-4 h-4 text-[#087f78] mt-1 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#102b35]">Clinic Hours</p>
                    <p className="text-[#53656c]">
                      {clinic.hours || "Monday – Saturday · 9:00 AM to 7:00 PM"}
                    </p>
                  </div>
                </div>
                <div className="py-4 flex items-start gap-3.5">
                  <Phone className="w-4 h-4 text-[#087f78] mt-1 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#102b35]">Appointment Desk</p>
                    <p className="text-[#53656c] tabular-nums">
                      {clinic.phone || "Update phone number in Staff Admin → Settings"}
                    </p>
                  </div>
                </div>
                <div className="py-4 flex items-start gap-3.5">
                  <CalendarCheck className="w-4 h-4 text-[#087f78] mt-1 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#102b35]">Confirmation Policy</p>
                    <p className="text-[#53656c]">Requests are marked confirmed once our team speaks with you.</p>
                  </div>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleAppointmentSubmit}
              className="lg:col-span-7 bg-white rounded-xl border border-[#dce7e5] p-7 md:p-9"
            >
              <h3 className="font-display font-bold text-xl text-[#102b35] mb-6">
                Appointment Request
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="apt-name" className="block text-sm font-medium text-[#102b35] mb-1.5">
                    Full name <span className="text-[#087f78]">*</span>
                  </label>
                  <input
                    id="apt-name"
                    name="name"
                    required
                    maxLength={100}
                    value={aptName}
                    onChange={(e) => setAptName(e.target.value)}
                    placeholder="e.g. Priya Sharma"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#102b35] placeholder:text-[#86979c] focus:outline-none focus:border-[#087f78] focus:ring-2 focus:ring-[#087f78]/15"
                  />
                </div>

                <div>
                  <label htmlFor="apt-phone" className="block text-sm font-medium text-[#102b35] mb-1.5">
                    Phone number <span className="text-[#087f78]">*</span>
                  </label>
                  <input
                    id="apt-phone"
                    name="phone"
                    required
                    maxLength={20}
                    value={aptPhone}
                    onChange={(e) => setAptPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#102b35] tabular-nums placeholder:text-[#86979c] focus:outline-none focus:border-[#087f78] focus:ring-2 focus:ring-[#087f78]/15"
                  />
                </div>

                <div>
                  <label htmlFor="apt-email" className="block text-sm font-medium text-[#102b35] mb-1.5">
                    Email address
                  </label>
                  <input
                    id="apt-email"
                    name="email"
                    type="email"
                    maxLength={150}
                    value={aptEmail}
                    onChange={(e) => setAptEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#102b35] placeholder:text-[#86979c] focus:outline-none focus:border-[#087f78] focus:ring-2 focus:ring-[#087f78]/15"
                  />
                </div>

                <div>
                  <label htmlFor="apt-service" className="block text-sm font-medium text-[#102b35] mb-1.5">
                    Treatment <span className="text-[#087f78]">*</span>
                  </label>
                  <select
                    id="apt-service"
                    name="service"
                    required
                    value={aptService}
                    onChange={(e) => setAptService(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] bg-white text-sm text-[#102b35] focus:outline-none focus:border-[#087f78] focus:ring-2 focus:ring-[#087f78]/15"
                  >
                    <option value="">Select a treatment</option>
                    {services.map((service) => (
                      <option key={service.id} value={service.name}>
                        {service.name} ({formatInr(service.price)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="apt-date" className="block text-sm font-medium text-[#102b35] mb-1.5">
                    Preferred date <span className="text-[#087f78]">*</span>
                  </label>
                  <input
                    id="apt-date"
                    name="appointment_date"
                    type="date"
                    required
                    min={todayIso}
                    value={aptDate}
                    onChange={(e) => setAptDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#102b35] tabular-nums focus:outline-none focus:border-[#087f78] focus:ring-2 focus:ring-[#087f78]/15"
                  />
                </div>

                <div>
                  <label htmlFor="apt-time" className="block text-sm font-medium text-[#102b35] mb-1.5">
                    Preferred time <span className="text-[#087f78]">*</span>
                  </label>
                  <input
                    id="apt-time"
                    name="appointment_time"
                    type="time"
                    required
                    value={aptTime}
                    onChange={(e) => setAptTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#102b35] tabular-nums focus:outline-none focus:border-[#087f78] focus:ring-2 focus:ring-[#087f78]/15"
                  />
                </div>
              </div>

              <div className="mt-5">
                <label htmlFor="apt-message" className="block text-sm font-medium text-[#102b35] mb-1.5">
                  Notes or symptoms
                </label>
                <textarea
                  id="apt-message"
                  name="message"
                  rows={3}
                  maxLength={500}
                  value={aptMessage}
                  onChange={(e) => setAptMessage(e.target.value)}
                  placeholder="Briefly describe your pain, injury, or recovery goals"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] text-sm text-[#102b35] placeholder:text-[#86979c] focus:outline-none focus:border-[#087f78] focus:ring-2 focus:ring-[#087f78]/15 resize-y"
                />
              </div>

              {aptFeedback && (
                <div
                  role="status"
                  className={`mt-5 p-3.5 rounded-lg text-sm font-medium border ${
                    aptFeedback.type === "success"
                      ? "bg-[#edf7f5] border-[#bce0d9] text-[#065752]"
                      : "bg-[#fdf3f2] border-[#f2cfcb] text-[#9b2c2c]"
                  }`}
                >
                  {aptFeedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={aptSubmitting || services.length === 0}
                className="mt-6 w-full py-3.5 px-6 rounded-lg bg-[#087f78] hover:bg-[#06655f] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {aptSubmitting ? "Submitting request..." : "Submit Appointment Request"}
              </button>
            </form>
          </div>
        </section>

        {/* Contact & General Enquiry Section */}
        <section id="contact" className="py-20 md:py-24 bg-white border-t border-[#e2ecea]">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-5 lg:pt-4">
              <p className="text-sm font-semibold text-[#087f78] mb-2">
                Get in Touch
              </p>
              <h2
                className="font-display font-bold text-[#102b35] tracking-tight leading-[1.15] mb-5"
                style={{ fontSize: "clamp(1.85rem, 3.2vw, 2.5rem)", textWrap: "balance" }}
              >
                Contact {clinicName}.
              </h2>
              <p className="text-base text-[#53656c] leading-relaxed mb-8">
                Have questions about our treatments, recovery packages, or what to
                expect at your first session? Send us a message anytime.
              </p>

              <div className="border-t border-[#e2ecea] divide-y divide-[#e2ecea] text-sm">
                <div className="py-4 flex items-start gap-3.5">
                  <MapPin className="w-4 h-4 text-[#087f78] mt-1 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#102b35]">Clinic Address</p>
                    <p className="text-[#53656c]">
                      {clinic.address || "Update address in Staff Admin → Settings"}
                    </p>
                  </div>
                </div>
                <div className="py-4 flex items-start gap-3.5">
                  <Phone className="w-4 h-4 text-[#087f78] mt-1 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#102b35]">Phone</p>
                    <p className="text-[#53656c] tabular-nums">
                      {clinic.phone || "Update phone number in Staff Admin → Settings"}
                    </p>
                  </div>
                </div>
                <div className="py-4 flex items-start gap-3.5">
                  <Mail className="w-4 h-4 text-[#087f78] mt-1 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#102b35]">Email</p>
                    <p className="text-[#53656c]">
                      {clinic.email || "Update email in Staff Admin → Settings"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleContactSubmit}
              className="lg:col-span-7 bg-[#f8fbfa] rounded-xl border border-[#dce7e5] p-7 md:p-9"
            >
              <h3 className="font-display font-bold text-xl text-[#102b35] mb-6">
                Send an Enquiry
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="enq-name" className="block text-sm font-medium text-[#102b35] mb-1.5">
                    Name <span className="text-[#087f78]">*</span>
                  </label>
                  <input
                    id="enq-name"
                    name="name"
                    required
                    maxLength={100}
                    value={enqName}
                    onChange={(e) => setEnqName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] bg-white text-sm text-[#102b35] placeholder:text-[#86979c] focus:outline-none focus:border-[#087f78] focus:ring-2 focus:ring-[#087f78]/15"
                  />
                </div>

                <div>
                  <label htmlFor="enq-phone" className="block text-sm font-medium text-[#102b35] mb-1.5">
                    Phone <span className="text-[#087f78]">*</span>
                  </label>
                  <input
                    id="enq-phone"
                    name="phone"
                    required
                    maxLength={20}
                    value={enqPhone}
                    onChange={(e) => setEnqPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] bg-white text-sm text-[#102b35] tabular-nums placeholder:text-[#86979c] focus:outline-none focus:border-[#087f78] focus:ring-2 focus:ring-[#087f78]/15"
                  />
                </div>
              </div>

              <div className="mt-5">
                <label htmlFor="enq-email" className="block text-sm font-medium text-[#102b35] mb-1.5">
                  Email address
                </label>
                <input
                  id="enq-email"
                  name="email"
                  type="email"
                  maxLength={150}
                  value={enqEmail}
                  onChange={(e) => setEnqEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] bg-white text-sm text-[#102b35] placeholder:text-[#86979c] focus:outline-none focus:border-[#087f78] focus:ring-2 focus:ring-[#087f78]/15"
                />
              </div>

              <div className="mt-5">
                <label htmlFor="enq-message" className="block text-sm font-medium text-[#102b35] mb-1.5">
                  Message <span className="text-[#087f78]">*</span>
                </label>
                <textarea
                  id="enq-message"
                  name="message"
                  required
                  rows={4}
                  maxLength={1000}
                  value={enqMessage}
                  onChange={(e) => setEnqMessage(e.target.value)}
                  placeholder="How can our clinic help you?"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#d5e3e1] bg-white text-sm text-[#102b35] placeholder:text-[#86979c] focus:outline-none focus:border-[#087f78] focus:ring-2 focus:ring-[#087f78]/15 resize-y"
                />
              </div>

              {enqFeedback && (
                <div
                  role="status"
                  className={`mt-5 p-3.5 rounded-lg text-sm font-medium border ${
                    enqFeedback.type === "success"
                      ? "bg-[#edf7f5] border-[#bce0d9] text-[#065752]"
                      : "bg-[#fdf3f2] border-[#f2cfcb] text-[#9b2c2c]"
                  }`}
                >
                  {enqFeedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={enqSubmitting}
                className="mt-6 w-full py-3.5 px-6 rounded-lg bg-[#102b35] hover:bg-[#193d4a] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {enqSubmitting ? "Sending message..." : "Send Message"}
              </button>
            </form>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#102b35] text-white py-12">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <p className="font-display font-extrabold text-lg tracking-tight">
              {firstWord.toUpperCase()}{" "}
              <span className="text-[#80ded0]">{restWords.toUpperCase()}</span>
            </p>
            <p className="text-sm text-[#b9c8cb] mt-1">
              Physiotherapy · Rehabilitation · Better Movement
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-[#d2dfe1]">
            <button
              type="button"
              onClick={() => scrollToSection("about")}
              className="hover:text-white transition-colors cursor-pointer"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("services")}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Treatments
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("packages")}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Packages
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("appointment")}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Appointments
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="text-[#80ded0] hover:text-white transition-colors cursor-pointer"
            >
              Admin Portal
            </button>
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-6 mt-8 pt-6 border-t border-white/10 text-xs text-[#9cb0b4]">
          © {new Date().getFullYear()} {clinicName}. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
