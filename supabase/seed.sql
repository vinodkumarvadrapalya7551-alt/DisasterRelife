-- PS06 Flood-Safe Shelter Navigator — Seed Data (Central Hubballi)
-- Run in Supabase SQL Editor (3 of 3)
-- Note: Emergency contacts and shelter figures are synthetic demo data.

truncate table public.audit_log restart identity;
delete from public.hazards;
delete from public.contacts;
delete from public.shelters;

insert into public.shelters (id, name, node_id, lat, lng, beds_total, beds_used, food_packets, medical_kits, is_open)
values
  ('11111111-1111-4111-8111-111111111101', 'Nehru Stadium Relief Center', 'n_nehru', 15.3558, 75.1368, 120, 85, 310, 58, true),
  ('11111111-1111-4111-8111-111111111102', 'KIMS Community Hall', 'n_kims', 15.3602, 75.1322, 80, 76, 145, 42, true),
  ('11111111-1111-4111-8111-111111111103', 'KLE Tech Indoor Sports Complex', 'n_kle', 15.3692, 75.1213, 150, 42, 420, 64, true),
  ('11111111-1111-4111-8111-111111111104', 'Keshwapur Town Hall Shelter', 'n_keshwapur', 15.3595, 75.1510, 90, 90, 95, 22, true),
  ('11111111-1111-4111-8111-111111111105', 'Railway Junction Relief Camp', 'n_railway', 15.3459, 75.1489, 100, 54, 230, 38, true);

insert into public.hazards (id, category, severity, status, edge_id, lat, lng, note)
values
  (
    '22222222-2222-4222-8222-222222222201',
    'waterlogging',
    'medium',
    'confirmed',
    'e_court_chennamma_1way',
    15.3531,
    75.1357,
    '[Synthetic] Knee-deep storm drain overflow near District Court approach'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    'blocked_bridge',
    'high',
    'pending',
    'e_bridge_tolankere',
    15.3618,
    75.1258,
    '[Synthetic] Rising nala water submerging Tolankere Bridge deck — awaiting verification'
  );

insert into public.contacts (name, phone)
values
  ('Hubballi Flood Control Room (Synthetic Demo)', '1800-425-0100'),
  ('National Emergency Response (Demo Ref)', '112'),
  ('Fire & Flood Rescue Unit (Demo Ref)', '101'),
  ('KIMS Emergency Trauma Desk (Synthetic)', '0836-237-0000'),
  ('SDRF Hubballi Sector Alpha (Synthetic)', '0836-225-0999');
