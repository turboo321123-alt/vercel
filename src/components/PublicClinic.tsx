import { useEffect, useMemo, useRef, useState } from "react";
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

type ServiceCategory = "All" | "Pain Relief" | "Rehabilitation" | "Assessment";

const PREFERRED_TIME_SLOTS = [
  { value: "09:30", label: "9:30 AM" },
  { value: "10:30", label: "10:30 AM" },
  { value: "11:30", label: "11:30 AM" },
  { value: "14:00", label: "2:00 PM" },
  { value: "15:30", label: "3:30 PM" },
  { value: "17:00", label: "5:00 PM" },
  { value: "18:00", label: "6:00 PM" },
];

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

function classifyService(service: Service): Exclude<ServiceCategory, "All"> {
  const text = `${service.name} ${service.description || ""}`.toLowerCase();
  if (text.includes("sport") || text.includes("rehab") || text.includes("recovery")) {
    return "Rehabilitation";
  }
  if (text.includes("consult") || text.includes("posture") || text.includes("assess")) {
    return "Assessment";
  }
  return "Pain Relief";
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
  const [activeCategory, setActiveCategory] = useState<ServiceCategory>("All");

  // Ref for smooth booking focus when user clicks a treatment row
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Appointment form state
  const [aptName, setAptName] = useState("");
  const [aptPhone, setAptPhone] = useState("");
  const [aptEmail, setAptEmail] = useState("");
  const [aptService, setAptService] = useState("");
  const [aptDate, setAptDate] = useState("");
  const [aptTime, setAptTime] = useState("10:30");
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

  const availableCategories = useMemo<ServiceCategory[]>(() => {
    const present = new Set<Exclude<ServiceCategory, "All">>();
    services.forEach((s) => present.add(classifyService(s)));
    const ordered: Exclude<ServiceCategory, "All">[] = [
      "Pain Relief",
      "Rehabilitation",
      "Assessment",
    ];
    return ["All", ...ordered.filter((cat) => present.has(cat))];
  }, [services]);

  const filteredServices = useMemo<Service[]>(() => {
    if (activeCategory === "All") return services;
    return services.filter((service) => classifyService(service) === activeCategory);
  }, [services, activeCategory]);

  const selectedServiceObj = useMemo(
    () => services.find((s) => s.name === aptService) || null,
    [services, aptService]
  );

  function scrollToSection(id: string) {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  }

  function handleSelectServiceForBooking(serviceName: string) {
    setAptService(serviceName);
    setAptFeedback(null);
    scrollToSection("appointment");
    window.setTimeout(() => {
      nameInputRef.current?.focus({ preventScroll: true });
    }, 450);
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
      setAptTime("10:30");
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
    <div className="min-h-screen bg-[#fcfdfd] text-[#0c232c]">
      {/* Top Navigation Bar — clean 3-zone contract */}
      <header className="sticky top-0 z-40 bg-[#fcfdfd]/92 backdrop-blur-md border-b border-[#e1ece9]">
        <div className="max-w-6xl mx-auto px-6 h-[72px] flex items-center justify-between gap-8">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("home");
            }}
            className="font-display text-lg font-extrabold tracking-tight text-[#0c232c] whitespace-nowrap shrink-0"
          >
            {firstWord.toUpperCase()}{" "}
            <span className="text-[#066f69]">{restWords.toUpperCase()}</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4d6168]"
          >
            {[
              { label: "About", id: "about" },
              { label: "Treatments", id: "services" },
              { label: "Packages", id: "packages" },
              { label: "Contact", id: "contact" },
            ].map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.id);
                }}
                className="relative py-1 hover:text-[#0c232c] transition-colors whitespace-nowrap shrink-0 after:absolute after:left-0 after:bottom-0 after:h-[1.5px] after:w-0 after:bg-[#066f69] hover:after:w-full after:transition-all after:duration-200"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={onOpenAdmin}
              className="relative py-1 hover:text-[#066f69] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Staff Admin
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection("appointment")}
              className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#066f69] hover:bg-[#045651] text-white text-sm font-semibold transition-all duration-150 shadow-sm hover:shadow whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Book Appointment</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#d4e2df] text-[#0c232c] hover:bg-[#edf4f2] transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden bg-white border-t border-[#e1ece9] px-6 py-4 flex flex-col gap-0.5 shadow-lg"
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
                className="text-left py-3 text-sm font-medium text-[#0c232c] border-b border-[#edf3f1] cursor-pointer"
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
              className="text-left py-3 text-sm font-medium text-[#4d6168] border-b border-[#edf3f1] cursor-pointer"
            >
              Staff Admin Portal
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("appointment")}
              className="mt-4 w-full py-3.5 rounded-lg bg-[#066f69] text-white text-sm font-semibold cursor-pointer"
            >
              Book Appointment
            </button>
          </nav>
        )}
      </header>

      <main>
        {/* Editorial Full-Bleed Hero */}
        <section id="home" className="relative bg-[#0c232c] overflow-hidden min-h-[580px] lg:min-h-[650px] flex items-center">
          <div className="absolute inset-0">
            <ClinicImage
              src={HERO_IMG}
              alt="Physiotherapist guiding a patient through shoulder mobility inside Harsha Clinic"
              loading="eager"
              className="w-full h-full object-cover object-center"
              fallbackTitle={clinicName}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(95deg, rgba(12,35,44,0.93) 0%, rgba(12,35,44,0.78) 44%, rgba(12,35,44,0.22) 100%)",
              }}
            />
            <div
              className="absolute inset-x-0 bottom-0 h-28"
              style={{
                background:
                  "linear-gradient(to top, rgba(12,35,44,0.45) 0%, rgba(12,35,44,0) 100%)",
              }}
            />
          </div>

          <div className="relative w-full max-w-6xl mx-auto px-6 py-24 md:py-28">
            <div className="max-w-xl">
              <p className="text-sm font-medium text-[#89e0d2] tracking-wide mb-5">
                Physiotherapy &amp; Rehabilitation · {clinicName}
              </p>
              <h1
                className="font-display font-bold text-white tracking-[-0.03em] leading-[1.06] mb-6"
                style={{ fontSize: "clamp(2.65rem, 5.2vw, 4.1rem)", textWrap: "balance" }}
              >
                Move Better. Live Without Holding Back.
              </h1>
              <p className="text-base md:text-lg text-[#e0eceb] leading-[1.65] mb-10 max-w-lg">
                Thoughtful, one-on-one physiotherapy combining hands-on manual
                therapy, clear movement assessments, and tailored recovery plans
                designed around your daily life.
              </p>
              <div className="flex flex-wrap items-center gap-6">
                <button
                  type="button"
                  onClick={() => scrollToSection("appointment")}
                  className="inline-flex items-center gap-2.5 px-7 py-4 rounded-lg bg-[#066f69] hover:bg-[#088a82] text-white text-sm font-semibold shadow-lg shadow-black/20 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Book Your Session</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("services")}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-white hover:text-[#89e0d2] underline underline-offset-4 decoration-white/40 hover:decoration-[#89e0d2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  View treatments &amp; pricing
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width Clinic Commitments Row */}
        <section className="bg-white border-b border-[#e1ece9]">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#e1ece9]">
            {[
              {
                index: "01",
                title: "One-on-One Care",
                desc: "Every visit starts with an unhurried movement assessment.",
              },
              {
                index: "02",
                title: "Transparent Fees",
                desc: "Clear session rates and value multi-visit recovery plans.",
              },
              {
                index: "03",
                title: "Spine & Sports Focus",
                desc: "Practical therapy for pain relief, posture, and injury recovery.",
              },
              {
                index: "04",
                title: "Direct Confirmation",
                desc: "Book online in under a minute with direct clinic follow-up.",
              },
            ].map((item) => (
              <div key={item.index} className="py-7 sm:px-6 first:sm:pl-0 last:sm:pr-0">
                <p className="font-mono text-xs text-[#066f69] tabular-nums mb-2">
                  {item.index}.
                </p>
                <p className="font-display font-bold text-[15px] text-[#0c232c] mb-1">
                  {item.title}
                </p>
                <p className="text-sm text-[#4d6168] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* About & Editorial Studio Mosaic */}
        <section id="about" className="py-24 md:py-28 bg-[#fcfdfd]">
          <div className="max-w-6xl mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-16 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-center">
                <p className="text-sm font-semibold text-[#066f69] mb-3">
                  Our Approach
                </p>
                <h2
                  className="font-display font-bold text-[#0c232c] leading-[1.12] mb-6"
                  style={{ fontSize: "clamp(2rem, 3.2vw, 2.6rem)", textWrap: "balance" }}
                >
                  Measured clinical care built around real movement.
                </h2>
                <p className="text-base text-[#4d6168] leading-[1.7] mb-4">
                  At {clinicName}, treatment never relies on one-size-fits-all
                  routines. We listen closely to what hurts, trace the underlying
                  movement pattern, and combine targeted manual therapy with simple,
                  repeatable exercises you can practice at home.
                </p>
                <p className="text-base text-[#4d6168] leading-[1.7] mb-9">
                  Our calm, bright treatment environment is built to help you focus
                  comfortably on lasting strength and recovery.
                </p>

                <ul className="border-t border-[#d9e5e2] divide-y divide-[#e6efed]">
                  {[
                    "Targeted manual therapy and joint mobilization",
                    "Structured back, neck, and shoulder pain relief",
                    "Guided sports injury rehabilitation and stability work",
                    "Practical posture and daily ergonomic coaching",
                  ].map((item) => (
                    <li
                      key={item}
                      className="py-3.5 flex items-center gap-3 text-sm font-medium text-[#0c232c]"
                    >
                      <Check
                        className="w-4 h-4 text-[#066f69] shrink-0"
                        strokeWidth={2.25}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-9">
                  <button
                    type="button"
                    onClick={() => scrollToSection("appointment")}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#066f69] hover:text-[#045651] transition-colors cursor-pointer group"
                  >
                    <span>Schedule an initial consultation</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col gap-5">
                <div className="relative flex-1 min-h-[320px] rounded-2xl overflow-hidden bg-[#edf4f2] group">
                  <ClinicImage
                    src={ABOUT_IMG}
                    alt="Licensed physiotherapist performing attentive manual neck and shoulder mobilization"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    fallbackTitle="Manual Therapy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0c232c]/70 via-[#0c232c]/10 to-transparent" />
                  <div className="absolute bottom-5 left-6 right-6 text-white">
                    <p className="font-display font-semibold text-base">
                      Hands-On Manual Therapy
                    </p>
                    <p className="text-xs text-[#e0eceb] mt-0.5">
                      Gentle joint mobilization and soft-tissue release tailored to your comfort.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#edf4f2] group">
                    <ClinicImage
                      src={SPORTS_IMG}
                      alt="Athlete performing knee and hip stability rehabilitation with a resistance band"
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      fallbackTitle="Sports Rehabilitation"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0c232c]/75 via-[#0c232c]/15 to-transparent" />
                    <div className="absolute bottom-4 left-5 right-5 text-white">
                      <p className="font-display font-semibold text-sm">
                        Sports Injury Rehab
                      </p>
                      <p className="text-xs text-[#dce9e8] mt-0.5">
                        Progressive strength &amp; balance training.
                      </p>
                    </div>
                  </div>

                  <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#edf4f2] group">
                    <ClinicImage
                      src={POSTURE_IMG}
                      alt="Guided spine mobility and posture correction session in a calm studio"
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      fallbackTitle="Posture & Spine Care"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0c232c]/75 via-[#0c232c]/15 to-transparent" />
                    <div className="absolute bottom-4 left-5 right-5 text-white">
                      <p className="font-display font-semibold text-sm">
                        Posture &amp; Spine Mobility
                      </p>
                      <p className="text-xs text-[#dce9e8] mt-0.5">
                        Alignment coaching for lasting relief.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How Your Visit Works — Calm 3-Column Rhythm */}
        <section className="py-20 bg-[#0c232c] text-white">
          <div className="max-w-6xl mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div className="max-w-lg">
                <p className="text-sm font-medium text-[#89e0d2] mb-2">
                  What to Expect
                </p>
                <h2
                  className="font-display font-bold text-white leading-[1.15]"
                  style={{ fontSize: "clamp(1.75rem, 3vw, 2.3rem)", textWrap: "balance" }}
                >
                  Three clear steps from first visit to lasting recovery.
                </h2>
              </div>
              <p className="text-sm text-[#c7d7da] max-w-sm leading-relaxed">
                No rushed handoffs or confusing jargon — just steady progress you
                can feel week by week.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/15 border-t border-white/15">
              {[
                {
                  step: "01",
                  title: "Listen & Assess",
                  body: "We examine joint range, muscle balance, and daily pain triggers to identify what is truly slowing you down.",
                },
                {
                  step: "02",
                  title: "Targeted Therapy",
                  body: "Hands-on mobilization, soft-tissue work, and guided activation exercises delivered at a comfortable pace.",
                },
                {
                  step: "03",
                  title: "Home Recovery Plan",
                  body: "You leave with a clear, manageable set of movements designed to maintain relief between appointments.",
                },
              ].map((item) => (
                <div key={item.step} className="pt-8 md:py-8 md:px-8 first:md:pl-0 last:md:pr-0">
                  <p className="font-mono text-xs text-[#89e0d2] tabular-nums mb-3">
                    Step {item.step}
                  </p>
                  <h3 className="font-display font-bold text-xl text-white mb-2.5">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#c7d7da] leading-[1.68]">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Treatments & Pricing (live from SQLite with category filter) */}
        <section id="services" className="py-24 md:py-28 bg-[#edf4f2] border-b border-[#d9e5e2]">
          <div className="max-w-6xl mx-auto px-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
              <div className="max-w-xl">
                <p className="text-sm font-semibold text-[#066f69] mb-2">
                  Treatments &amp; Pricing
                </p>
                <h2
                  className="font-display font-bold text-[#0c232c] leading-[1.12]"
                  style={{ fontSize: "clamp(2rem, 3.2vw, 2.6rem)", textWrap: "balance" }}
                >
                  Focused physiotherapy services with upfront pricing.
                </h2>
              </div>

              {/* Interactive Category Filter Control */}
              {availableCategories.length > 2 && (
                <div
                  role="tablist"
                  aria-label="Filter treatments"
                  className="inline-flex items-center gap-1 p-1 bg-white rounded-xl border border-[#d4e2df] overflow-x-auto max-w-full"
                >
                  {availableCategories.map((category) => {
                    const active = activeCategory === category;
                    return (
                      <button
                        key={category}
                        role="tab"
                        aria-selected={active}
                        type="button"
                        onClick={() => setActiveCategory(category)}
                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? "bg-[#0c232c] text-white shadow-sm"
                            : "text-[#4d6168] hover:text-[#0c232c]"
                        }`}
                      >
                        {category}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {loadError && services.length === 0 && (
              <div className="p-6 rounded-xl bg-white border border-[#d9e5e2] text-sm text-[#9a2e2e]">
                {loadError}
              </div>
            )}

            {loadingServices ? (
              <div className="bg-white rounded-2xl border border-[#d9e5e2] divide-y divide-[#e6efed]">
                {[1, 2, 3, 4].map((row) => (
                  <div key={row} className="p-7 flex items-center justify-between gap-6 animate-pulse">
                    <div className="space-y-2.5 flex-1">
                      <div className="h-5 w-56 bg-[#dce9e6] rounded" />
                      <div className="h-4 w-96 max-w-full bg-[#e6efed] rounded" />
                    </div>
                    <div className="h-8 w-24 bg-[#dce9e6] rounded" />
                  </div>
                ))}
              </div>
            ) : filteredServices.length === 0 ? (
              <div className="p-10 rounded-2xl bg-white border border-[#d9e5e2] text-sm text-[#4d6168] text-center">
                No treatments match this filter.{" "}
                {activeCategory !== "All" && (
                  <button
                    type="button"
                    onClick={() => setActiveCategory("All")}
                    className="font-semibold text-[#066f69] underline cursor-pointer ml-1"
                  >
                    Show all treatments
                  </button>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[#d4e2df] shadow-sm shadow-[#0c232c]/[0.04] divide-y divide-[#e6efed] overflow-hidden">
                {filteredServices.map((service, index) => {
                  const categoryLabel = classifyService(service);
                  return (
                    <article
                      key={service.id}
                      className="group p-6 md:px-9 md:py-7 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:bg-[#f7fbfa] transition-colors duration-150"
                    >
                      <div className="flex items-start gap-5 flex-1 min-w-0">
                        <span className="font-mono text-sm font-medium text-[#066f69] tabular-nums pt-0.5 shrink-0">
                          {String(index + 1).padStart(2, "0")}.
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 mb-1">
                            <h3 className="font-display font-bold text-lg text-[#0c232c] group-hover:text-[#066f69] transition-colors">
                              {service.name}
                            </h3>
                            <span className="text-xs text-[#64787f]">
                              · {categoryLabel}
                            </span>
                          </div>
                          <p className="text-sm text-[#4d6168] leading-relaxed max-w-2xl">
                            {service.description || "Personalized physiotherapy care."}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between md:justify-end gap-7 pl-9 md:pl-0 shrink-0">
                        <div className="text-left md:text-right">
                          <div className="font-display font-bold text-xl text-[#0c232c] tabular-nums">
                            {formatInr(service.price)}
                          </div>
                          {service.duration && (
                            <div className="text-xs text-[#5d7178] tabular-nums">
                              {service.duration}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSelectServiceForBooking(service.name)}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#066f69] text-[#066f69] hover:bg-[#066f69] hover:text-white text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Book session</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Recovery Packages (live from SQLite) */}
        <section id="packages" className="py-24 md:py-28 bg-[#fcfdfd]">
          <div className="max-w-6xl mx-auto px-6">
            <div className="max-w-xl mb-14">
              <p className="text-sm font-semibold text-[#066f69] mb-2">
                Recovery Plans
              </p>
              <h2
                className="font-display font-bold text-[#0c232c] leading-[1.12] mb-3"
                style={{ fontSize: "clamp(2rem, 3.2vw, 2.6rem)", textWrap: "balance" }}
              >
                Multi-session treatment packages.
              </h2>
              <p className="text-base text-[#4d6168] leading-relaxed">
                Commit to steady progress with bundled care plans tailored to your
                timeline and recovery goals.
              </p>
            </div>

            {loadingPackages ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-72 rounded-2xl border border-[#d9e5e2] p-8 animate-pulse bg-[#f4f8f7]"
                  />
                ))}
              </div>
            ) : packages.length === 0 ? (
              <div className="p-10 rounded-2xl border border-[#d9e5e2] text-sm text-[#4d6168] text-center">
                No recovery packages are listed right now. Reach out for custom plans.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                {packages.map((pkg, index) => {
                  const isFeatured = index === 1 || (packages.length === 1 && index === 0);
                  return (
                    <article
                      key={pkg.id}
                      className={`rounded-2xl p-8 md:p-9 flex flex-col justify-between transition-all duration-200 ${
                        isFeatured
                          ? "bg-[#0c232c] text-white shadow-xl shadow-[#0c232c]/15 md:-translate-y-2"
                          : "bg-white text-[#0c232c] border border-[#d4e2df] hover:border-[#066f69]/50"
                      }`}
                    >
                      <div>
                        <p
                          className={`text-xs font-semibold mb-5 ${
                            isFeatured ? "text-[#89e0d2]" : "text-[#066f69]"
                          }`}
                        >
                          {isFeatured ? "Most chosen plan" : `Plan 0${index + 1}`}
                        </p>
                        <h3 className="font-display font-bold text-2xl mb-3">
                          {pkg.name}
                        </h3>
                        <p
                          className={`text-sm leading-[1.68] mb-10 ${
                            isFeatured ? "text-[#c7d8db]" : "text-[#4d6168]"
                          }`}
                        >
                          {pkg.description || "Guided physiotherapy session package."}
                        </p>
                      </div>

                      <div>
                        <div className="pt-6 border-t border-current/15 mb-7 flex items-baseline gap-2">
                          <span className="font-display font-bold text-3xl tabular-nums">
                            {formatInr(pkg.price)}
                          </span>
                          <span
                            className={`text-xs ${
                              isFeatured ? "text-[#a9bfc3]" : "text-[#5d7178]"
                            }`}
                          >
                            total package
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleEnquirePackage(pkg.name, pkg.price)}
                          className={`w-full py-3.5 px-5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                            isFeatured
                              ? "bg-[#066f69] hover:bg-[#088a82] text-white"
                              : "bg-[#edf4f2] hover:bg-[#dce9e6] text-[#0c232c]"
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
        <section id="appointment" className="py-24 md:py-28 bg-[#edf4f2] border-t border-[#d9e5e2]">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-5 lg:pt-4">
              <p className="text-sm font-semibold text-[#066f69] mb-2">
                Book Your Visit
              </p>
              <h2
                className="font-display font-bold text-[#0c232c] leading-[1.12] mb-5"
                style={{ fontSize: "clamp(2rem, 3.2vw, 2.6rem)", textWrap: "balance" }}
              >
                Schedule an appointment online.
              </h2>
              <p className="text-base text-[#4d6168] leading-[1.68] mb-9">
                No account or login needed. Choose your preferred treatment, date,
                and time slot — our clinic team will confirm directly by phone.
              </p>

              <div className="border-t border-[#cfe0dc] divide-y divide-[#cfe0dc] text-sm">
                <div className="py-4 flex items-start gap-3.5">
                  <Clock className="w-4 h-4 text-[#066f69] mt-1 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#0c232c]">Clinic Hours</p>
                    <p className="text-[#4d6168]">
                      {clinic.hours || "Monday – Saturday · 9:00 AM to 7:00 PM"}
                    </p>
                  </div>
                </div>
                <div className="py-4 flex items-start gap-3.5">
                  <Phone className="w-4 h-4 text-[#066f69] mt-1 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#0c232c]">Appointment Desk</p>
                    <p className="text-[#4d6168] tabular-nums">
                      {clinic.phone || "Update phone number in Staff Admin → Settings"}
                    </p>
                  </div>
                </div>
                <div className="py-4 flex items-start gap-3.5">
                  <CalendarCheck className="w-4 h-4 text-[#066f69] mt-1 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#0c232c]">Confirmation Policy</p>
                    <p className="text-[#4d6168]">
                      Your slot is confirmed once our front desk speaks with you.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleAppointmentSubmit}
              className="lg:col-span-7 bg-white rounded-2xl border border-[#d4e2df] shadow-lg shadow-[#0c232c]/[0.05] p-7 md:p-10"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-7">
                <h3 className="font-display font-bold text-2xl text-[#0c232c]">
                  Appointment Request
                </h3>
                {selectedServiceObj && (
                  <p className="text-xs font-semibold text-[#066f69] tabular-nums">
                    {formatInr(selectedServiceObj.price)}
                    {selectedServiceObj.duration ? ` · ${selectedServiceObj.duration}` : ""}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="apt-name" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                    Full name <span className="text-[#066f69]">*</span>
                  </label>
                  <input
                    ref={nameInputRef}
                    id="apt-name"
                    name="name"
                    required
                    maxLength={100}
                    value={aptName}
                    onChange={(e) => setAptName(e.target.value)}
                    placeholder="e.g. Priya Sharma"
                    className="w-full px-4 py-2.5 rounded-lg border border-[#d0e0dd] bg-[#fcfdfd] text-sm text-[#0c232c] placeholder:text-[#7e9197] focus:outline-none focus:bg-white focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15 transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="apt-phone" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                    Phone number <span className="text-[#066f69]">*</span>
                  </label>
                  <input
                    id="apt-phone"
                    name="phone"
                    required
                    maxLength={20}
                    value={aptPhone}
                    onChange={(e) => setAptPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-4 py-2.5 rounded-lg border border-[#d0e0dd] bg-[#fcfdfd] text-sm text-[#0c232c] tabular-nums placeholder:text-[#7e9197] focus:outline-none focus:bg-white focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15 transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="apt-email" className="block text-sm font-medium text-[#0c232c] mb-1.5">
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
                    className="w-full px-4 py-2.5 rounded-lg border border-[#d0e0dd] bg-[#fcfdfd] text-sm text-[#0c232c] placeholder:text-[#7e9197] focus:outline-none focus:bg-white focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15 transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="apt-service" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                    Treatment <span className="text-[#066f69]">*</span>
                  </label>
                  <select
                    id="apt-service"
                    name="service"
                    required
                    value={aptService}
                    onChange={(e) => setAptService(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg border border-[#d0e0dd] bg-[#fcfdfd] text-sm text-[#0c232c] focus:outline-none focus:bg-white focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15 transition-colors"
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
                  <label htmlFor="apt-date" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                    Preferred date <span className="text-[#066f69]">*</span>
                  </label>
                  <input
                    id="apt-date"
                    name="appointment_date"
                    type="date"
                    required
                    min={todayIso}
                    value={aptDate}
                    onChange={(e) => setAptDate(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg border border-[#d0e0dd] bg-[#fcfdfd] text-sm text-[#0c232c] tabular-nums focus:outline-none focus:bg-white focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15 transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="apt-time" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                    Preferred time <span className="text-[#066f69]">*</span>
                  </label>
                  <input
                    id="apt-time"
                    name="appointment_time"
                    type="time"
                    required
                    value={aptTime}
                    onChange={(e) => setAptTime(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg border border-[#d0e0dd] bg-[#fcfdfd] text-sm text-[#0c232c] tabular-nums focus:outline-none focus:bg-white focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15 transition-colors"
                  />
                </div>
              </div>

              {/* Tactile quick time-slot selector */}
              <div className="mt-4">
                <p className="text-xs font-medium text-[#4d6168] mb-2">
                  Quick time slots
                </p>
                <div className="flex flex-wrap gap-2">
                  {PREFERRED_TIME_SLOTS.map((slot) => {
                    const selected = aptTime === slot.value;
                    return (
                      <button
                        key={slot.value}
                        type="button"
                        onClick={() => setAptTime(slot.value)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums border transition-all duration-150 cursor-pointer ${
                          selected
                            ? "bg-[#0c232c] border-[#0c232c] text-white"
                            : "bg-white border-[#d4e2df] text-[#4d6168] hover:border-[#066f69] hover:text-[#0c232c]"
                        }`}
                      >
                        {slot.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5">
                <label htmlFor="apt-message" className="block text-sm font-medium text-[#0c232c] mb-1.5">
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
                  className="w-full px-4 py-2.5 rounded-lg border border-[#d0e0dd] bg-[#fcfdfd] text-sm text-[#0c232c] placeholder:text-[#7e9197] focus:outline-none focus:bg-white focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15 transition-colors resize-y"
                />
              </div>

              {aptFeedback && (
                <div
                  role="status"
                  className={`mt-5 p-4 rounded-lg text-sm font-medium border ${
                    aptFeedback.type === "success"
                      ? "bg-[#ecf7f5] border-[#b7ddd6] text-[#05524d]"
                      : "bg-[#fdf3f2] border-[#f2cfcb] text-[#9b2c2c]"
                  }`}
                >
                  {aptFeedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={aptSubmitting || services.length === 0}
                className="mt-6 w-full py-4 px-6 rounded-lg bg-[#066f69] hover:bg-[#045651] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold transition-all duration-150 shadow-sm hover:shadow cursor-pointer"
              >
                {aptSubmitting ? "Submitting request..." : "Submit Appointment Request"}
              </button>
            </form>
          </div>
        </section>

        {/* Contact & General Enquiry Section */}
        <section id="contact" className="py-24 md:py-28 bg-[#fcfdfd] border-t border-[#e1ece9]">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-5 lg:pt-4">
              <p className="text-sm font-semibold text-[#066f69] mb-2">
                Get in Touch
              </p>
              <h2
                className="font-display font-bold text-[#0c232c] leading-[1.12] mb-5"
                style={{ fontSize: "clamp(2rem, 3.2vw, 2.6rem)", textWrap: "balance" }}
              >
                Contact {clinicName}.
              </h2>
              <p className="text-base text-[#4d6168] leading-[1.68] mb-9">
                Have questions about our treatments, recovery packages, or what to
                expect at your first session? Send us a message anytime.
              </p>

              <div className="border-t border-[#d9e5e2] divide-y divide-[#e6efed] text-sm">
                <div className="py-4 flex items-start gap-3.5">
                  <MapPin className="w-4 h-4 text-[#066f69] mt-1 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#0c232c]">Clinic Address</p>
                    <p className="text-[#4d6168]">
                      {clinic.address || "Update address in Staff Admin → Settings"}
                    </p>
                  </div>
                </div>
                <div className="py-4 flex items-start gap-3.5">
                  <Phone className="w-4 h-4 text-[#066f69] mt-1 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#0c232c]">Phone</p>
                    <p className="text-[#4d6168] tabular-nums">
                      {clinic.phone || "Update phone number in Staff Admin → Settings"}
                    </p>
                  </div>
                </div>
                <div className="py-4 flex items-start gap-3.5">
                  <Mail className="w-4 h-4 text-[#066f69] mt-1 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#0c232c]">Email</p>
                    <p className="text-[#4d6168]">
                      {clinic.email || "Update email in Staff Admin → Settings"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleContactSubmit}
              className="lg:col-span-7 bg-[#f4f8f7] rounded-2xl border border-[#d4e2df] p-7 md:p-10"
            >
              <h3 className="font-display font-bold text-2xl text-[#0c232c] mb-7">
                Send an Enquiry
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="enq-name" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                    Name <span className="text-[#066f69]">*</span>
                  </label>
                  <input
                    id="enq-name"
                    name="name"
                    required
                    maxLength={100}
                    value={enqName}
                    onChange={(e) => setEnqName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-4 py-2.5 rounded-lg border border-[#d0e0dd] bg-white text-sm text-[#0c232c] placeholder:text-[#7e9197] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15 transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="enq-phone" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                    Phone <span className="text-[#066f69]">*</span>
                  </label>
                  <input
                    id="enq-phone"
                    name="phone"
                    required
                    maxLength={20}
                    value={enqPhone}
                    onChange={(e) => setEnqPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-4 py-2.5 rounded-lg border border-[#d0e0dd] bg-white text-sm text-[#0c232c] tabular-nums placeholder:text-[#7e9197] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15 transition-colors"
                  />
                </div>
              </div>

              <div className="mt-5">
                <label htmlFor="enq-email" className="block text-sm font-medium text-[#0c232c] mb-1.5">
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
                  className="w-full px-4 py-2.5 rounded-lg border border-[#d0e0dd] bg-white text-sm text-[#0c232c] placeholder:text-[#7e9197] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15 transition-colors"
                />
              </div>

              <div className="mt-5">
                <label htmlFor="enq-message" className="block text-sm font-medium text-[#0c232c] mb-1.5">
                  Message <span className="text-[#066f69]">*</span>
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
                  className="w-full px-4 py-2.5 rounded-lg border border-[#d0e0dd] bg-white text-sm text-[#0c232c] placeholder:text-[#7e9197] focus:outline-none focus:border-[#066f69] focus:ring-2 focus:ring-[#066f69]/15 transition-colors resize-y"
                />
              </div>

              {enqFeedback && (
                <div
                  role="status"
                  className={`mt-5 p-4 rounded-lg text-sm font-medium border ${
                    enqFeedback.type === "success"
                      ? "bg-[#ecf7f5] border-[#b7ddd6] text-[#05524d]"
                      : "bg-[#fdf3f2] border-[#f2cfcb] text-[#9b2c2c]"
                  }`}
                >
                  {enqFeedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={enqSubmitting}
                className="mt-6 w-full py-4 px-6 rounded-lg bg-[#0c232c] hover:bg-[#173946] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {enqSubmitting ? "Sending message..." : "Send Message"}
              </button>
            </form>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#0c232c] text-white py-14">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div>
            <p className="font-display font-extrabold text-xl tracking-tight">
              {firstWord.toUpperCase()}{" "}
              <span className="text-[#89e0d2]">{restWords.toUpperCase()}</span>
            </p>
            <p className="text-sm text-[#b9c9cc] mt-1.5">
              Physiotherapy · Rehabilitation · Better Movement
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-7 text-sm text-[#d2dfe1]">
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
              className="text-[#89e0d2] hover:text-white transition-colors cursor-pointer"
            >
              Staff Admin
            </button>
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-6 mt-9 pt-6 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#9cb0b4]">
          <span>© {new Date().getFullYear()} {clinicName}. All rights reserved.</span>
          {clinic.hours && <span>{clinic.hours}</span>}
        </div>
      </footer>
    </div>
  );
}
