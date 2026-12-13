from .database import connect, initialize_database


def main() -> None:
    initialize_database()
    with connect() as connection:
        connection.execute("DELETE FROM audit_log")
        connection.execute("DELETE FROM hazards")
        connection.execute("DELETE FROM contacts")
        connection.execute(
            """
            UPDATE shelters AS target SET
              beds_total = seeded.beds_total,
              beds_used = seeded.beds_used,
              food_packets = seeded.food_packets,
              medical_kits = seeded.medical_kits,
              is_open = true,
              updated_at = now()
            FROM (VALUES
              ('11111111-1111-4111-8111-111111111101'::uuid, 120, 85, 310, 58),
              ('11111111-1111-4111-8111-111111111102'::uuid, 80, 76, 145, 42),
              ('11111111-1111-4111-8111-111111111103'::uuid, 150, 42, 420, 64),
              ('11111111-1111-4111-8111-111111111104'::uuid, 90, 90, 95, 22),
              ('11111111-1111-4111-8111-111111111105'::uuid, 100, 54, 230, 38)
            ) AS seeded(id, beds_total, beds_used, food_packets, medical_kits)
            WHERE target.id = seeded.id
            """
        )
        connection.execute(
            """
            INSERT INTO contacts (name, phone) VALUES
              ('Hubballi Flood Control Room (Synthetic Demo)', '1800-425-0100'),
              ('National Emergency Response (Demo Ref)', '112'),
              ('Fire & Flood Rescue Unit (Demo Ref)', '101'),
              ('KIMS Emergency Trauma Desk (Synthetic)', '0836-237-0000'),
              ('SDRF Hubballi Sector Alpha (Synthetic)', '0836-225-0999')
            """
        )
        connection.execute(
            """
            INSERT INTO hazards
              (id, category, severity, status, edge_id, lat, lng, note, created_at)
            VALUES
              ('22222222-2222-4222-8222-222222222201', 'waterlogging', 'medium', 'confirmed',
                'e_court_chennamma_1way', 15.3531, 75.1357,
                '[Synthetic] Knee-deep storm drain overflow near District Court approach',
                '2026-12-12T07:05:00Z'),
              ('22222222-2222-4222-8222-222222222202', 'blocked_bridge', 'high', 'pending',
                'e_bridge_tolankere', 15.3618, 75.1258,
                '[Synthetic] Rising nala water submerging Tolankere Bridge deck — awaiting verification',
                '2026-12-12T07:12:00Z')
            """
        )
        connection.execute("SELECT setval(pg_get_serial_sequence('contacts', 'id'), 5)")
    print("Demo data reset. Existing staff accounts were preserved.")


if __name__ == "__main__":
    main()
