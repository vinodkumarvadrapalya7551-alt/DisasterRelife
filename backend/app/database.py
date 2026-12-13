import os
from pathlib import Path

import psycopg
from psycopg.rows import dict_row


def database_url() -> str:
    value = os.getenv("DATABASE_URL")
    if not value:
        raise RuntimeError("DATABASE_URL is required to start the Python backend.")
    return value


def connect() -> psycopg.Connection:
    return psycopg.connect(database_url(), row_factory=dict_row)


def initialize_database() -> None:
    migrations = sorted((Path(__file__).parent.parent / "migrations").glob("*.sql"))
    with connect() as connection:
        for migration in migrations:
            for statement in migration.read_text(encoding="utf-8").split(";"):
                if statement.strip():
                    connection.execute(statement)
        connection.execute(
            """
            INSERT INTO shelters
              (id, name, node_id, lat, lng, beds_total, beds_used, food_packets, medical_kits, is_open)
            VALUES
              ('11111111-1111-4111-8111-111111111101', 'Nehru Stadium Relief Center', 'n_nehru', 15.3558, 75.1368, 120, 85, 310, 58, true),
              ('11111111-1111-4111-8111-111111111102', 'KIMS Community Hall', 'n_kims', 15.3602, 75.1322, 80, 76, 145, 42, true),
              ('11111111-1111-4111-8111-111111111103', 'KLE Tech Indoor Sports Complex', 'n_kle', 15.3692, 75.1213, 150, 42, 420, 64, true),
              ('11111111-1111-4111-8111-111111111104', 'Keshwapur Town Hall Shelter', 'n_keshwapur', 15.3595, 75.1510, 90, 90, 95, 22, true),
              ('11111111-1111-4111-8111-111111111105', 'Railway Junction Relief Camp', 'n_railway', 15.3459, 75.1489, 100, 54, 230, 38, true)
            ON CONFLICT (id) DO NOTHING
            """
        )
        connection.execute(
            """
            INSERT INTO contacts (id, name, phone) VALUES
              (1, 'Hubballi Flood Control Room (Synthetic Demo)', '1800-425-0100'),
              (2, 'National Emergency Response (Demo Ref)', '112'),
              (3, 'Fire & Flood Rescue Unit (Demo Ref)', '101'),
              (4, 'KIMS Emergency Trauma Desk (Synthetic)', '0836-237-0000'),
              (5, 'SDRF Hubballi Sector Alpha (Synthetic)', '0836-225-0999')
            ON CONFLICT (id) DO NOTHING
            """
        )
        connection.execute(
            """
            INSERT INTO hazards
              (id, category, severity, status, edge_id, lat, lng, note, reported_by, created_at)
            VALUES
              ('22222222-2222-4222-8222-222222222201', 'waterlogging', 'medium', 'confirmed',
                'e_court_chennamma_1way', 15.3531, 75.1357,
                '[Synthetic] Knee-deep storm drain overflow near District Court approach',
                NULL, '2026-12-12T07:05:00Z'),
              ('22222222-2222-4222-8222-222222222202', 'blocked_bridge', 'high', 'pending',
                'e_bridge_tolankere', 15.3618, 75.1258,
                '[Synthetic] Rising nala water submerging Tolankere Bridge deck — awaiting verification',
                NULL, '2026-12-12T07:12:00Z')
            ON CONFLICT (id) DO NOTHING
            """
        )
        connection.execute(
            """
            SELECT setval(
              pg_get_serial_sequence('contacts', 'id'),
              GREATEST(COALESCE((SELECT MAX(id) FROM contacts), 1), 1)
            )
            """
        )
