import getpass
import sys

from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError

from app.database import SessionLocal
from app.core.security import hash_password
from app.models.user import User, UserRole
from app.models.audit_log import AuditLog


def create_first_proprietor():

    print("\n===================================")
    print(" DESIGNREIFY - FIRST OWNER SETUP")
    print("===================================\n")

    if SessionLocal is None:
        print("ERROR: Database is not configured.")
        sys.exit(1)

    # Collect account details.
    full_name = input("Proprietor full name: ").strip()
    email = input("Proprietor email: ").strip().lower()

    if not full_name:
        print("ERROR: Full name cannot be empty.")
        return

    if len(full_name) > 150:
        print("ERROR: Full name must be 150 characters or fewer.")
        return

    if not email or len(email) > 255 or "@" not in email:
        print("ERROR: Enter a valid email address.")
        return

    password = getpass.getpass("Create password: ")
    confirm_password = getpass.getpass("Confirm password: ")

    if password != confirm_password:
        print("ERROR: Passwords do not match.")
        return

    if len(password) < 12:
        print("ERROR: Password must contain at least 12 characters.")
        return

    if len(password) > 128:
        print("ERROR: Password must not exceed 128 characters.")
        return

    try:
        with SessionLocal() as db:

            with db.begin():

                # Prevent two simultaneous bootstrap attempts.
                db.execute(
                    text("SELECT pg_advisory_xact_lock(73120491)")
                )

                # Only one initial proprietor can be created.
                existing_owner = db.scalar(
                    select(User.id)
                    .where(User.role == UserRole.SUPER_ADMIN)
                    .limit(1)
                )

                if existing_owner:
                    print(
                        "\nERROR: A proprietor account already exists."
                    )
                    print("Initial setup is permanently closed.")
                    return

                # Check whether the email is already registered.
                existing_email = db.scalar(
                    select(User.id)
                    .where(User.email == email)
                )

                if existing_email:
                    print("\nERROR: This email is already registered.")
                    return

                # Create the proprietor account.
                owner = User(
                    full_name=full_name,
                    email=email,
                    password_hash=hash_password(password),
                    role=UserRole.SUPER_ADMIN,
                    is_active=True,
                    is_verified=True,
                )

                db.add(owner)
                db.flush()

                # Record initial account creation.
                audit = AuditLog(
                    actor_user_id=None,
                    target_user_id=owner.id,
                    action="INITIAL_PROPRIETOR_CREATED",
                    entity_type="USER",
                    entity_id=str(owner.id),
                    details={
                        "email": email,
                        "role": "SUPER_ADMIN",
                        "method": "one_time_bootstrap",
                    },
                )

                db.add(audit)

        print("\n===================================")
        print(" PROPRIETOR CREATED SUCCESSFULLY")
        print("===================================")
        print(f"Name: {full_name}")
        print(f"Email: {email}")
        print("Role: SUPER_ADMIN")
        print("Account status: Active")
        print("\nYou can now log in to DesignReify.")

    except IntegrityError:
        print("\nERROR: Account creation failed.")
        print("The email may already be registered.")

    except Exception as error:
        print("\nERROR: Something went wrong.")
        print(type(error).__name__, str(error))


if __name__ == "__main__":
    create_first_proprietor()