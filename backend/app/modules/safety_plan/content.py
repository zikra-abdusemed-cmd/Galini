"""Safety Plan checklist definitions (owned by Module E). Every string exists in English and Amharic.

REVIEW NEEDED: Amharic text was drafted by an AI assistant and must be reviewed by a native speaker
(ideally one with GBV-support experience) before real use. Wording is deliberately calm and non-directive.
`link` may only point to routes that exist in the app today.
"""
from __future__ import annotations

from typing import TypedDict


class L(TypedDict):
    en: str
    am: str


def _i(id: str, group: str, title: L, why: L, caution: L | None = None, link: str | None = None) -> dict:
    return {"id": id, "group": group, "title": title, "why": why, "caution": caution, "link": link}


GROUPS: list[dict] = [
    {"id": "accounts", "title": {"en": "Secure your accounts", "am": "መለያዎችዎን ይጠብቁ"}},
    {"id": "devices", "title": {"en": "Check your devices", "am": "መሣሪያዎችዎን ይመልከቱ"}},
    {"id": "records", "title": {"en": "Keep a record", "am": "መረጃ ይያዙ"}},
    {"id": "people", "title": {"en": "People you trust", "am": "የሚተማመኑባቸው ሰዎች"}},
    {"id": "support", "title": {"en": "Support and options", "am": "ድጋፍና አማራጮች"}},
]

