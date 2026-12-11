import type { Lang } from "./preference";

export type AwarenessStat = {
  id: string; value: string; title: string; detail: string; population: string;
  period: string; organization: string; published: string; url: string; measure: string;
};

// Static, source-backed national research. Not Galini user or incident data.
export const awarenessStats: AwarenessStat[] = [
  { id: "physical-2025", value: "24%", title: "Physical violence", detail: "Women aged 15–49 experienced physical violence since age 15.", population: "Women aged 15–49, Ethiopia", period: "EDHS 2024/25", organization: "UNICEF Ethiopia", published: "EDHS 2024/25; UNICEF page accessed 11 Dec 2026", url: "https://www.unicef.org/ethiopia/child-protection", measure: "Lifetime since age 15; physical violence." },
  { id: "spousal-2016", value: "34%", title: "Spousal violence", detail: "Ever-married women reported emotional, physical and/or sexual violence by their current or most recent husband/partner.", population: "Ever-married women aged 15–49, Ethiopia", period: "EDHS 2016", organization: "UN Women Ethiopia", published: "September 2019", url: "https://africa.unwomen.org/sites/default/files/Field%20Office%20Africa/Attachments/Publications/2020/EDHS%202016%20VAW%20Analysis%20Sep%202019.pdf", measure: "Ever experienced emotional, physical and/or sexual spousal violence." },
  { id: "sexual-2016", value: "10%", title: "Sexual violence", detail: "Women reported sexual violence at some point in their lives by a husband or anyone else.", population: "Women aged 15–49, Ethiopia", period: "EDHS 2016", organization: "Ethiopia Demographic and Health Survey", published: "2017 (survey report)", url: "https://preview.dhsprogram.com/pubs/pdf/SR241/SR241.pdf", measure: "Lifetime sexual violence; report also records 7% in the preceding year." },
  { id: "ipv-12m", value: "19.8%", title: "Partner violence", detail: "Ever-partnered women and girls experienced physical or sexual partner violence in a 12-month period.", population: "Ever-partnered women and girls aged 15–49, Ethiopia", period: "Studies from 2000–2018", organization: "UNFPA", published: "Dashboard publication date not stated; data period 2000–2018", url: "https://www.unfpa.org/GBV-dashboard/countries/ET", measure: "12-month physical or sexual intimate partner violence; act-specific questions." },
  { id: "help-2021", value: "22.5%", title: "Seeking help", detail: "Women who experienced physical or sexual violence sought help.", population: "1,540 reproductive-age women who experienced violence, Ethiopia", period: "EDHS 2016 analysis", organization: "BMC Women's Health", published: "2021", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8710004/", measure: "Help-seeking among women sampled who reported physical and/or sexual violence." },
  { id: "disclosure-2016", value: "66%", title: "No disclosure or help", detail: "Women who experienced physical and/or sexual violence neither sought help nor told anyone.", population: "Women aged 15–49 who experienced physical and/or sexual violence, Ethiopia", period: "EDHS 2016", organization: "UN Women Ethiopia", published: "September 2019", url: "https://africa.unwomen.org/sites/default/files/Field%20Office%20Africa/Attachments/Publications/2020/EDHS%202016%20VAW%20Analysis%20Sep%202019.pdf", measure: "Among those experiencing physical and/or sexual violence; no help sought and no disclosure." },
  { id: "reporting-stigma-2024", value: "50%", title: "Expected negative reactions", detail: "Citizens considered it somewhat or very likely that a woman reporting GBV to authorities would be criticised, harassed or shamed.", population: "Ethiopian adult survey respondents", period: "Afrobarometer Round 9 (2021/2023 module)", organization: "Afrobarometer", published: "23 September 2024", url: "https://www.afrobarometer.org/publication/ad861-ethiopians-condemn-violence-against-women-but-consider-domestic-violence-a-private-matter/", measure: "Public perception, not prevalence of violence or survivors' own reported experience." },
  { id: "child-marriage", value: "40.3%", title: "Child marriage", detail: "Women aged 20–24 entered marriage or a union before age 18 (UNFPA dashboard figure).", population: "Women aged 20–24, Ethiopia", period: "DHS 2015–2016", organization: "UNFPA", published: "Dashboard publication date not stated; source survey 2015–2016", url: "https://www.unfpa.org/GBV-dashboard/countries/ET", measure: "Marriage or union before age 18. Later EDHS 2025 reporting gives a different estimate; do not compare directly." },
  { id: "fgm-2020", value: "65%", title: "Female genital mutilation", detail: "Women and girls aged 15–49 have undergone FGM/C (UNFPA dashboard estimate).", population: "Women and girls aged 15–49, Ethiopia", period: "Population surveys from 2018–2020", organization: "UNFPA", published: "Dashboard publication date not stated; source data 2018–2020", url: "https://www.unfpa.org/GBV-dashboard/countries/ET", measure: "Proportion who have undergone FGM/C. Later EDHS 2025 reporting gives a different estimate; do not compare directly." },
];

export const education: Record<Lang, { title: string; body: string }[]> = {
  en: [
    { title: "Physical abuse", body: "Physical violence includes hitting, pushing, kicking and other acts that cause bodily harm." },
    { title: "Emotional abuse", body: "Humiliation, intimidation, threats and manipulation can be abuse, even without physical injuries." },
    { title: "Sexual violence", body: "Sexual activity without freely given consent is sexual violence. Marriage does not remove the need for consent." },
    { title: "Economic abuse", body: "Controlling someone's money, preventing employment or restricting essential resources can be abuse." },
    { title: "Controlling behaviour", body: "Restricting someone's movement, friendships or communication can be a form of abuse." },
    { title: "Digital violence", body: "Online harassment, cyberstalking and unauthorized account monitoring can be gender-based violence." },
    { title: "Domestic violence", body: "Abuse can occur within marriages, intimate relationships and family settings." },
    { title: "Evidence preservation", body: "Messages, photographs, medical records and incident notes may help document abuse when safely preserved." },
    { title: "Confidential support", body: "You can explore available support options without immediately committing to a formal report." },
    { title: "Your choices", body: "Survivors have the right to make informed decisions about their next steps." },
    { title: "Personal safety", body: "Immediate safety takes priority over collecting evidence. What is safest depends on your situation." },
    { title: "Healthcare", body: "Medical care after physical or sexual violence can matter even if you do not wish to report to police." },
  ],
  am: [
    { title: "አካላዊ ጥቃት", body: "መምታት፣ መግፋት፣ መርገጥ እና ሰውነትን የሚጎዱ ሌሎች ድርጊቶች አካላዊ ጥቃት ናቸው።" },
    { title: "ስሜታዊ ጥቃት", body: "ማዋረድ፣ ማስፈራራት፣ ዛቻ እና ማታለል አካላዊ ጉዳት ባይኖርም ጥቃት ሊሆኑ ይችላሉ።" },
    { title: "የወሲብ ጥቃት", body: "በነፃ ፈቃድ ያልተደረገ የወሲብ ድርጊት ጥቃት ነው። ጋብቻ ፈቃድን አያስወግድም።" },
    { title: "የኢኮኖሚ ጥቃት", body: "ገንዘብን መቆጣጠር፣ ሥራን መከልከል ወይም አስፈላጊ ሀብቶችን መገደብ ጥቃት ሊሆን ይችላል።" },
    { title: "ቁጥጥር የሚያደርግ ባህሪ", body: "እንቅስቃሴን፣ ጓደኝነትን ወይም ግንኙነትን መገደብ የጥቃት አይነት ሊሆን ይችላል።" },
    { title: "ዲጂታል ጥቃት", body: "በመስመር ላይ ማስጨነቅ፣ ሳይበር መከታተል እና ያለፈቃድ መለያን መከታተል ጾታዊ ጥቃት ሊሆኑ ይችላሉ።" },
    { title: "የቤት ውስጥ ጥቃት", body: "ጥቃት በጋብቻ፣ በፍቅር ግንኙነት እና በቤተሰብ ውስጥ ሊፈጠር ይችላል።" },
    { title: "ማስረጃን መጠበቅ", body: "መልዕክቶች፣ ፎቶዎች፣ የሕክምና መዝገቦች እና ማስታወሻዎች በደህና ከተጠበቁ ሊረዱ ይችላሉ።" },
    { title: "ሚስጥራዊ ድጋፍ", body: "ወዲያውኑ መደበኛ ሪፖርት ሳያደርጉ ያሉ የድጋፍ አማራጮችን ማሰስ ይችላሉ።" },
    { title: "የእርስዎ ምርጫ", body: "የጥቃት ሰለባዎች ቀጣይ እርምጃቸውን በመረጃ ላይ ተመስርተው የመወሰን መብት አላቸው።" },
    { title: "የግል ደህንነት", body: "አስቸኳይ ደህንነት ማስረጃ ከመሰብሰብ ይቀድማል። ደህንነቱ የሚወሰነው በሁኔታዎ ነው።" },
    { title: "የጤና እንክብካቤ", body: "ለፖሊስ ሪፖርት ማድረግ ባይፈልጉም ከአካላዊ ወይም የወሲብ ጥቃት በኋላ ሕክምና ጠቃሚ ሊሆን ይችላል።" },
  ],
  om: [
    { title: "Miidhaa qaamaa", body: "Dha'uun, dhiibuun, rukutuun fi gochoonni qaama miidhan miidhaa qaamaa dha." },
    { title: "Miidhaa miiraa", body: "Salphisuu, doorsisuu, sodaachisuu fi gowwoomsuun madaa qaamaa malee illee miidhaa ta'uu danda'u." },
    { title: "Miidhaa saalaa", body: "Gocha saalaa hayyama bilisaa malee raawwatamu miidhaa saalaa dha. Gaa'elli hayyama hin balleessu." },
    { title: "Miidhaa dinagdee", body: "Maallaqa namaa to'achuun, hojii dhorkachuun ykn qabeenya barbaachisaa daangessuun miidhaa ta'uu danda'a." },
    { title: "Amala to'annoo", body: "Sochii, michummaa ykn qunnamtii namaa daangessuun bifa miidhaa ta'uu danda'a." },
    { title: "Miidhaa dijitaalaa", body: "Qunnamtii interneetii irratti doorsisuun, hordofuun fi herrega hayyama malee sakatta'uun miidhaa saalaa ta'uu danda'a." },
    { title: "Miidhaa maatii keessaa", body: "Miidhaan gaa'ela, hariiroo jaalalaa fi maatii keessatti uumamuu danda'a." },
    { title: "Ragaa eeguu", body: "Ergaa, suuraa, galmee yaalaa fi yaadannoowwan haala nageenya qabuun yoo eegaman galmeessuuf gargaaru." },
    { title: "Deeggarsa iccitii", body: "Battalumatti gabaasa idilee gochuuf osoo hin dirqamin filannoowwan deeggarsaa qorachuu dandeessu." },
    { title: "Filannoo kee", body: "Miidhaan irra ga'e tarkaanfii itti aanu isaanii odeeffannoo irratti hundaa'uun murteessuuf mirga qabu." },
    { title: "Nageenya dhuunfaa", body: "Nageenyi battalaa ragaa walitti qabuu caala. Wanti nageenya qabu haala kee irratti hundaa'a." },
    { title: "Kunuunsa fayyaa", body: "Miidhaa qaamaa ykn saalaa booda yaala argachuun barbaachisaa ta'uu danda'a, poolisiitti himuu yoo hin barbaanne illee." },
  ],
  ti: [
    { title: "ኣካላዊ ግፍዒ", body: "ምውቃዕ፣ ምድፋእ፣ ምርጋጽን ካልኦት ኣካላዊ ጉድኣት ዘስዕቡ ተግባራትን ኣካላዊ ግፍዒ እዮም።" },
    { title: "ስምዒታዊ ግፍዒ", body: "ምውራድ፣ ምፍርራሕ፣ ምግሳጽን ምትላልን ኣካላዊ ቁስሊ እኳ እንተዘይብሉ ግፍዒ ክኸውን ይኽእል።" },
    { title: "ጾታዊ ግፍዒ", body: "ብናጻ ፍቓድ ዘይተፈጸመ ጾታዊ ተግባር ግፍዒ እዩ። መርዓ ንፍቓድ ኣየስውርን።" },
    { title: "ቁጠባዊ ግፍዒ", body: "ገንዘብ ምቁጽጻር፣ ስራሕ ምኽልካል ወይ ኣገደስቲ ሃብቲ ምግዳብ ግፍዒ ክኸውን ይኽእል።" },
    { title: "ባህሪ ቁጽጽር", body: "ንንቅስቓሴ፣ ዕርክነት ወይ ርክብ ምግዳብ ሓደ ዓይነት ግፍዒ ክኸውን ይኽእል።" },
    { title: "ዲጂታላዊ ግፍዒ", body: "ኣብ ኢንተርነት ምስዳድ፣ ሳይበር ምክትታልን ብዘይ ፍቓድ ሕሳብ ምቁጽጻርን ጾታዊ ግፍዒ ክኾኑ ይኽእሉ።" },
    { title: "ኣብ ገዛ ዝፍጠር ግፍዒ", body: "ግፍዒ ኣብ መርዓ፣ ኣብ ፍቕራዊ ዝምድናን ኣብ ስድራቤትን ክፍጠር ይኽእል።" },
    { title: "መርትዖ ምዕቃብ", body: "መልእኽትታት፣ ስእልታት፣ መዝገብ ሕክምናን ማስታወሻታትን ብውሑስ መንገዲ እንተተዓቂቦም ክሕግዙ ይኽእሉ።" },
    { title: "ምስጢራዊ ደገፍ", body: "ብኡንብኡ ወግዓዊ ሪፖርት ከይገበርካ ኣማራጺታት ደገፍ ክትምርምር ትኽእል።" },
    { title: "ምርጫኻ", body: "ግፍዒ ዘጋጠሞም ሰባት ቀጻሊ ስጉምቶም ብሓበሬታ ተመርኲሶም ናይ ምውሳን መሰል ኣለዎም።" },
    { title: "ውልቃዊ ድሕነት", body: "ቅልጡፍ ድሕነት ካብ ምእካብ መርትዖ ይቕድም። ውሑስ ዝኾነ ኣብ ኩነታትካ ይምርኮስ።" },
    { title: "ክንክን ጥዕና", body: "ኣብ ድሕሪ ኣካላዊ ወይ ጾታዊ ግፍዒ ንፖሊስ ምሕባር እንተዘይደሊኻ እውን ሕክምና ኣገዳሲ ክኸውን ይኽእል።" },
  ],
};

export const awarenessLabels: Record<Lang, Record<string, string>> = {
  en: { draft: "Translations are drafts and need qualified review.", statistics: "Ethiopian research, not Galini user data", sources: "Source and measurement", close: "Hide statistic", restore: "Show all statistics", learning: "Optional learning resources", about: "About Galini", independence: "Building a future on your own terms", campaign: "Your story belongs to you. Your safety comes first.", noPressure: "Support is voluntary. You choose what to explore and when.", education: "Understand gender-based violence", awareness: "Awareness begins with knowledge.", intro: "Guidance, documentation and support options, at your pace.", learn: "Learn. Build Skills. Explore Opportunities.", privacy: "Galini is not an emergency service. Use a safer device if you think yours is monitored.", more: "More about the measure" },
  am: { draft: "ትርጉሞቹ ረቂቅ ናቸው፤ በብቃት ባለው ቋንቋ ባለሙያ መገምገም አለባቸው።", statistics: "የኢትዮጵያ ጥናት ነው፤ የጋሊኒ ተጠቃሚ መረጃ አይደለም", sources: "ምንጭና መለኪያ", close: "ይህን ስታቲስቲክስ ደብቅ", restore: "ሁሉንም ስታቲስቲክሶች አሳይ", learning: "አማራጭ የመማሪያ ሀብቶች", about: "ስለ ጋሊኒ", independence: "የወደፊትዎን በራስዎ መንገድ መገንባት", campaign: "ታሪክዎ የእርስዎ ነው። ደህንነትዎ ቅድሚያ ነው።", noPressure: "ድጋፍ በፈቃድ ነው። ምን እንደሚያስሱና መቼ እንደሚያደርጉ እርስዎ ይመርጣሉ።", education: "ስለ ጾታዊ ጥቃት ይረዱ", awareness: "ግንዛቤ በእውቀት ይጀምራል።", intro: "መመሪያ፣ ሰነድ ማዘጋጀትና የድጋፍ አማራጮች፤ በፍጥነትዎ።", learn: "ይማሩ። ክህሎት ይገንቡ። እድሎችን ያስሱ።", privacy: "ጋሊኒ የአስቸኳይ አገልግሎት አይደለም። መሳሪያዎ እየተከታተለ ነው ብለው ካሰቡ ደህንነቱ የተጠበቀ መሳሪያ ይጠቀሙ።", more: "ስለ መለኪያው ተጨማሪ" },
  om: { draft: "Hiikawwan kunneen wixinee dha; ogeessa afaanii gahumsa qabuun ilaalamuu qabu.", statistics: "Qorannoo Itoophiyaa ti; odeeffannoo fayyadamtoota Galini miti", sources: "Madda fi safartuu", close: "Lakkoofsa kana dhoksi", restore: "Lakkoofsota hunda agarsiisi", learning: "Qabeenya barnootaa filannoo", about: "Waa'ee Galini", independence: "Fuuldura kee karaa kee ijaaradhu", campaign: "Seenaa kee kan kee ti. Nageenyi kee dursa qaba.", noPressure: "Deeggarsi fedhii irratti hundaa'a. Maal akka qorattu fi yoom akka filattu ati murteessita.", education: "Waa'ee miidhaa saalaa hubadhu", awareness: "Hubannoon beekumsaan jalqaba.", intro: "Qajeelfama, galmeessuu fi filannoowwan deeggarsaa; saffisa keetiin.", learn: "Baradhu. Dandeettii ijaari. Carraawwan qoradhu.", privacy: "Galini tajaajila hatattamaa miti. Meeshaan kee hordofamaa jira jettee yoo yaadde meeshaa nageenya qabu fayyadami.", more: "Waa'ee safartuu dabalata" },
  ti: { draft: "እዞም ትርጉማት ረቂቕ እዮም፤ ብቑዕ ክኢላ ቋንቋ ክግምገሞም ኣለዎ።", statistics: "ሃገራዊ መጽናዕቲ እዩ፤ ናይ ጋሊኒ ተጠቀምቲ ሓበሬታ ኣይኮነን", sources: "ምንጪን መለክዒን", close: "ነዚ ስታቲስቲክስ ሕባእ", restore: "ኩሉ ስታቲስቲክስ ኣርኢ", learning: "ኣማራጺ መምሃሪ ሃብቲ", about: "ብዛዕባ ጋሊኒ", independence: "መጻኢኻ ብመንገድኻ ምህናጽ", campaign: "ታሪኽካ ናትካ እዩ። ድሕነትካ ቀዳምነት እዩ።", noPressure: "ደገፍ ብፍቓድ እዩ። እንታይን መዓስን ከም እትምርምር ትመርጽ።", education: "ብዛዕባ ጾታዊ ግፍዒ ተረዳእ", awareness: "ግንዛበ ብፍልጠት ይጅምር።", intro: "መምርሒ፣ ምስናድን ኣማራጺታት ደገፍን፤ ብፍጥነትካ።", learn: "ተማሃር። ክእለት ህነጽ። ዕድላት ዳህስስ።", privacy: "ጋሊኒ ኣገልግሎት ህጹጽ ኣይኮነን። መሳርሒኻ ይከታተል ኣሎ ኢልካ እንተሓሲብካ ውሑስ መሳርሒ ተጠቐም።", more: "ብዛዕባ መለክዒ ተወሳኺ" },
};
