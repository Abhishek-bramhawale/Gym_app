-- =============================================================================
-- Demo seed data for HI-FI FITNESS (members + plans + payments)
-- Does NOT insert into notifications — run daily-reminders Edge Function after.
-- Does NOT seed transformation_photos (needs real Cloudinary assets).
-- Safe to re-run: fixed UUIDs + ON CONFLICT DO NOTHING.
--
-- IST "today" = (timezone('Asia/Kolkata', now()))::date
--
-- Test scenarios by member name:
--   Rahul Sharma      — end_date = today, due_amount > 0
--                       → expiring_today + due_payment
--   Priya Patel       — end_date = today
--                       → expiring_today
--   Amit Verma        — end_date = today
--                       → expiring_today
--   Sneha Reddy       — end_date = today + 3 days
--                       → expiring_3d
--   Vikram Singh      — end_date = today + 3 days
--                       → expiring_3d
--   Ananya Iyer       — end_date = today + 3 days
--                       → expiring_3d
--   Rohan Mehta       — end_date = today + 7 days
--                       → expiring_7d
--   Kavya Nair        — end_date = today + 7 days
--                       → expiring_7d
--   Arjun Desai       — end_date = today + 7 days
--                       → expiring_7d
--   Deepak Joshi      — end_date = yesterday, due_amount > 0
--                       → expired + due_payment
--   Meera Kapoor      — end_date = yesterday, DOB month-day = today
--                       → expired + birthday
--   Nikhil Rao        — end_date = yesterday
--                       → expired
--   Pooja Malhotra    — end_date = 45 days ago (past first-day window)
--                       → should NOT trigger expired again
--   Siddharth Gupta   — active (end ~90 days out), due_amount > 0, renewal history
--                       → due_payment only (+ Payments timeline has 2 rows)
--   Aditi Banerjee    — active (end ~120 days out), DOB month-day = today, no dob edge N/A
--                       → birthday only
--   Karan Chopra      — active, no DOB
--                       → no notification (active + optional dob handled)
-- =============================================================================

do $$
declare
  today date := (timezone('Asia/Kolkata', now()))::date;
  yday date := today - 1;
  d3 date := today + 3;
  d7 date := today + 7;
  past45 date := today - 45;
  future90 date := today + 90;
  future120 date := today + 120;

  plan_1 uuid;
  plan_3 uuid;
  plan_6 uuid;
  plan_12 uuid;
