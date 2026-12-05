"""Deterministic recognition rules for the local guidance corpus.

The Amharic phrases are draft recognition vocabulary for native-speaker and
survivor-safety review. They do not translate responses or diagnose incidents.
"""

import re
import unicodedata


_CLAUSE_BREAK = re.compile(r"[.!?;:\n።፧፤]+|\b(?:but|however|and now|ግን)\b")
_WORD = re.compile(r"[^\W_]+")
_NEGATION = re.compile(r"\b(?:no|not|never|without)\b(?! (?:only|just|sure|doubt)\b)")
_HISTORICAL = re.compile(r"\b(?:last (?:week|month|year)|yesterday|\w+ ago|used to|ትናንት|ባለፈው ዓመት)\b")
_HYPOTHETICAL = re.compile(r"^(?:what if|if|suppose|imagine)\b")
_CONTRACTIONS = {"isn't": "is not", "aren't": "are not", "wasn't": "was not", "weren't": "were not",
                 "hasn't": "has not", "haven't": "have not", "didn't": "did not", "don't": "do not"}
_CONTRACTION = re.compile(r"\b(?:" + "|".join(_CONTRACTIONS) + r")\b")


def _clauses(text: str) -> tuple[str, ...]:
    text = unicodedata.normalize("NFKC", text).casefold().replace("’", "'")
    text = _CONTRACTION.sub(lambda match: _CONTRACTIONS[match.group()], text)
    return tuple(" ".join(_WORD.findall(clause)) for clause in _CLAUSE_BREAK.split(text))


def _phrases(*phrases: str) -> re.Pattern[str]:
    return re.compile(r"\b(?:" + "|".join(re.escape(phrase) for phrase in phrases) + r")\b")


_URGENT = _phrases(
    "in immediate danger", "in physical danger", "outside my door right now", "at my door right now",
    "breaking in right now", "trying to break in", "attacking me now", "has a weapon right now",
    "i am not safe right now", "መሳሪያ ይዞ በሬ ላይ ነው", "አሁን አደጋ ላይ ነኝ",
)
_MONITORING = _phrases(
    "installed spyware", "spyware on my phone", "spyware on my device", "phone has spyware",
    "installed stalkerware", "monitoring my phone", "monitors my phone", "phone is being monitored",
    "monitoring my device", "monitoring my account", "tracking my phone", "tracks my location",
    "can see my screen", "can read my messages", "installed a tracker", "my phone is being tracked",
    "ስልኬን እየተከታተለ ነው", "ስልኬን እየሰለለ ነው", "መልእክቶቼን ያነባል",
)

# Each group contributes once per clause. Weight 4 is a direct signal.
# Weight 2 plus a related weight 1 can corroborate a concern in the same clause.
_INTENTS = {
    "intimate-image-threat": (
        (4, _phrases("sextortion", "leak my nudes", "posted my nudes", "shared my nudes",
                     "publish private images", "share my private photos", "shared my intimate photos",
                     "posted my intimate pictures", "sent my private pictures",
                     "የግል ፎቶዎቼን ሊያሰራጭ", "የግል ፎቶዎቼን አሰራጨ")),
        (2, _phrases("private images", "private pictures", "private photos", "intimate images", "nudes",
                     "የግል ፎቶዎቼን")),
        (1, _phrases("threatening to share", "threatening to publish", "posted without permission",
                     "shared without my consent", "ሊያሰራጭ ዛተ")),
    ),
    "money-demand": (
        (4, _phrases("demanding money", "pay or else", "pay to stay quiet", "want money to stay quiet",
                     "asked for money to keep quiet", "demanded payment", "blackmail", "blackmailing",
                     "ገንዘብ ካልከፈልኩ", "ገንዘብ እንድከፍል አስፈራራኝ")),
    ),
    "harassment-stalking": (
        (4, _phrases("keeps texting", "keep texting me", "keeps messaging", "won t stop messaging",
                     "won t stop texting", "repeated unwanted messages", "stalking me", "followed me home",
                     "harassing me", "harrassing me", "ደጋግሞ ይጽፍልኛል", "እያስቸገረኝ ነው")),
        (2, _phrases("unwanted contact", "unwanted messages", "keeps contacting")),
        (1, _phrases("every day", "repeatedly", "from new numbers", "በየቀኑ")),
    ),
    "account-compromised": (
        (4, _phrases("hacked my account", "account was hacked", "account got hacked", "account hacked",
                     "account was hackd", "account was compromised", "broke into my account",
                     "logged into my account", "unknown login", "unrecognized login",
                     "changed my recovery email", "መለያዬ ተጠለፈ", "መለያዬ ተሰረቀ", "አካውንቴ ተጠለፈ",
                     "አካውንቴ hacked", "account ተጠለፈ")),
    ),
    "abusive-messages": (
        (4, _phrases("threatened me", "threatening me", "threatened to hurt me", "threatening messages",
                     "abusive messages", "death threat", "i will hurt you", "i ll hurt you",
                     "i will kill you", "አስፈራራኝ", "እገድልሃለሁ", "እገድልሻለሁ")),
    ),
}


def _matches(pattern: re.Pattern[str], clause: str) -> bool:
    for match in pattern.finditer(clause):
        prefix = " ".join(clause[:match.start()].split()[-3:])
        if not _NEGATION.search(prefix):
            return True
    return False


def recognize(text: str) -> tuple[bool, bool, dict[str, int]]:
    all_clauses = _clauses(text)
    clauses = tuple(clause for clause in all_clauses if not _HYPOTHETICAL.search(clause))
    urgent = any(_matches(_URGENT, clause) and not _HISTORICAL.search(clause) for clause in clauses)
    monitored = any(_matches(_MONITORING, clause) for clause in all_clauses)
    scores = {
        intent: max(
            (min(4, sum(weight for weight, pattern in signals if _matches(pattern, clause))) for clause in clauses),
            default=0,
        )
        for intent, signals in _INTENTS.items()
    }
    return urgent, monitored, {intent: score for intent, score in scores.items() if score >= 3}
