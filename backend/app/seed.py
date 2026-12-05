"""Reference data Galini needs on a fresh database (the safety-plan checklist lives in safety_plan/content.py)."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.models import Provider

DEMO_PROVIDERS = [
    {
        "id": "provider_demo_protection",
        "name": "Demo — Women's protection organization",
        "service_type": "protection",
        "description": "Demonstration listing of a community protection organization. Contact details are not real.",
        "service_area": "Addis Ababa (demo)",
        "languages": "English, Amharic",
        "contact_method": "demo-only@example.invalid",
        "availability": "Weekdays, demonstration hours only",
        "accessibility": "Information not independently verified",
        "verified": False,
        "demonstration": True,
    },
    {
        "id": "provider_demo_legal_clinic",
        "name": "Demo — Legal information clinic",
        "service_type": "legal",
        "description": "Demonstration profile for a legal information clinic. This is not a licensed firm and does not provide legal advice.",
        "service_area": "National (demo)",
        "languages": "English, Amharic",
        "contact_method": "legal-demo@example.invalid",
        "availability": "By request (demo)",
        "accessibility": "Remote enquiry form (demo)",
        "verified": False,
        "demonstration": True,
    },
    {
        "id": "provider_demo_counseling_collective",
        "name": "Demo — Psychosocial counseling collective",
        "service_type": "counseling",
        "description": "Demonstration listing for counseling support. Do not treat this as a verified therapist directory.",
        "service_area": "Remote / in-person (demo)",
        "languages": "English, Amharic, Afaan Oromoo (listed for demo only)",
        "contact_method": "care-demo@example.invalid",
        "availability": "Limited demonstration slots",
        "accessibility": "Wheelchair access unknown",
        "verified": False,
        "demonstration": True,
        "demonstration": True,
    },
    {
        "id": "provider_demo_civil_society",
        "name": "Demo — Civil society digital rights desk",
        "service_type": "civil-society",
        "description": "Demonstration listing for digital-rights support. Credentials and availability are fictional samples.",
        "service_area": "Online (demo)",
        "languages": "English",
        "contact_method": "rights-demo@example.invalid",
        "availability": "Email response (demo)",
        "accessibility": "Website (demo)",
        "verified": False,
        "demonstration": True,
    },
]


def seed_demo_providers(db: Session) -> None:
    """Give the Support Network clearly labelled sample listings when no real providers exist yet.

    Runs on every startup (production included), independent of demo sign-in: without it the
    directory is empty. Every listing is marked demonstration=True and verified=False, and the
    UI labels them as such. Real, verified providers can be added later; nothing is added once
    the table has any rows.
    """
    if db.scalar(select(Provider.id).limit(1)) is None:
        db.add_all(Provider(**item) for item in DEMO_PROVIDERS)
        db.commit()
