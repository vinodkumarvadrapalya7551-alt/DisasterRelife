import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL
const secretKey = process.env.SUPABASE_SECRET_KEY

if (!url || !secretKey || secretKey.includes('REPLACE_ME')) {
  console.error(
    'Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env.seed.\n' +
      'Create .env.seed from .env.example and run: npm run reset-demo'
  )
  process.exit(1)
}

const supabase = createClient(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const SEED_SHELTERS = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    name: 'Nehru Stadium Relief Center',
    node_id: 'n_nehru',
    lat: 15.3558,
    lng: 75.1368,
    beds_total: 120,
    beds_used: 85,
    food_packets: 310,
    medical_kits: 58,
    is_open: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    name: 'KIMS Community Hall',
    node_id: 'n_kims',
    lat: 15.3602,
    lng: 75.1322,
    beds_total: 80,
    beds_used: 76,
    food_packets: 145,
    medical_kits: 42,
    is_open: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    name: 'KLE Tech Indoor Sports Complex',
    node_id: 'n_kle',
    lat: 15.3692,
    lng: 75.1213,
    beds_total: 150,
    beds_used: 42,
    food_packets: 420,
    medical_kits: 64,
    is_open: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    name: 'Keshwapur Town Hall Shelter',
    node_id: 'n_keshwapur',
    lat: 15.3595,
    lng: 75.151,
    beds_total: 90,
    beds_used: 90,
    food_packets: 95,
    medical_kits: 22,
    is_open: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111105',
    name: 'Railway Junction Relief Camp',
    node_id: 'n_railway',
    lat: 15.3459,
    lng: 75.1489,
    beds_total: 100,
    beds_used: 54,
    food_packets: 230,
    medical_kits: 38,
    is_open: true,
  },
]

const SEED_HAZARDS = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    category: 'waterlogging',
    severity: 'medium',
    status: 'confirmed',
    edge_id: 'e_court_chennamma_1way',
    lat: 15.3531,
    lng: 75.1357,
    note: '[Synthetic] Knee-deep storm drain overflow near District Court approach',
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    category: 'blocked_bridge',
    severity: 'high',
    status: 'pending',
    edge_id: 'e_bridge_tolankere',
    lat: 15.3618,
    lng: 75.1258,
    note: '[Synthetic] Rising nala water submerging Tolankere Bridge deck — awaiting verification',
  },
]

const SEED_CONTACTS = [
  { name: 'Hubballi Flood Control Room (Synthetic Demo)', phone: '1800-425-0100' },
  { name: 'National Emergency Response (Demo Ref)', phone: '112' },
  { name: 'Fire & Flood Rescue Unit (Demo Ref)', phone: '101' },
  { name: 'KIMS Emergency Trauma Desk (Synthetic)', phone: '0836-237-0000' },
  { name: 'SDRF Hubballi Sector Alpha (Synthetic)', phone: '0836-225-0999' },
]

async function main() {
  console.log('Resetting Flood-Safe Shelter Navigator demo data...')

  // Clear hazards and audit log
  await supabase.from('audit_log').delete().neq('id', 0)
  await supabase.from('hazards').delete().neq('id', '00000000-0000-0000-0000-000000000000')
  await supabase.from('contacts').delete().neq('id', 0)

  // Upsert shelters cleanly (preserves foreign keys from profiles.shelter_id)
  const { error: shelterErr } = await supabase
    .from('shelters')
    .upsert(SEED_SHELTERS, { onConflict: 'id' })
  if (shelterErr) throw shelterErr

  const { error: hazardErr } = await supabase.from('hazards').insert(SEED_HAZARDS)
  if (hazardErr) throw hazardErr

  const { error: contactErr } = await supabase.from('contacts').insert(SEED_CONTACTS)
  if (contactErr) throw contactErr

  console.log('Demo reset complete: 5 shelters, 2 hazards, 5 contacts restored.')
}

main().catch((err) => {
  console.error('Demo reset failed:', err)
  process.exit(1)
})
