export type Role = 'owner' | 'manager' | 'staff';
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
export type BookingSource = 'public' | 'staff';

export interface Business {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  currency: string;
  brand_color: string;
  accent_color: string;
  headline: string | null;
  about: string | null;
  cover_color: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  website: string | null;
  deposit_pct: number;
  no_show_fee: number;
  cancel_window_hours: number;
  slot_step_min: number;
  buffer_min: number;
  auto_confirm: boolean;
  public_booking: boolean;
  created_at: string;
}

export interface Branch {
  id: string;
  business_id: string;
  name: string;
  address: string | null;
  phone: string | null;
  timezone: string | null;
  notes: string | null;
  active: boolean;
  created_at: string;
}

export interface Staff {
  id: string;
  business_id: string;
  user_id: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  title: string | null;
  role: Role;
  color: string;
  bio: string | null;
  active: boolean;
  branch_id: string | null;
  created_at: string;
}

export interface Service {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  category: string | null;
  duration_min: number;
  price: number;
  deposit_required: boolean;
  buffer_min: number;
  color: string | null;
  active: boolean;
  position: number;
  created_at: string;
}

export interface ServiceStaff {
  id: string;
  business_id: string;
  service_id: string;
  staff_id: string;
}

export interface Availability {
  id: string;
  business_id: string;
  staff_id: string;
  weekday: number;
  start_min: number;
  end_min: number;
}

export interface TimeOff {
  id: string;
  business_id: string;
  staff_id: string;
  starts_at: string;
  ends_at: string;
  reason: string | null;
}

export interface Customer {
  id: string;
  business_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  tags: string[];
  marketing_opt_in: boolean;
  created_at: string;
}

export interface Booking {
  id: string;
  business_id: string;
  reference: string;
  service_id: string;
  staff_id: string;
  customer_id: string;
  starts_at: string;
  ends_at: string;
  status: BookingStatus;
  price: number;
  deposit_amount: number;
  deposit_paid: boolean;
  notes: string | null;
  source: BookingSource;
  rescheduled_from: string | null;
  cancel_reason: string | null;
  cancelled_at: string | null;
  branch_id: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  business_id: string;
  booking_id: string;
  amount: number;
  kind: 'deposit' | 'balance' | 'no_show_fee' | 'refund';
  method: 'card' | 'cash' | 'transfer' | 'none';
  status: 'due' | 'paid' | 'refunded';
  note: string | null;
  created_at: string;
}

export interface Activity {
  id: string;
  business_id: string;
  kind: string;
  body: string;
  booking_id: string | null;
  actor: string | null;
  created_at: string;
}

export interface PublicService {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  duration_min: number;
  price: number;
  deposit_required: boolean;
  color: string | null;
}

export interface PublicStaff {
  id: string;
  name: string;
  title: string | null;
  color: string;
  services: string[];
}

export interface PublicBusiness {
  name: string;
  slug: string;
  timezone: string;
  currency: string;
  headline: string | null;
  about: string | null;
  cover_color: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  website: string | null;
  deposit_pct: number;
  no_show_fee: number;
  cancel_window_hours: number;
  slot_step_min: number;
  auto_confirm: boolean;
  public_booking: boolean;
  brand_color: string;
  accent_color: string;
}
