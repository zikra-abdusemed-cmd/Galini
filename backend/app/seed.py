from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.models import Provider, SafetyPlanDefinition

DEMO_PROVIDERS = [
    {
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
    },
    {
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

SAFETY_ITEMS = [
    {
        "id": "secure-social",
        "group_name": "Accounts",
        "title": "Review important social media accounts",
        "why_it_helps": "Knowing who can see your posts, stories, and location can reduce unwanted contact.",
        "caution": "Changing privacy settings or blocking someone may be visible to a person who already has access to the account.",
        "related_route": "/assistant",
        "sort_order": 10,
    },
    {
        "id": "change-passwords",
        "group_name": "Accounts",
        "title": "Change passwords for accounts that may be compromised",
        "why_it_helps": "A new password can stop someone who already knows the old one from signing in.",
        "caution": "If someone shares or monitors the account, a password change may alert them. Consider your immediate safety first.",
        "related_route": "/assistant",
        "sort_order": 20,
    },
    {
        "id": "enable-mfa",
        "group_name": "Accounts",
        "title": "Turn on multi-factor authentication where it is available",
        "why_it_helps": "An extra sign-in step can make it harder for someone else to use the account.",
        "caution": "If the extra factor is a phone number or email the other person can access, they may still get in.",
        "related_route": None,
        "sort_order": 30,
    },
    {
        "id": "review-sessions",
        "group_name": "Accounts",
        "title": "Review active sessions and logged-in devices",
        "why_it_helps": "You can sign out devices you do not recognize, if it is safe to do so.",
        "caution": "Signing out another device may be noticed immediately.",
        "related_route": None,
        "sort_order": 40,
    },
    {
        "id": "recovery-contacts",
        "group_name": "Accounts",
        "title": "Check recovery email addresses and phone numbers",
        "why_it_helps": "Recovery details can be used to reset a password without your knowledge.",
        "caution": "Do not remove a recovery method if you are unsure you can still sign in afterwards.",
        "related_route": None,
        "sort_order": 50,
    },
    {
        "id": "trusted-contacts",
        "group_name": "Support",
        "title": "Identify trusted people you could contact",
        "why_it_helps": "Having a short list in mind can make it easier to ask for help if you choose to.",
        "caution": "Galini will not contact anyone for you.",
        "related_route": "/support",
        "sort_order": 60,
    },
    {
        "id": "preserve-evidence",
        "group_name": "Evidence",
        "title": "Preserve relevant evidence if it is safe",
        "why_it_helps": "Keeping copies of messages, posts, or account activity can help you decide later whether to seek support.",
        "caution": "Storing intimate images is your choice. Galini never requires them for guidance.",
        "related_route": "/evidence",
        "sort_order": 70,
    },
    {
        "id": "privacy-settings",
        "group_name": "Privacy",
        "title": "Review privacy and location settings",
        "why_it_helps": "Location tags, friend lists, and story audiences can share more than you intend.",
        "caution": "Some changes are visible to people who already follow or are connected to you.",
        "related_route": "/privacy",
        "sort_order": 80,
    },
    {
        "id": "explore-support",
        "group_name": "Support",
        "title": "Explore legal and psychosocial support options",
        "why_it_helps": "Professional support is optional. Browsing listings does not commit you to contacting anyone.",
        "caution": "Demo listings are samples, not verified referrals.",
        "related_route": "/support",
        "sort_order": 90,
    },
    {
        "id": "reporting-options",
        "group_name": "Reporting",
        "title": "Learn about reporting options",
        "why_it_helps": "Platforms and institutions may offer reporting channels. You decide whether any of them feel safe.",
        "caution": "Reporting can sometimes lead to contact from the other person or from institutions. There is no requirement to report.",
        "related_route": "/assistant",
        "sort_order": 100,
    },
]


def seed_reference_data(db: Session) -> None:
    if db.scalar(select(Provider.id).limit(1)) is None:
        for item in DEMO_PROVIDERS:
            db.add(Provider(**item))
    if db.scalar(select(SafetyPlanDefinition.id).limit(1)) is None:
        for item in SAFETY_ITEMS:
            db.add(SafetyPlanDefinition(**item))
    db.commit()
