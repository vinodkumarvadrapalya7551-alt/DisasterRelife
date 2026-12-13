import argparse
import getpass
from uuid import UUID, uuid4

from .database import connect, initialize_database
from .security import hash_password


def main() -> None:
    parser = argparse.ArgumentParser(description="Create or update a DisasterRelife staff login.")
    parser.add_argument("--email", required=True)
    parser.add_argument("--role", choices=("verifier", "shelter_admin"), required=True)
    parser.add_argument("--shelter-id")
    args = parser.parse_args()

    if args.role == "shelter_admin" and not args.shelter_id:
        parser.error("--shelter-id is required for shelter_admin accounts")
    if args.role == "verifier" and args.shelter_id:
        parser.error("Verifier accounts cannot be assigned a shelter")

    shelter_id = UUID(args.shelter_id) if args.shelter_id else None
    password = getpass.getpass("Password (min 12 characters): ")
    if len(password) < 12:
        parser.error("Password must be at least 12 characters.")

    initialize_database()
    with connect() as connection:
        if shelter_id and not connection.execute(
            "SELECT 1 FROM shelters WHERE id = %s", (shelter_id,)
        ).fetchone():
            parser.error("No shelter has that ID.")
        connection.execute(
            """
            INSERT INTO staff_users (id, email, password_hash, role, shelter_id)
            VALUES (%s, %s, %s, %s, %s)
            ON CONFLICT (email) DO UPDATE SET
              password_hash = EXCLUDED.password_hash,
              role = EXCLUDED.role,
              shelter_id = EXCLUDED.shelter_id
            """,
            (uuid4(), args.email.strip().lower(), hash_password(password), args.role, shelter_id),
        )
    print(f"Staff account ready: {args.email.strip().lower()} ({args.role})")


if __name__ == "__main__":
    main()
