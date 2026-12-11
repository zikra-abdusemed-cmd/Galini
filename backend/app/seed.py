"""Source-documented Ethiopian support-directory records; never seed demo providers."""
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.models import ConsultationRequest, Provider

REVIEWED_ON = date(2026, 12, 11)
REVIEW_DUE = (REVIEWED_ON + timedelta(days=90)).isoformat()
UNHCR_SOURCE = "https://help.unhcr.org/ethiopia/services/violence/"
EWLA_SOURCE = "https://ewla-et.org/contact-us/"
AWSAD_SOURCE = "https://awsadethiopia.org.et/contact/"
UNFPA_EWLA_SOURCE = "https://ethiopia.unfpa.org/en/news/hotline-service-helping-gbv-survivors-seek-legal-aid-protection"
SETAWEET_CLOSED_SOURCE = "https://t.me/s/setaweet?q=%23SupportSurvivors"


def _provider(**values) -> dict:
    values.setdefault("languages", "Not published by source")
    values.setdefault("contact_method", "No current contact details confirmed")
    values.setdefault("availability", "Not confirmed; contact the organization before travelling")
    values.setdefault("accessibility", "Not published by source")
    values.setdefault("verified", values.get("verification_status") == "DIRECTLY_VERIFIED")
    values.setdefault("demonstration", False)
    values.setdefault("last_verified", REVIEWED_ON.isoformat())
    values.setdefault("review_due", REVIEW_DUE)
    values.setdefault("verification_method", "Official website or named institutional source reviewed online; no direct call or visit")
    values.setdefault("direct_verification_date", None)
    values.setdefault("phone_verification_status", "PENDING_VERIFICATION")
    values.setdefault("email_verification_status", "PENDING_VERIFICATION")
    return values


