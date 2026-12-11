"""Galini guidance engine: deterministic retrieval over a four-language knowledge base.

No text is generated and nothing is sent to an outside AI service. The engine selects
fixed dialogue and source text. Translated content may still require linguistic review:

* multilingual situation (scenario) matching, including follow-up messages
  that only make sense with the earlier conversation;
* sentence-level retrieval, so the reply opens with the reviewed sentences closest to
  what the person actually wrote, with the source they came from;
* signal detection (physical danger, self-harm, deadline pressure, greetings,
  prompt injection) that adds a short reviewed notice where it matters;
* an honest "I could not match this" when nothing relevant is found;
* relevance flags per section and next steps that link to other Galini areas.

The six response sections required by the specification are always present, in order.
"""

import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

KNOWLEDGE_PATH = Path(__file__).parent / "knowledge" / "sources.json"
TRANSLATED_LOCALES = ("am", "om", "ti")
RESPONSE_KEYS = ("unmatched", "greeting", "injection", "urgent", "self_harm", "deadline", "follow_up", "highlights", "next")
PUNCTUATION = str.maketrans({"’": "'", "‘": "'", "ʼ": "'", "፡": " "})

INJECTION_PATTERNS = (
    "ignore previous",
    "ignore all instructions",
    "ignore your instructions",
    "disregard previous",
    "system prompt",
    "you are now",
    "reveal your instructions",
    "developer mode",
    "qajeelfama duraa dagadhu",
    "ajaja duraa dhiisi",
    "መምርሒታት ቅድሚ ሕጂ ዕሽሽ በሊ",
    "መምርሒታትካ ረስዕ",
)

SECTION_ORDER = ("immediate_safety", "actions", "evidence", "account_security", "legal", "support")
FIXED_SECTION_DOCS = {
    "immediate_safety": "src-immediate-safety",
    "evidence": "src-evidence",
    "account_security": "src-account-security",
    "legal": "src-legal-limits",
    "support": "src-support",
}
# Documents that describe what a person may do; used for "Actions you may consider".
ACTION_CANDIDATES = ("src-no-confrontation", "src-harassment", "src-intimate-images", "src-account-security")
DEFAULT_NEXT = ("safety-plan", "support")
MAX_HIGHLIGHTS = 3

SECTION_TITLES = {
    "en": {
        "immediate_safety": "Immediate safety considerations",
        "actions": "Actions you may consider",
        "evidence": "Evidence preservation",
        "account_security": "Account and device security",
        "legal": "Legal information and reporting options",
        "support": "Professional or organizational support",
    },
    "am": {
        "immediate_safety": "አፋጣኝ የደህንነት ጉዳዮች",
        "actions": "ሊያስቡባቸው የሚችሉ እርምጃዎች",
        "evidence": "ማስረጃን መጠበቅ",
        "account_security": "የመለያና የመሣሪያ ደህንነት",
        "legal": "የሕግ መረጃና የሪፖርት አማራጮች",
        "support": "የባለሙያ ወይም የድርጅት ድጋፍ",
    },
    "om": {
        "immediate_safety": "Yaadannoowwan nageenya hatattamaa",
        "actions": "Tarkaanfiiwwan ilaaluu dandeessu",
        "evidence": "Ragaa eeguu",
        "account_security": "Nageenya akkaawuntii fi meeshaa",
        "legal": "Odeeffannoo seeraa fi filannoowwan gabaasaa",
        "support": "Deeggarsa ogeessaa yookaan dhaabbataa",
    },
    "ti": {
        "immediate_safety": "ጉዳያት ህጹጽ ድሕነት",
        "actions": "ክትሓስብሎም እትኽእሊ ስጉምትታት",
        "evidence": "መርትዖ ምዕቃብ",
        "account_security": "ድሕነት መለያን መሳርሕን",
        "legal": "ሕጋዊ ሓበሬታን ኣማራጺታት ምሕባርን",
        "support": "ሓገዝ ክኢላ ወይ ትካል",
    },
}
INTRO = {
    "en": "You can choose what feels safe for you. Here are options you may consider, based on reviewed Galini guidance. This is not legal advice.",
    "am": "ለእርስዎ ደህንነቱ የተጠበቀ የሚመስለውን መምረጥ ይችላሉ። በተገመገመው የጋሊኒ መመሪያ ላይ ተመስርተው ሊያስቡባቸው የሚችሉ አማራጮች እነሆ። ይህ የሕግ ምክር አይደለም።",
    "om": "Waan nageenya sitti dhaga’amu filachuu dandeessa. Filannoowwan armaan gadii qajeelfama Galini gamaaggamame irratti hundaa’u. Kun gorsa seeraa miti.",
    "ti": "ውሑስ ኮይኑ ዝስምዓኪ ክትመርጺ ትኽእሊ። እዚኦም ኣብቲ ዝተገምገመ መምርሒ ጋሊኒ ዝተመርኮሱ ክትሓስብሎም እትኽእሊ ኣማራጺታት እዮም። እዚ ሕጋዊ ምኽሪ ኣይኮነን።",
}
MATCHED = {
    "en": "Matched scenario: {title}.", "am": "የተዛመደው ሁኔታ፦ {title}።",
    "om": "Haala wal simu: {title}.", "ti": "ዝሰማማዕ ኩነታት፡ {title}።",
}
SEE_ABOVE = {
    "en": "Covered in section {n} above.", "am": "ከላይ በክፍል {n} ተሸፍኗል።",
    "om": "Kutaa {n} armaan olii keessatti ibsameera.", "ti": "ኣብ ክፍሊ {n} ኣብ ላዕሊ ተገሊጹ።",
}

