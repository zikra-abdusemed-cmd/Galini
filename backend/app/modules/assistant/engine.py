"""Compose guidance using only the application's existing local documents."""

import json
from functools import cache
from pathlib import Path

from app.modules.assistant.matching import recognize
from app.shared.errors import AppError

KNOWLEDGE_PATH = Path(__file__).parent / "knowledge" / "sources.json"

_SAFETY = "src-immediate-safety"
_EVIDENCE = "src-evidence"

_INTENT_DOCUMENTS = {
    "intimate-image-threat": "src-intimate-images",
    "money-demand": "src-no-confrontation",
    "harassment-stalking": "src-harassment",
    "account-compromised": "src-account-security",
    "abusive-messages": "src-no-confrontation",
}
_SECTION_IDS = {
    _SAFETY: "immediate_safety",
    _EVIDENCE: "evidence",
    "src-intimate-images": "intimate_images",
    "src-no-confrontation": "actions",
    "src-harassment": "harassment",
    "src-account-security": "account_security",
}
_INTERPERSONAL = _INTENT_DOCUMENTS.keys() - {"account-compromised"}


def _validate_entries(entries: list, required_ids: set[str], text_fields: tuple[str, ...]) -> None:
    ids = set()
    for entry in entries:
        if any(not isinstance(entry[field], str) or not entry[field].strip() for field in text_fields):
            raise ValueError("Empty or invalid knowledge field")
        if entry["id"] in ids:
            raise ValueError("Duplicate knowledge identifier")
        ids.add(entry["id"])
    if not required_ids <= ids:
        raise ValueError("Missing required knowledge entry")


@cache
def load_knowledge() -> dict:
    """Validate and cache the static corpus after a successful read."""
    try:
        knowledge = json.loads(KNOWLEDGE_PATH.read_text(encoding="utf-8"))
        if not isinstance(knowledge["disclaimer"], str) or not knowledge["disclaimer"].strip():
            raise ValueError("Invalid guidance disclaimer")
        if not isinstance(knowledge["documents"], list) or not isinstance(knowledge["scenarios"], list):
            raise ValueError("Invalid knowledge lists")
        _validate_entries(knowledge["documents"], set(_SECTION_IDS), ("id", "title", "text"))
        _validate_entries(knowledge["scenarios"], set(_INTENT_DOCUMENTS), ("id", "title"))
        for scenario in knowledge["scenarios"]:
            if not isinstance(scenario["keywords"], list) or not all(
                isinstance(keyword, str) and keyword.strip() for keyword in scenario["keywords"]
            ):
                raise ValueError("Invalid scenario keywords")
    except (OSError, ValueError, KeyError, TypeError):
        raise AppError(
            503, "GUIDANCE_UNAVAILABLE", "Guidance is temporarily unavailable. Please try again later."
        ) from None
    return knowledge


def build_response(user_text: str, scenario_id: str | None = None) -> dict:
    """Use the selected scenario as structured context. Read no previous turns."""
    knowledge = load_knowledge()
    urgent, monitored, scores = recognize(user_text)
    ranked = sorted(scores, key=scores.__getitem__, reverse=True)
    selected = scenario_id if scenario_id in _INTENT_DOCUMENTS else None
    intents = list(dict.fromkeys([selected, *ranked])) if selected else ranked
    primary = selected
    if not primary and ranked and (len(ranked) == 1 or scores[ranked[0]] > scores[ranked[1]]):
        primary = ranked[0]

    intro, document_ids = _select_documents(intents, urgent, monitored)
    documents = {doc["id"]: doc for doc in knowledge["documents"]}
    sections = [
        {"id": _SECTION_IDS[doc_id], "title": documents[doc_id]["title"], "body": documents[doc_id]["text"]}
        for doc_id in document_ids
    ]
    sources = [{"id": doc_id, "title": documents[doc_id]["title"]} for doc_id in document_ids]
    body = [intro, *(f"{section['title']}\n{section['body']}" for section in sections), knowledge["disclaimer"]]

    return {
        "content": "\n\n".join(body),
        "sections": sections,
        "sources": sources,
        "scenario_id": primary,
        "disclaimer": knowledge["disclaimer"],
        "intro": intro,
    }


def _select_documents(intents: list[str], urgent: bool, monitored: bool) -> tuple[str, list[str]]:
    # Handle safety independently of intent and always use the conditional safety
    # text. Hold back device, account, contact and evidence steps in either case.
    if urgent:
        return "If this is happening now, consider your immediate safety first.", [_SAFETY]
    if monitored:
        return "If someone may be able to see what you do on this device, consider your immediate safety first.", [_SAFETY]
    if not intents:
        return (
            "If you want, choose a situation or describe your main concern in general terms. "
            "You can leave out names and other identifying details.",
            [_SAFETY],
        )

    document_ids = [_INTENT_DOCUMENTS[intent] for intent in intents]
    if _INTERPERSONAL.intersection(intents):
        document_ids.insert(0, _SAFETY)
        document_ids.append(_EVIDENCE)
    return "You can choose which of these options feels safe for you.", list(dict.fromkeys(document_ids))