SOURCE_PROVIDERS = [
    _provider(
        id="provider_ewla", name="Ethiopian Women Lawyers Association (EWLA)",
        service_type="legal-assistance",
        description="EWLA's current website describes free legal advice and representation for women and girls, rights education, advocacy, and referral linkages. UNFPA reported in February 2023 that EWLA operated the 7711 hotline for legal aid and referrals; current hotline availability and hours have not been directly confirmed.",
        service_area="Ethiopia; headquarters and several regional offices are listed on the official site",
        languages="Not confirmed for the current main-office service",
        contact_method="EWLA headquarters; ask about current services and hotline availability",
        availability="Not published",
        accessibility="Ask EWLA about language, access, and eligibility for the service you need",
        verified=False, demonstration=False, phone_number="+251115508783", email="info@ewla-et.org",
        website="https://ewla-et.org/", eligibility_information="Current public information describes services for women and girls; eligibility for a specific service should be confirmed directly.",
        verification_source=EWLA_SOURCE, source_publication_date=None,
        verification_status="SOURCE_CHECKED", phone_verification_status="SOURCE_CHECKED",
        email_verification_status="SOURCE_CHECKED",
    ),
    _provider(
        id="provider_awsad", name="Association for Women's Sanctuary and Development (AWSAD)",
        service_type="shelter",
        description="AWSAD's official website describes survivor-centred safe shelter and care, including medical and psychological support, legal aid, and rehabilitation/empowerment. AWSAD reports six safe houses across Ethiopia but does not publish their addresses or an admission procedure on the cited pages.",
        service_area="Addis Ababa office; AWSAD describes safe houses across Ethiopia without publishing individual locations",
        languages="Not published by source", contact_method="Email AWSAD to ask about safe access, admission, and current availability",
        availability="Not published; confirm directly before travelling",
        accessibility="Ask AWSAD directly; no detailed accessibility information was published on the cited pages",
        verified=False, demonstration=False, phone_number="+251955938466", email="awsad950@gmail.com",
        website="https://awsadethiopia.org.et/", eligibility_information="Admission criteria and referral procedure are not published in the cited material; confirm directly with AWSAD.",
        verification_source=AWSAD_SOURCE, source_publication_date=None,
        verification_status="SOURCE_CHECKED", phone_verification_status="SOURCE_CHECKED",
        email_verification_status="SOURCE_CHECKED",
    ),
    _provider(
        id="provider_unhcr_ethiopia_gbv", name="UNHCR Ethiopia GBV support information",
        service_type="gbv-survivor-support",
        description="The UNHCR Ethiopia page advises people facing GBV in Addis Ababa to contact its call centre and describes referral to health, psychosocial, and legal services with survivor consent. The page also names Menelik II and Gandhi Memorial hospital One-Stop Centres. This is published information, not a Galini partnership or referral agreement.",
        service_area="Addis Ababa",
        languages="Not published on the cited page",
        contact_method="Call the UNHCR Ethiopia call centre for GBV support information in Addis Ababa",
        availability="Monday–Thursday 08:30–17:00; Friday until 14:00 (as printed on the source page)",
        accessibility="Ask the call centre about access, language, and eligibility",
        verified=False, demonstration=False, phone_number="0905012823", email=None,
        website=UNHCR_SOURCE, eligibility_information="The page addresses people facing GBV in Addis Ababa; it does not state that eligibility is limited to refugees.",
        verification_source=UNHCR_SOURCE, source_publication_date="2026-12-06",
        verification_status="SOURCE_CHECKED", phone_verification_status="SOURCE_CHECKED",
    ),
    _provider(
        id="provider_menelik_one_stop", name="Menelik II Comprehensive Specialized Hospital – One-Stop Centre",
        service_type="medical",
        description="UNHCR Ethiopia's page names this Addis Ababa One-Stop Centre and describes healthcare, counselling/support, short-term safe-space services, shelter referrals, and access to police/prosecutor services. Current onsite availability and referral procedure have not been directly confirmed.",
        service_area="Addis Ababa", languages="Not published by source",
        contact_method="No current direct hospital contact details verified in this directory",
        availability="Pending direct confirmation; the UNHCR source identifies the centre but current hours are not published",
        accessibility="Not published by source", verified=False, demonstration=False,
        phone_number=None, email=None, website=None,
        eligibility_information="Ask the hospital or an authorized service representative about current eligibility and referral steps.",
        verification_source=UNHCR_SOURCE, source_publication_date="2026-12-06",
        verification_status="PENDING_VERIFICATION",
    ),
    _provider(
        id="provider_gandhi_one_stop", name="Gandhi Memorial Hospital – One-Stop Centre",
        service_type="medical",
        description="UNHCR Ethiopia's page names this Addis Ababa One-Stop Centre and describes healthcare, counselling/support, short-term safe-space services, shelter referrals, and access to police/prosecutor services. Current onsite availability and referral procedure have not been directly confirmed.",
        service_area="Addis Ababa", languages="Not published by source",
        contact_method="No current direct hospital contact details verified in this directory",
        availability="Pending direct confirmation; the UNHCR source identifies the centre but current hours are not published",
        accessibility="Not published by source", verified=False, demonstration=False,
        phone_number=None, email=None, website=None,
        eligibility_information="Ask the hospital or an authorized service representative about current eligibility and referral steps.",
        verification_source=UNHCR_SOURCE, source_publication_date="2026-12-06",
        verification_status="PENDING_VERIFICATION",
    ),
    _provider(
        id="provider_setawit", name="Setaweet Movement (current survivor services pending verification)",
        service_type="psychosocial",
        description="UNFPA reported in 2023 that EWLA referred callers to Setaweet for psychological support. Setaweet Movement later announced that its Alegnta 6388 hotline was discontinued in February 2025 and said it would continue supporting survivors through other means. Galini has not verified current services or a current contact channel; do not call 6388 as an active service.",
        service_area="Addis Ababa (historic hotline service; current coverage unknown)",
        languages="Not confirmed", contact_method="No current survivor-support contact verified; 6388 hotline is inactive",
        availability="Current service availability pending confirmation",
        accessibility="Not confirmed", verified=False, demonstration=False,
        phone_number=None, email=None, website="https://www.setaweet.com/",
        eligibility_information="Current programmes, eligibility, and non-hotline contact procedures are not confirmed.",
        verification_source=UNFPA_EWLA_SOURCE, source_publication_date="2023-02-27",
        verification_status="PENDING_VERIFICATION",
        verification_method="UNFPA 2023 service report and Setaweet Movement's public notice that the 6388 hotline was discontinued in February 2025; no current service directly confirmed",
    ),
]


def _retire_demo_rows(db: Session) -> None:
    rows = db.scalars(select(Provider).where(
        (Provider.demonstration.is_(True))
        | Provider.id.like("provider_demo_%")
        | Provider.name.ilike("demo%")
        | Provider.email.ilike("%.invalid")
    )).all()
    for row in rows:
        has_history = db.scalar(select(ConsultationRequest.id).where(ConsultationRequest.provider_id == row.id).limit(1))
        if has_history:
            row.name = "Retired demonstration listing"
            row.description = "Inactive legacy demo listing. Not a real organization or available service."
            row.service_area = "Not applicable"
            row.languages = "Not confirmed"
            row.contact_method = ""
            row.availability = "Not applicable"
            row.phone_number = row.email = row.website = None
            row.verified = False
            row.demonstration = True
            row.verification_status = "INACTIVE"
        else:
            db.delete(row)


def seed_support_providers(db: Session) -> None:
    """Remove production-visible demo records and insert source-backed directory entries."""
    _retire_demo_rows(db)
    for item in SOURCE_PROVIDERS:
        existing = db.get(Provider, item["id"])
        if existing is None:
            db.add(Provider(**item))
        elif existing.verification_status.lower() in {"official_published_source", "unverified"} or not existing.source_publication_date and existing.id == "provider_unhcr_ethiopia_gbv":
            for key, value in item.items():
                setattr(existing, key, value)
    db.commit()


# Compatibility name used by the existing app startup hook.
seed_demo_providers = seed_support_providers