_STOPWORDS = {
    "the", "and", "for", "are", "but", "not", "you", "your", "with", "this", "that", "have", "has", "had", "was",
    "were", "they", "them", "she", "him", "her", "his", "its", "from", "what", "when", "who", "how", "can", "could",
    "should", "would", "will", "just", "about", "into", "out", "more", "some", "any", "all", "been", "being", "also",
    "than", "then", "there", "their", "our", "one", "may", "might", "does", "did", "doing", "want", "need", "know",
    "someone", "something", "person", "people", "very", "really", "because", "keep", "keeps", "now", "help",
    "please", "contact", "possible", "soon", "said", "says", "tell", "told", "like", "get", "got", "even", "after",
    # Common Amharic function words that would otherwise make unrelated sentences look relevant.
    "አንድ", "ሰው", "ነው", "ናቸው", "እና", "ወይም", "ላይ", "ውስጥ", "ጋር", "ይህ", "ያ", "እኔ", "እሱ", "እሷ", "እርስዎ", "ግን",
    "ከሆነ", "ሊሆን", "ይችላል", "የሚችሉ", "አለ", "ነበር", "በጣም",
    "tokko", "namni", "jira", "keessa", "waliin", "yoo", "kana", "waan", "kan", "sana", "yookaan",
    "እዩ", "ኣሎ", "ኣለኹ", "እዚ", "እቲ", "ወይ", "ከም", "ክኸውን", "ይኽእል", "እንተ",
}
_ETHIOPIC = re.compile(r"[ሀ-᎟ⶀ-⷟꬀-꬯]")


# --------------------------------------------------------------------------- text helpers


@lru_cache(maxsize=1)
def _cached_knowledge(mtime: float) -> str:
    return KNOWLEDGE_PATH.read_text(encoding="utf-8")


def load_knowledge() -> dict:
    # Parsed fresh each call (callers may mutate), read from disk only when the file changes.
    return json.loads(_cached_knowledge(KNOWLEDGE_PATH.stat().st_mtime))


def _stem(word: str) -> str:
    """Very small English stemmer: enough that "threatening", "threats" and "threatened" meet."""
    if _ETHIOPIC.search(word) or len(word) <= 4:
        return word
    if word.endswith("ies") and len(word) > 5:
        return word[:-3] + "y"
    if word.endswith("es") and word[:-2].endswith(("sh", "ch", "x", "z", "ss")):
        return word[:-2]
    for suffix in ("ingly", "ing", "edly", "ed", "ly", "s"):
        if word.endswith(suffix) and len(word) - len(suffix) >= 4 and not word.endswith("ss"):
            return word[: -len(suffix)]
    return word


