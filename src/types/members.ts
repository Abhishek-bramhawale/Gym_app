export type MemberStatus = 'new' | 'active' | 'expiring' | 'expired' | 'paused' | 'none';

export type MemberRow = {
  id: string;
  full_name: string;
  phone: string;
  photo_url: string | null;
  batch: string | null;
  created_at: string;
  joining_date?: string | null;
  dob?: string | null;
  intended_plan_id?: string | null;
  intended_with_trainer?: boolean;
  /** Denormalized from intended plan join when available */
  intended_plan_name?: string | null;
  intended_duration_months?: number | null;
  /** Suppresses reminder/notification generation only — does not change status. */
  reminders_paused?: boolean;
  /** Membership clock on hold; forces reminders_paused while true. */
  membership_paused?: boolean;
  /** IST date when membership_paused was turned on. */
  membership_pause_started_at?: string | null;
};

export type PaymentRow = {
  id: string;
  member_id: string;
  plan_name: string | null;
  duration_months: number | null;
  with_trainer: boolean;
  final_amount: number;
  amount_paid: number;
  due_amount?: number;
  payment_date: string | null;
  start_date: string | null;
  end_date: string | null;
  type: string;
  created_at: string;
};

export type MemberWithMembership = MemberRow & {
  end_date: string | null;
  start_date: string | null;
  plan_name: string | null;
  duration_months: number | null;
  with_trainer: boolean;
  status: MemberStatus;
  days_to_expiry: number | null;
  payment_count: number;
};