ITEMS: list[dict] = [
    _i("acc_passwords", "accounts",
       {"en": "Change passwords on accounts that may be compromised", "am": "ሊጠለፉ በሚችሉ መለያዎች ላይ የይለፍ ቃል ይቀይሩ"},
       {"en": "A new, unique password stops anyone who knows the old one from getting in.",
        "am": "አዲስና ልዩ የይለፍ ቃል የድሮውን የሚያውቅ ሰው እንዳይገባ ይከላከላል።"},
       {"en": "If someone shares your device or can see your notifications, they may notice the change. Think about whether it is safe first.",
        "am": "መሣሪያዎን የሚጋራ ወይም ማሳወቂያዎችዎን ማየት የሚችል ሰው ካለ ለውጡን ሊያስተውል ይችላል። መጀመሪያ ደህንነቱ የተጠበቀ መሆኑን ያስቡ።"}),
    _i("acc_mfa", "accounts",
       {"en": "Turn on two-step verification where it is offered", "am": "በሚገኝበት ቦታ ባለ ሁለት ደረጃ ማረጋገጫ ያብሩ"},
       {"en": "Even if someone learns your password, they would also need a code sent to your phone.",
        "am": "አንድ ሰው የይለፍ ቃልዎን ቢያውቅም ወደ ስልክዎ የሚላክ ኮድም ያስፈልገዋል።"}),
    _i("acc_sessions", "accounts",
       {"en": "Review where you are logged in", "am": "የገቡባቸውን መሣሪያዎች ይመልከቱ"},
       {"en": "Many apps list active logins. Signing out a device you do not recognise can remove someone who has access.",
        "am": "ብዙ መተግበሪያዎች ንቁ የሆኑ መግቢያዎችን ይዘረዝራሉ። የማያውቁትን መሣሪያ ማስወጣት መዳረሻ ያለውን ሰው ሊያስወግድ ይችላል።"},
       {"en": "Signing someone out can show them that you noticed. Think about timing and safety.",
        "am": "አንድን ሰው ማስወጣት እንዳስተዋሉ ሊያሳውቀው ይችላል። ጊዜውንና ደህንነትዎን ያስቡ።"}),
    _i("acc_recovery", "accounts",
       {"en": "Check your recovery email and phone number", "am": "የማስመለሻ ኢሜይልና ስልክ ቁጥርዎን ይፈትሹ"},
       {"en": "Whoever controls your recovery details can take over your account.",
        "am": "የማስመለሻ መረጃዎን የሚቆጣጠር ሰው መለያዎን ሊቆጣጠር ይችላል።"}),
    _i("acc_privacy", "accounts",
       {"en": "Review privacy settings on social media", "am": "በማህበራዊ ሚዲያ ላይ የግላዊነት ቅንብሮችን ይመልከቱ"},
       {"en": "Limiting who can see your photos, friends and location reduces what can be used against you.",
        "am": "ፎቶዎችዎን፣ ጓደኞችዎንና ያሉበትን ቦታ ማን ማየት እንደሚችል መገደብ በእርስዎ ላይ ሊጠቀሙበት የሚችሉትን መረጃ ይቀንሳል።"},
       {"en": "Changing settings or blocking someone can be visible to them.",
        "am": "ቅንብሮችን መቀየር ወይም አንድን ሰው ማገድ ለእሱ ሊታይ ይችላል።"}),

    _i("dev_lock", "devices",
       {"en": "Use a screen lock that others do not know", "am": "ሌሎች የማያውቁት የስክሪን መቆለፊያ ይጠቀሙ"},
       {"en": "A private PIN or pattern keeps people with physical access from reading your messages.",
        "am": "የግል ፒን ወይም ስርዓተ ጥለት መሣሪያዎን በእጃቸው የሚያገኙ ሰዎች መልዕክቶችዎን እንዳያነቡ ይከላከላል።"}),
    _i("dev_apps", "devices",
       {"en": "Look for apps you do not recognise", "am": "የማያውቋቸውን መተግበሪያዎች ይፈልጉ"},
       {"en": "Some apps can share your location or messages without you noticing.",
        "am": "አንዳንድ መተግበሪያዎች ሳያውቁ ያሉበትን ቦታ ወይም መልዕክቶችዎን ሊያጋሩ ይችላሉ።"},
       {"en": "Removing an app may be noticed by the person who installed it. Only do this if it is safe.",
        "am": "መተግበሪያውን ማስወገድ የጫነው ሰው ሊያስተውለው ይችላል። ደህንነቱ የተጠበቀ ከሆነ ብቻ ያድርጉት።"}),
    _i("dev_location", "devices",
       {"en": "Review who can see your location", "am": "ያሉበትን ቦታ ማን ማየት እንደሚችል ይመልከቱ"},
       {"en": "Location sharing in maps, family and social apps can be switched off or limited.",
        "am": "በካርታ፣ በቤተሰብና በማህበራዊ መተግበሪያዎች ውስጥ ያለ የአካባቢ መጋራት ሊጠፋ ወይም ሊገደብ ይችላል።"},
       {"en": "Turning off sharing can be noticed. Consider your safety first.",
        "am": "መጋራትን ማጥፋት ሊታወቅ ይችላል። መጀመሪያ ደህንነትዎን ያስቡ።"}),

    _i("rec_keep", "records",
       {"en": "Keep messages, screenshots and links instead of deleting them", "am": "መልዕክቶችን፣ ስክሪንሾቶችንና ሊንኮችን ከመሰረዝ ይልቅ ያቆዩ"},
       {"en": "They may help later if you decide to report. You do not have to decide that now.",
        "am": "ሪፖርት ለማድረግ ከወሰኑ ወደፊት ሊረዱ ይችላሉ። አሁን መወሰን አይጠበቅብዎትም።"},
       {"en": "Only keep what is safe to keep on a device that other people can see.",
        "am": "ሌሎች ሰዎች ሊያዩት በሚችሉት መሣሪያ ላይ ለማቆየት ደህንነቱ የተጠበቀ የሆነውን ብቻ ያቆዩ።"},
       link="/evidence"),
    _i("rec_notes", "records",
       {"en": "Write down dates, usernames and links somewhere safe", "am": "ቀኖችን፣ የተጠቃሚ ስሞችንና ሊንኮችን ደህንነቱ በተጠበቀ ቦታ ይጻፉ"},
       {"en": "A simple note of what happened and when is easier to use later than memory.",
        "am": "ምን እና መቼ እንደተከሰተ የሚያሳይ ቀላል ማስታወሻ ከትውስታ ይልቅ ወደፊት ለመጠቀም ቀላል ነው።"},
       link="/evidence"),

    _i("ppl_trusted", "people",
       {"en": "Think about one person you trust", "am": "የሚተማመኑበትን አንድ ሰው ያስቡ"},
       {"en": "Having one person who knows can make hard moments easier. You choose who, and when.",
        "am": "የሚያውቅ አንድ ሰው መኖሩ አስቸጋሪ ጊዜያትን ሊያቀልል ይችላል። ማንን እና መቼ እንደሚነግሩ እርስዎ ይወስናሉ።"},
       {"en": "Galini will never contact anyone for you.", "am": "ጋሊኒ በእርስዎ ምትክ ማንንም አያገኝም።"}),
    _i("ppl_emergency", "people",
       {"en": "Decide who could help if you were in immediate danger", "am": "አፋጣኝ አደጋ ቢያጋጥምዎ ማን ሊረዳዎት እንደሚችል ያስቡ"},
       {"en": "Knowing in advance who to call can save time when things feel overwhelming.",
        "am": "አስቀድሞ ማንን መደወል እንዳለብዎት ማወቅ ነገሮች ሲከብዱ ጊዜ ይቆጥባል።"}),

    _i("sup_pro", "support",
       {"en": "Look into legal or counselling support", "am": "የህግ ወይም የምክር ድጋፍ ይመልከቱ"},
       {"en": "A lawyer, counselor or therapist can explain your options. Asking does not commit you to anything.",
        "am": "ጠበቃ፣ አማካሪ ወይም ቴራፒስት አማራጮችዎን ሊያስረዳዎት ይችላል። መጠየቅ ምንም ነገር አያስገድድዎትም።"},
       link="/support"),
    _i("sup_report", "support",
       {"en": "Learn about your reporting options", "am": "ስለ ሪፖርት የማድረግ አማራጮችዎ ይወቁ"},
       {"en": "You decide whether and when to report. Learning how it works first can help you choose.",
        "am": "ሪፖርት ማድረግ አለማድረግዎን እና መቼ እንደሆነ እርስዎ ይወስናሉ። መጀመሪያ እንዴት እንደሚሰራ መማር ለመምረጥ ይረዳል።"},
       link="/assistant"),
    _i("sup_pin", "support",
       {"en": "Set a PIN lock for Galini", "am": "ለጋሊኒ የፒን መቆለፊያ ያዘጋጁ"},
       {"en": "A PIN hides your conversations if someone picks up your device while Galini is open.",
        "am": "ጋሊኒ ክፍት ሆኖ ሌላ ሰው መሣሪያዎን ቢያነሳ ፒን ንግግሮችዎን ይደብቃል።"},
       None, "/privacy"),
]

ITEM_IDS = {i["id"] for i in ITEMS}
