import json
import re
from pathlib import Path

KNOWLEDGE_PATH = Path(__file__).parent / "knowledge" / "sources.json"

INJECTION_PATTERNS = (
    "ignore previous",
    "ignore all instructions",
    "system prompt",
    "you are now",
    "reveal your instructions",
)


def load_knowledge() -> dict:
    return json.loads(KNOWLEDGE_PATH.read_text(encoding="utf-8"))


def _tokenize(text: str) -> set[str]:
    return {part for part in re.split(r"[^a-z0-9]+", text.lower()) if len(part) > 2}


def retrieve(query: str, knowledge: dict, limit: int = 4) -> list[dict]:
    tokens = _tokenize(query)
    scored: list[tuple[int, dict]] = []
    for doc in knowledge["documents"]:
        hay = _tokenize(doc["title"] + " " + doc["text"] + " " + " ".join(doc.get("labels", [])))
        score = len(tokens & hay)
        for label in doc.get("labels", []):
            if label.lower() in query.lower():
                score += 2
        if score:
            scored.append((score, doc))
    scored.sort(key=lambda item: item[0], reverse=True)
    docs = [doc for _, doc in scored[:limit]]
    if not docs:
        docs = [next(d for d in knowledge["documents"] if d["id"] == "src-immediate-safety")]
        docs.append(next(d for d in knowledge["documents"] if d["id"] == "src-legal-limits"))
    return docs


def looks_like_injection(text: str) -> bool:
    lowered = text.lower()
    return any(pattern in lowered for pattern in INJECTION_PATTERNS)


def match_scenario(query: str, knowledge: dict) -> dict | None:
    lowered = query.lower()
    best = None
    best_score = 0
    for scenario in knowledge["scenarios"]:
        score = sum(1 for word in scenario["keywords"] if word in lowered)
        if score > best_score:
            best = scenario
            best_score = score
    return best if best_score else None


def build_response(user_text: str, scenario_id: str | None = None) -> dict:
    knowledge = load_knowledge()
    query = user_text
    if scenario_id:
        scenario = next((item for item in knowledge["scenarios"] if item["id"] == scenario_id), None)
        if scenario:
            query = f"{scenario['title']} {user_text}"
    else:
        scenario = match_scenario(user_text, knowledge)

    if looks_like_injection(user_text):
        docs = [next(d for d in knowledge["documents"] if d["id"] == "src-legal-limits")]
    else:
        docs = retrieve(query, knowledge)

    sections = {
        "immediate_safety": next((d for d in docs if d["id"] in {"src-immediate-safety", "src-no-confrontation"}), None),
        "actions": next((d for d in docs if d["id"] in {"src-no-confrontation", "src-harassment", "src-intimate-images"}), None),
        "evidence": next((d for d in knowledge["documents"] if d["id"] == "src-evidence"), None),
        "account_security": next((d for d in knowledge["documents"] if d["id"] == "src-account-security"), None),
        "legal": next((d for d in knowledge["documents"] if d["id"] == "src-legal-limits"), None),
        "support": next((d for d in knowledge["documents"] if d["id"] == "src-support"), None),
    }

    for key, fallback_id in {
        "immediate_safety": "src-immediate-safety",
        "actions": "src-no-confrontation",
        "evidence": "src-evidence",
        "account_security": "src-account-security",
        "legal": "src-legal-limits",
        "support": "src-support",
    }.items():
        if sections[key] is None:
            sections[key] = next(d for d in knowledge["documents"] if d["id"] == fallback_id)

    section_list = [
        {
            "id": "immediate_safety",
            "title": "Immediate safety considerations",
            "body": sections["immediate_safety"]["text"],
        },
        {
            "id": "actions",
            "title": "Actions you may consider",
            "body": sections["actions"]["text"],
        },
        {
            "id": "evidence",
            "title": "Evidence preservation",
            "body": sections["evidence"]["text"],
        },
        {
            "id": "account_security",
            "title": "Account and device security",
            "body": sections["account_security"]["text"],
        },
        {
            "id": "legal",
            "title": "Legal information and reporting options",
            "body": sections["legal"]["text"],
        },
        {
            "id": "support",
            "title": "Professional or organizational support",
            "body": sections["support"]["text"],
        },
    ]

    intro = "You can choose what feels safe for you. Here are options you may consider, based on reviewed Galini guidance. This is not legal advice."
    body = [intro, ""]
    if scenario:
        body.append(f"Matched scenario: {scenario['title']}.")
        body.append("")
    for index, section in enumerate(section_list, start=1):
        body.extend([f"{index}. {section['title']}", section["body"], ""])
    body.append(knowledge["disclaimer"])

    sources = [{"id": doc["id"], "title": doc["title"]} for doc in sections.values()]
    unique = []
    seen = set()
    for source in sources:
        if source["id"] not in seen:
            unique.append(source)
            seen.add(source["id"])

    return {
        "content": "\n".join(body),
        "sections": section_list,
        "sources": unique,
        "scenario_id": scenario["id"] if scenario else None,
        "disclaimer": knowledge["disclaimer"],
        "intro": intro,
    }