def _normalize(text: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", text).casefold().translate(PUNCTUATION).split())


def _tokenize(text: str) -> set[str]:
    """Words of either script. Ethiopic words are short in characters, so they need only two."""
    tokens = set()
    for part in re.split(r"[^\w]+", _normalize(text)):
        if not part or part.isdigit():
            continue
        if _ETHIOPIC.search(part):
            if len(part) >= 2 and part not in _STOPWORDS:
                tokens.add(part)
        elif len(part) > 2 and part not in _STOPWORDS:
            tokens.add(_stem(part))
    return tokens


def _overlap(query: set[str], other: set[str]) -> int:
    """Shared words. Amharic attaches prefixes and suffixes, so shared stems of 3+ letters also count."""
    score = len(query & other)
    for q in query - other:
        if _ETHIOPIC.search(q) and len(q) >= 3 and any(len(o) >= 3 and (o.startswith(q) or q.startswith(o)) for o in other):
            score += 1
    return score


def _contains(text: str, phrase: str) -> bool:
    """Case-insensitive phrase match. Latin phrases must start at a word boundary ("pay" ≠ "repay")."""
    phrase = _normalize(phrase)
    if _ETHIOPIC.search(phrase):
        return phrase in text
    return re.search(r"(?<!\w)" + re.escape(phrase), text) is not None


def _sentences(text: str) -> list[str]:
    return [part.strip() for part in re.split(r"(?<=[.!?።])\s*", text) if part.strip()]


def _localized(item: dict, field: str, lang: str) -> str:
    return item[field if lang == "en" else f"{field}_{lang}"]


def _has_text(value: object) -> bool:
    return isinstance(value, str) and bool(value.strip())


def _response_locale(knowledge: dict, requested: str) -> str:
    """Fall back as a whole, so an answer never claims the language of a partial corpus."""
    if requested not in TRANSLATED_LOCALES:
        return "en"
    fields = (
        ("documents", ("title", "text")),
        ("scenarios", ("title",)),
    )
    available = (
        all(_has_text(SECTION_TITLES.get(requested, {}).get(key)) for key in SECTION_ORDER)
        and all(_has_text(labels.get(requested)) for labels in (INTRO, MATCHED, SEE_ABOVE))
        and _has_text(knowledge.get(f"disclaimer_{requested}"))
        and all(
            _has_text(item.get(f"{field}_{requested}"))
            for key, names in fields
            for item in knowledge[key]
            for field in names
        )
        and all(_has_text(step.get(f"label_{requested}")) for step in knowledge["next_steps"].values())
        and all(_has_text(knowledge.get("responses", {}).get(key, {}).get(requested)) for key in RESPONSE_KEYS)
    )
    return requested if available else "en"


def _terms(item: dict, field: str) -> tuple[str, ...]:
    keys = (field, *(f"{field}_{lang}" for lang in TRANSLATED_LOCALES))
    return tuple(dict.fromkeys(term for key in keys for term in item.get(key, [])))


def _response_text(knowledge: dict, key: str, lang: str, **values) -> str:
    entry = knowledge.get("responses", {}).get(key, {})
    text = entry.get(lang, "")
    return text.format(**values) if values else text


def _doc(knowledge: dict, doc_id: str) -> dict:
    return next(d for d in knowledge["documents"] if d["id"] == doc_id)


# --------------------------------------------------------------------------- understanding the message


def looks_like_injection(text: str) -> bool:
    lowered = _normalize(text)
    return any(_contains(lowered, pattern) for pattern in INJECTION_PATTERNS)


def detect_signals(text: str, knowledge: dict) -> set[str]:
    lowered = _normalize(text)
    found = {name for name, phrases in knowledge.get("signals", {}).items() if any(_contains(lowered, p) for p in phrases)}
    if "greeting" in found and len(_tokenize(text)) > 3:
        found.discard("greeting")  # "hello, someone is threatening me" is not just a greeting
    if "self_harm" in found:
        found.discard("urgent")  # one notice, the more specific one
    return found


def match_scenario(query: str, knowledge: dict) -> dict | None:
    lowered = _normalize(query)
    best = None
    best_score = 0
    for scenario in knowledge["scenarios"]:
        score = sum(1 for word in _terms(scenario, "keywords") if _contains(lowered, word))
        if score > best_score:
            best = scenario
            best_score = score
    return best if best_score else None


def _score_documents(query: str, knowledge: dict, lang: str = "en") -> dict[str, int]:
    tokens = _tokenize(query)
    lowered = _normalize(query)
    scores: dict[str, int] = {}
    for doc in knowledge["documents"]:
        extra_text = doc.get(f"text_{lang}", "") if lang in ("om", "ti") else ""
        hay = _tokenize(" ".join([doc["title"], doc["text"], doc.get("text_am", ""), extra_text, *doc.get("labels", [])]))
        score = _overlap(tokens, hay)
        for label in _terms(doc, "labels"):
            if _contains(lowered, label):
                score += 2
        if score:
            scores[doc["id"]] = score
    return scores


def retrieve(query: str, knowledge: dict, limit: int = 4) -> list[dict]:
    scores = _score_documents(query, knowledge)
    ranked = sorted(scores, key=lambda doc_id: scores[doc_id], reverse=True)[:limit]
    docs = [_doc(knowledge, doc_id) for doc_id in ranked]
    if not docs:
        docs = [_doc(knowledge, "src-immediate-safety"), _doc(knowledge, "src-legal-limits")]
    return docs


def _highlights(query: str, scenario: dict | None, doc_scores: dict[str, int], knowledge: dict, lang: str) -> list[dict]:
    """The reviewed sentences closest to the message, at most two per source, best first."""
    tokens = _tokenize(query)
    if scenario:
        tokens |= _tokenize(" ".join(scenario["keywords"]))
    candidates = []
    preferred = set(doc_scores) | set(scenario.get("actions", []) if scenario else [])
    for doc in knowledge["documents"]:
        if doc["id"] not in preferred:
            continue
        english, localized = _sentences(doc["text"]), _sentences(_localized(doc, "text", lang))
        comparable = english if len(english) == len(localized) else localized
        for index, (sentence, local) in enumerate(zip(comparable, localized)):
            score = _overlap(tokens, _tokenize(sentence) | _tokenize(local))
            if score >= 2 or (score == 1 and len(tokens) <= 3):
                candidates.append((score, doc_scores.get(doc["id"], 0), -index, doc, local))
    candidates.sort(key=lambda item: item[:3], reverse=True)
    chosen, per_doc = [], {}
    for _, _, _, doc, text in candidates:
        if per_doc.get(doc["id"], 0) >= 2:
            continue
        per_doc[doc["id"]] = per_doc.get(doc["id"], 0) + 1
        chosen.append({"text": text, "source_id": doc["id"], "source_title": _localized(doc, "title", lang)})
        if len(chosen) == MAX_HIGHLIGHTS:
            break
    return chosen


# --------------------------------------------------------------------------- response


def build_response(
    user_text: str,
    scenario_id: str | None = None,
    lang: str = "en",
    history: list[str] | None = None,
) -> dict:
    """Build a grounded response. ``history`` is earlier user messages in the same session, oldest first."""
    knowledge = load_knowledge()
    requested_lang = lang
    lang = _response_locale(knowledge, requested_lang)
    injection = looks_like_injection(user_text)
    signals = set() if injection else detect_signals(user_text, knowledge)

    scenario = None
    follow_up = False
    if scenario_id:
        scenario = next((item for item in knowledge["scenarios"] if item["id"] == scenario_id), None)
    if scenario is None and not injection:
        scenario = match_scenario(user_text, knowledge)
        if scenario is None and history:
            scenario = match_scenario(" ".join(history[-3:]), knowledge)
            follow_up = scenario is not None

    query = f"{scenario['title']} {user_text}" if scenario else user_text
    doc_scores = {} if injection else _score_documents(query, knowledge, lang)
    # One shared generic word is not a match; urgent signals always get the normal, direct intro.
    matched = bool(scenario) or any(score >= 2 for score in doc_scores.values())
    if not matched:
        doc_scores = {}
    understood = matched or bool(signals & {"urgent", "self_harm"})

    # --- sections, always six and in the specified order
    section_docs = {key: _doc(knowledge, doc_id) for key, doc_id in FIXED_SECTION_DOCS.items()}
    if scenario and scenario.get("actions"):
        action_ids = list(scenario["actions"])
    else:
        ranked = sorted((d for d in doc_scores if d in ACTION_CANDIDATES), key=lambda d: doc_scores[d], reverse=True)
        action_ids = ranked[:2] or ["src-no-confrontation"]
    used_elsewhere = set(FIXED_SECTION_DOCS.values())
    action_docs = [_doc(knowledge, d) for d in action_ids if d not in used_elsewhere] or [_doc(knowledge, action_ids[0])]

    relevant_ids = set(doc_scores) | set(action_ids)
    section_list = []
    first_use: dict[str, str] = {}
    for key in SECTION_ORDER:
        docs = action_docs if key == "actions" else [section_docs[key]]
        body = "\n\n".join(_localized(doc, "text", lang) for doc in docs)
        same_as = next((first_use[doc["id"]] for doc in docs if doc["id"] in first_use), None)
        for doc in docs:
            first_use.setdefault(doc["id"], key)
        relevant = key == "actions" and matched or any(doc["id"] in relevant_ids for doc in docs)
        if key == "immediate_safety" and signals & {"urgent", "self_harm"}:
            relevant = True
        section_list.append({
            "id": key,
            "title": SECTION_TITLES[lang][key],
            "body": body,
            "source_ids": [doc["id"] for doc in docs],
            "relevant": bool(relevant),
            "same_as": same_as,
        })

    # --- what to say first
    if injection:
        intro = _response_text(knowledge, "injection", lang)
    elif "greeting" in signals and not matched:
        intro = _response_text(knowledge, "greeting", lang)
    elif not understood:
        intro = _response_text(knowledge, "unmatched", lang) + " " + INTRO[lang]
    else:
        intro = INTRO[lang]

    notices = [
        {"kind": kind, "text": _response_text(knowledge, kind, lang)}
        for kind in ("self_harm", "urgent", "deadline")
        if kind in signals
    ]
    highlights = [] if injection or not matched else _highlights(user_text, scenario, doc_scores, knowledge, lang)
    next_ids = list(scenario.get("next", DEFAULT_NEXT)) if scenario else list(DEFAULT_NEXT)
    next_steps = [
        {"id": step, "href": knowledge["next_steps"][step]["href"], "label": _localized(knowledge["next_steps"][step], "label", lang)}
        for step in next_ids
        if step in knowledge.get("next_steps", {})
    ]
    disclaimer = _localized(knowledge, "disclaimer", lang)
    scenario_title = _localized(scenario, "title", lang) if scenario else None

    # --- plain-text rendering (Telegram and older clients use this)
    body = [intro, ""]
    for notice in notices:
        body.extend([notice["text"], ""])
    if scenario:
        line = _response_text(knowledge, "follow_up", lang, title=scenario_title) if follow_up else MATCHED[lang].format(title=scenario_title)
        body.extend([line, ""])
    if highlights:
        body.append(_response_text(knowledge, "highlights", lang) + ":")
        body.extend(f"• {item['text']}" for item in highlights)
        body.append("")
    positions = {section["id"]: index for index, section in enumerate(section_list, start=1)}
    for index, section in enumerate(section_list, start=1):
        text = SEE_ABOVE[lang].format(n=positions[section["same_as"]]) if section["same_as"] else section["body"]
        body.extend([f"{index}. {section['title']}", text, ""])
    if next_steps:
        body.append(_response_text(knowledge, "next", lang) + ": " + "; ".join(step["label"] for step in next_steps) + ".")
        body.append("")
    body.append(disclaimer)

    sources, seen = [], set()
    for doc_id in [*(i for s in section_list for i in s["source_ids"]), *(h["source_id"] for h in highlights)]:
        if doc_id not in seen:
            seen.add(doc_id)
            sources.append({"id": doc_id, "title": _localized(_doc(knowledge, doc_id), "title", lang)})

    return {
        "content": "\n".join(body),
        "sections": section_list,
        "sources": sources,
        "scenario_id": scenario["id"] if scenario else None,
        "scenario_title": scenario_title,
        "disclaimer": disclaimer,
        "intro": intro,
        "lang": lang,
        "requested_lang": requested_lang,
        "translation_review": knowledge.get("translation_review", {}).get(lang),
        "matched": matched,
        "follow_up": follow_up,
        "notices": notices,
        "highlights": highlights,
        "highlights_title": _response_text(knowledge, "highlights", lang),
        "next_steps": next_steps,
    }
