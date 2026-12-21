export interface Service {
  id: number;
  name: string;
  description: string | null;
  price: number;
  duration: string | null;
}

export interface Package {
  id: number;
  name: string;
  description: string | null;
  price: number;
}

export type AppointmentStatus = "Pending" | "Confirmed" | "Completed" | "Cancelled";

export interface Appointment {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  service: string;
  appointment_date: string;
  appointment_time: string;
  message: string | null;
  status: AppointmentStatus;
  created_at: string;
}

export interface Enquiry {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  message: string;
  created_at: string;
}

export interface ClinicSettings {
  name: string;
  phone: string;
  email: string;
  address: string;
  hours: string;
}

export interface DashboardData {
  username: string;
  usesEnvConfig: boolean;
  clinic: ClinicSettings;
  appointments: Appointment[];
  enquiries: Enquiry[];
  services: Service[];
  packages: Package[];
}

export interface AdminStatus {
  needsSetup: boolean;
  usesEnvConfig: boolean;
}