begin
  -- -------------------------------------------------------------------------
  -- Plans (only if table is empty)
  -- -------------------------------------------------------------------------
  if not exists (select 1 from public.plans limit 1) then
    insert into public.plans (id, name, duration_months, price_without_trainer, price_with_trainer, is_active)
    values
      ('b1000001-0000-4000-8000-000000000001', '1 Month', 1, 1500, 2500, true),
      ('b1000001-0000-4000-8000-000000000003', '3 Months', 3, 4000, 5500, true),
      ('b1000001-0000-4000-8000-000000000006', '6 Months', 6, 7500, 9500, true),
      ('b1000001-0000-4000-8000-000000000012', '12 Months', 12, 14000, 18000, true);
  end if;

  select id into plan_1 from public.plans where duration_months = 1 and is_active = true order by created_at limit 1;
  select id into plan_3 from public.plans where duration_months = 3 and is_active = true order by created_at limit 1;
  select id into plan_6 from public.plans where duration_months = 6 and is_active = true order by created_at limit 1;
  select id into plan_12 from public.plans where duration_months = 12 and is_active = true order by created_at limit 1;

  if plan_1 is null or plan_3 is null or plan_6 is null or plan_12 is null then
    raise exception 'Demo seed needs active 1/3/6/12 month plans';
  end if;

  -- -------------------------------------------------------------------------
  -- Members (16 — covers every daily-reminders scenario)
  -- -------------------------------------------------------------------------
  insert into public.members (
    id, full_name, phone, whatsapp, gender, dob, address, batch,
    joining_date, status, notes, created_at, updated_at
  )
  values
    -- Rahul Sharma: expires today + due
    (
      'a0000001-0000-4000-8000-000000000001',
      'Rahul Sharma', '9876543210', '9876543210', 'Male',
      make_date(1994, 3, 12), 'Andheri West, Mumbai', 'Morning',
      today - 95, 'active', 'DEMO: expiring_today + due_payment',
      (today - 95)::timestamptz, now()
    ),
    -- Priya Patel: expires today
    (
      'a0000001-0000-4000-8000-000000000002',
      'Priya Patel', '9876543211', '9876543211', 'Female',
      make_date(1998, 7, 22), 'Bandra East, Mumbai', 'Evening',
      today - 80, 'active', 'DEMO: expiring_today',
      (today - 80)::timestamptz, now()
    ),
    -- Amit Verma: expires today
    (
      'a0000001-0000-4000-8000-000000000003',
      'Amit Verma', '9876543212', '9876543212', 'Male',
      null, 'Powai, Mumbai', 'Morning',
      today - 60, 'active', 'DEMO: expiring_today (no dob)',
      (today - 60)::timestamptz, now()
    ),
    -- Sneha Reddy: +3d
    (
      'a0000001-0000-4000-8000-000000000004',
      'Sneha Reddy', '9876543213', '9876543213', 'Female',
      make_date(1996, 11, 5), 'Koramangala, Bengaluru', 'Evening',
      today - 70, 'active', 'DEMO: expiring_3d',
      (today - 70)::timestamptz, now()
    ),
    -- Vikram Singh: +3d
    (
      'a0000001-0000-4000-8000-000000000005',
      'Vikram Singh', '9876543214', '9876543214', 'Male',
      make_date(1992, 1, 18), 'Sector 18, Noida', 'Morning',
      today - 110, 'active', 'DEMO: expiring_3d',
      (today - 110)::timestamptz, now()
    ),
    -- Ananya Iyer: +3d
    (
      'a0000001-0000-4000-8000-000000000006',
      'Ananya Iyer', '9876543215', '9876543215', 'Female',
      make_date(1999, 9, 30), 'Adyar, Chennai', 'Evening',
      today - 40, 'active', 'DEMO: expiring_3d',
      (today - 40)::timestamptz, now()
    ),
    -- Rohan Mehta: +7d
    (
      'a0000001-0000-4000-8000-000000000007',
      'Rohan Mehta', '9876543216', '9876543216', 'Male',
      make_date(1995, 5, 8), 'Satellite, Ahmedabad', 'Morning',
      today - 55, 'active', 'DEMO: expiring_7d',
      (today - 55)::timestamptz, now()
    ),
    -- Kavya Nair: +7d
    (
      'a0000001-0000-4000-8000-000000000008',
      'Kavya Nair', '9876543217', '9876543217', 'Female',
      make_date(1997, 2, 14), 'Marine Drive, Kochi', 'Evening',
      today - 88, 'active', 'DEMO: expiring_7d',
      (today - 88)::timestamptz, now()
    ),
    -- Arjun Desai: +7d
    (
      'a0000001-0000-4000-8000-000000000009',
      'Arjun Desai', '9876543218', '9876543218', 'Male',
      make_date(1993, 8, 21), 'CG Road, Ahmedabad', 'Morning',
      today - 120, 'active', 'DEMO: expiring_7d',
      (today - 120)::timestamptz, now()
    ),
    -- Deepak Joshi: expired yesterday + due
    (
      'a0000001-0000-4000-8000-000000000010',
      'Deepak Joshi', '9876543219', '9876543219', 'Male',
      make_date(1990, 12, 2), 'Baner, Pune', 'Evening',
      today - 100, 'expired', 'DEMO: expired + due_payment',
      (today - 100)::timestamptz, now()
    ),
    -- Meera Kapoor: expired yesterday + birthday today
    (
      'a0000001-0000-4000-8000-000000000011',
      'Meera Kapoor', '9876543220', '9876543220', 'Female',
      make_date(1996, extract(month from today)::int, extract(day from today)::int),
      'Saket, New Delhi', 'Morning',
      today - 75, 'expired', 'DEMO: expired + birthday',
      (today - 75)::timestamptz, now()
    ),
    -- Nikhil Rao: expired yesterday
    (
      'a0000001-0000-4000-8000-000000000012',
      'Nikhil Rao', '9876543221', '9876543221', 'Male',
      make_date(1991, 4, 27), 'Hitech City, Hyderabad', 'Evening',
      today - 130, 'expired', 'DEMO: expired',
      (today - 130)::timestamptz, now()
    ),
    -- Pooja Malhotra: long-expired (should NOT re-trigger expired)
    (
      'a0000001-0000-4000-8000-000000000013',
      'Pooja Malhotra', '9876543222', '9876543222', 'Female',
      make_date(1994, 6, 9), 'Model Town, Ludhiana', 'Morning',
      today - 160, 'expired', 'DEMO: long-expired, no expired notif today',
      (today - 160)::timestamptz, now()
    ),
    -- Siddharth Gupta: active + due + renewal history
    (
      'a0000001-0000-4000-8000-000000000014',
      'Siddharth Gupta', '9876543223', '9876543223', 'Male',
      make_date(1989, 10, 15), 'Salt Lake, Kolkata', 'Evening',
      today - 200, 'active', 'DEMO: due_payment + multi payment timeline',
      (today - 200)::timestamptz, now()
    ),
    -- Aditi Banerjee: active + birthday today
    (
      'a0000001-0000-4000-8000-000000000015',
      'Aditi Banerjee', '9876543224', '9876543224', 'Female',
      make_date(1998, extract(month from today)::int, extract(day from today)::int),
      'Park Street, Kolkata', 'Morning',
      today - 50, 'active', 'DEMO: birthday',
      (today - 50)::timestamptz, now()
    ),
    -- Karan Chopra: active, no dob
    (
      'a0000001-0000-4000-8000-000000000016',
      'Karan Chopra', '9876543225', null, 'Male',
      null, 'Viman Nagar, Pune', 'Evening',
      today - 25, 'active', 'DEMO: active, no dob / no notif',
      (today - 25)::timestamptz, now()
    )
  on conflict (id) do nothing;

  -- -------------------------------------------------------------------------
  -- Payments
  -- receipt_number is assigned by trigger (leave null)
  -- payment_date / created_at spread across months for Home revenue chart
  -- -------------------------------------------------------------------------
  insert into public.payments (
    id, member_id, plan_id, plan_name, duration_months, with_trainer,
    base_amount, discount_type, discount_value, final_amount,
    amount_paid, due_amount, payment_mode, payment_date,
    start_date, end_date, type, notes, created_at
  )
  values
    -- Rahul Sharma: 1M ends today, partial due
    (
      'c0000001-0000-4000-8000-000000000001',
      'a0000001-0000-4000-8000-000000000001', plan_1, '1 Month', 1, false,
      1500, null, null, 1500,
      1000, 500, 'upi', today - 30,
      today - 30, today, 'plan', 'DEMO Rahul current',
      ((today - 30)::timestamp + time '10:15') at time zone 'Asia/Kolkata'
    ),
    -- Priya Patel: 1M ends today, paid full
    (
      'c0000001-0000-4000-8000-000000000002',
      'a0000001-0000-4000-8000-000000000002', plan_1, '1 Month', 1, true,
      2500, 'flat', 200, 2300,
      2300, 0, 'cash', today - 30,
      today - 30, today, 'plan', 'DEMO Priya current',
      ((today - 30)::timestamp + time '11:00') at time zone 'Asia/Kolkata'
    ),
    -- Amit Verma: 1M ends today
    (
      'c0000001-0000-4000-8000-000000000003',
      'a0000001-0000-4000-8000-000000000003', plan_1, '1 Month', 1, false,
      1500, null, null, 1500,
      1500, 0, 'card', today - 30,
      today - 30, today, 'plan', 'DEMO Amit current',
      ((today - 30)::timestamp + time '16:20') at time zone 'Asia/Kolkata'
    ),
    -- Sneha Reddy: ends +3d
    (
      'c0000001-0000-4000-8000-000000000004',
      'a0000001-0000-4000-8000-000000000004', plan_1, '1 Month', 1, false,
      1500, null, null, 1500,
      1500, 0, 'upi', today - 27,
      today - 27, d3, 'plan', 'DEMO Sneha current',
      ((today - 27)::timestamp + time '09:40') at time zone 'Asia/Kolkata'
    ),
    -- Vikram Singh: ends +3d (3-month plan started earlier)
    (
      'c0000001-0000-4000-8000-000000000005',
      'a0000001-0000-4000-8000-000000000005', plan_3, '3 Months', 3, true,
      5500, 'percent', 10, 4950,
      4950, 0, 'bank', today - 87,
      today - 87, d3, 'plan', 'DEMO Vikram current',
      ((today - 87)::timestamp + time '14:05') at time zone 'Asia/Kolkata'
    ),
    -- Ananya Iyer: ends +3d
    (
      'c0000001-0000-4000-8000-000000000006',
      'a0000001-0000-4000-8000-000000000006', plan_1, '1 Month', 1, false,
      1500, null, null, 1500,
      1500, 0, 'cash', today - 27,
      today - 27, d3, 'plan', 'DEMO Ananya current',
      ((today - 27)::timestamp + time '18:30') at time zone 'Asia/Kolkata'
    ),
    -- Rohan Mehta: ends +7d
    (
      'c0000001-0000-4000-8000-000000000007',
      'a0000001-0000-4000-8000-000000000007', plan_1, '1 Month', 1, true,
      2500, null, null, 2500,
      2500, 0, 'upi', today - 23,
      today - 23, d7, 'plan', 'DEMO Rohan current',
      ((today - 23)::timestamp + time '12:10') at time zone 'Asia/Kolkata'
    ),
    -- Kavya Nair: ends +7d
    (
      'c0000001-0000-4000-8000-000000000008',
      'a0000001-0000-4000-8000-000000000008', plan_1, '1 Month', 1, false,
      1500, 'flat', 100, 1400,
      1400, 0, 'card', today - 23,
      today - 23, d7, 'plan', 'DEMO Kavya current',
      ((today - 23)::timestamp + time '08:55') at time zone 'Asia/Kolkata'
    ),
    -- Arjun Desai: ends +7d (6-month)
    (
      'c0000001-0000-4000-8000-000000000009',
      'a0000001-0000-4000-8000-000000000009', plan_6, '6 Months', 6, false,
      7500, null, null, 7500,
      7500, 0, 'bank', today - 173,
      today - 173, d7, 'plan', 'DEMO Arjun current',
      ((today - 173)::timestamp + time '13:25') at time zone 'Asia/Kolkata'
    ),
    -- Deepak Joshi: ended yesterday + due
    (
      'c0000001-0000-4000-8000-000000000010',
      'a0000001-0000-4000-8000-000000000010', plan_1, '1 Month', 1, false,
      1500, null, null, 1500,
      800, 700, 'upi', today - 31,
      today - 31, yday, 'plan', 'DEMO Deepak current',
      ((today - 31)::timestamp + time '17:45') at time zone 'Asia/Kolkata'
    ),
    -- Meera Kapoor: ended yesterday
    (
      'c0000001-0000-4000-8000-000000000011',
      'a0000001-0000-4000-8000-000000000011', plan_1, '1 Month', 1, true,
      2500, null, null, 2500,
      2500, 0, 'cash', today - 31,
      today - 31, yday, 'plan', 'DEMO Meera current',
      ((today - 31)::timestamp + time '10:05') at time zone 'Asia/Kolkata'
    ),
    -- Nikhil Rao: ended yesterday
    (
      'c0000001-0000-4000-8000-000000000012',
      'a0000001-0000-4000-8000-000000000012', plan_3, '3 Months', 3, false,
      4000, null, null, 4000,
      4000, 0, 'card', today - 91,
      today - 91, yday, 'plan', 'DEMO Nikhil current',
      ((today - 91)::timestamp + time '15:35') at time zone 'Asia/Kolkata'
    ),
    -- Pooja Malhotra: long expired (45 days ago) — no first-day expired trigger
    (
      'c0000001-0000-4000-8000-000000000013',
      'a0000001-0000-4000-8000-000000000013', plan_1, '1 Month', 1, false,
      1500, null, null, 1500,
      1500, 0, 'upi', past45 - 30,
      past45 - 30, past45, 'plan', 'DEMO Pooja long-expired',
      ((past45 - 30)::timestamp + time '11:20') at time zone 'Asia/Kolkata'
    ),
    -- Siddharth Gupta: OLD plan (for Payments timeline)
    (
      'c0000001-0000-4000-8000-000000000014',
      'a0000001-0000-4000-8000-000000000014', plan_3, '3 Months', 3, false,
      4000, null, null, 4000,
      4000, 0, 'cash', today - 180,
      today - 180, today - 90, 'plan', 'DEMO Siddharth previous plan',
      ((today - 180)::timestamp + time '09:00') at time zone 'Asia/Kolkata'
    ),
    -- Siddharth Gupta: CURRENT plan with due (active)
    (
      'c0000001-0000-4000-8000-000000000015',
      'a0000001-0000-4000-8000-000000000014', plan_3, '3 Months', 3, true,
      5500, 'flat', 500, 5000,
      3500, 1500, 'bank', today - 15,
      today - 15, future90, 'plan', 'DEMO Siddharth current + due',
      ((today - 15)::timestamp + time '19:10') at time zone 'Asia/Kolkata'
    ),
    -- Aditi Banerjee: active, birthday
    (
      'c0000001-0000-4000-8000-000000000016',
      'a0000001-0000-4000-8000-000000000015', plan_6, '6 Months', 6, false,
      7500, null, null, 7500,
      7500, 0, 'upi', today - 60,
      today - 60, future120, 'plan', 'DEMO Aditi current',
      ((today - 60)::timestamp + time '12:40') at time zone 'Asia/Kolkata'
    ),
    -- Karan Chopra: active, no dob
    (
      'c0000001-0000-4000-8000-000000000017',
      'a0000001-0000-4000-8000-000000000016', plan_12, '12 Months', 12, true,
      18000, 'percent', 5, 17100,
      17100, 0, 'card', today - 20,
      today - 20, today + 345, 'plan', 'DEMO Karan current',
      ((today - 20)::timestamp + time '07:50') at time zone 'Asia/Kolkata'
    ),

    -- Extra historical payments (spread revenue across months; older end_dates so they
    -- do not become "latest plan" for status — end_date earlier than each member's current)
    (
      'c0000001-0000-4000-8000-000000000101',
      'a0000001-0000-4000-8000-000000000001', plan_1, '1 Month', 1, false,
      1500, null, null, 1500,
      1500, 0, 'cash', today - 120,
      today - 120, today - 90, 'plan', 'DEMO Rahul history',
      ((today - 120)::timestamp + time '10:00') at time zone 'Asia/Kolkata'
    ),
    (
      'c0000001-0000-4000-8000-000000000102',
      'a0000001-0000-4000-8000-000000000002', plan_1, '1 Month', 1, false,
      1500, null, null, 1500,
      1500, 0, 'upi', today - 150,
      today - 150, today - 120, 'plan', 'DEMO Priya history',
      ((today - 150)::timestamp + time '11:30') at time zone 'Asia/Kolkata'
    ),
    (
      'c0000001-0000-4000-8000-000000000103',
      'a0000001-0000-4000-8000-000000000007', plan_1, '1 Month', 1, false,
      1500, null, null, 1500,
      1500, 0, 'bank', today - 60,
      today - 60, today - 30, 'plan', 'DEMO Rohan history',
      ((today - 60)::timestamp + time '16:00') at time zone 'Asia/Kolkata'
    ),
    (
      'c0000001-0000-4000-8000-000000000104',
      'a0000001-0000-4000-8000-000000000015', plan_1, '1 Month', 1, false,
      1500, null, null, 1500,
      1500, 0, 'cash', today - 90,
      today - 90, today - 60, 'plan', 'DEMO Aditi history',
      ((today - 90)::timestamp + time '13:15') at time zone 'Asia/Kolkata'
    )
  on conflict (id) do nothing;

  -- Optional: ensure a gym_settings row exists for prefs / templates testing
  if not exists (select 1 from public.gym_settings limit 1) then
    insert into public.gym_settings (gym_name, whatsapp_templates, notification_preferences)
    values (
      'HI-FI FITNESS',
      '{
        "expiry": "Hi {name}, your HI-FI FITNESS membership expires on {date}. Please renew to continue your fitness journey.",
        "due": "Hi {name}, you have a balance of {amount} due for your {plan} plan. Please clear dues at HI-FI FITNESS.",
        "receipt": "Hi {name}, payment of {amount} received for {plan}. Thank you for training with HI-FI FITNESS!"
      }'::jsonb,
      '{
        "expiring_today": true,
        "expiring_3_days": true,
        "expiring_7_days": true,
        "expired_not_renewed": true,
        "payment_due": true,
        "member_birthday": true,
        "new_member": false
      }'::jsonb
    );
  end if;
end $$;
