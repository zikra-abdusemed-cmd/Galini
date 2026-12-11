import type { Lang } from "./preference";

type ProviderCopy = Record<Exclude<Lang, "en">, string>;

/** Draft translations of source-backed provider descriptions. Keep these claims aligned with seed.py. */
export const providerDescriptions: Record<string, ProviderCopy> = {
  provider_ewla: {
    am: "የEWLA ድረ ገጽ ለሴቶችና ለልጃገረዶች ነፃ የሕግ ምክርና ውክልና፣ የመብት ትምህርት፣ የጥብቅና ሥራና የሪፈራል ግንኙነቶችን ይገልጻል። UNFPA በየካቲት 2023 EWLA ለሕግ እርዳታና ሪፈራል የ7711 ስልክ መስመር እንደሚያስተዳድር ዘግቧል፤ የአሁኑ አገልግሎትና ሰዓት ግን በቀጥታ አልተረጋገጡም።",
    om: "Marsariitiin EWLA gorsa seeraa bilisaa fi bakka bu’umsa dubartootaa fi shamarraniif, barnoota mirgaa, falmii mirgaa fi dabarsuu tajaajilaa ibsa. UNFPA Guraandhala 2023 keessatti EWLA gargaarsa seeraa fi dabarsaaf bilbila 7711 akka hojjettu gabaase; tajaajilli fi sa’aatiin ammaa garuu kallattiin hin mirkanoofne.",
    ti: "ናይ EWLA ወብሳይት ንደቂ ኣንስትዮን ኣዋልድን ነጻ ምኽሪ ሕጊን ውክልናን፣ ትምህርቲ መሰላት፣ ምጥባቕን ምምሕልላፍ ናብ ካልእ ኣገልግሎትን ይገልጽ። UNFPA ኣብ ለካቲት 2023 EWLA ንሓገዝ ሕጊን ሪፈራልን መስመር 7711 ከምዘካይድ ሓቢሩ፤ ናይ ሕጂ ኣገልግሎትን ሰዓታትን ግን ብቐጥታ ኣይተረጋገጸን።",
  },
  provider_awsad: {
    am: "የAWSAD ድረ ገጽ በተረፉ ሰዎች ፍላጎት ላይ ያተኮረ ደህንነቱ የተጠበቀ መጠለያና እንክብካቤን ይገልጻል፤ ይህም የሕክምናና የሥነ ልቦና ድጋፍ፣ የሕግ እርዳታና የማቋቋም ድጋፍን ያካትታል። AWSAD በኢትዮጵያ ስድስት ደህንነቱ የተጠበቀ ቤቶች እንዳሉት ይገልጻል፤ አድራሻቸውንና የመግቢያ ሂደትን ግን በተጠቀሱት ገጾች ላይ አላተመም።",
    om: "Marsariitiin AWSAD bakka jireenyaa nageenya qabu fi kunuunsa nama miidhaan irra ga’e irratti xiyyeeffatu ibsa; kunis deeggarsa yaalaa fi xiinsammuu, gargaarsa seeraa fi jajjabeessuu dabalata. AWSAD Itoophiyaa keessatti manneen nageenyaa ja’a akka qaban ibsa, garuu teessoo isaanii yookaan adeemsa seensaa fuula maddaa irratti hin maxxansine.",
    ti: "ናይ AWSAD ወብሳይት ኣብ ድሕነት ዝደለዩ ሰባት ዘተኮረ ውሑስ መጽለሊን ክንክንን ይገልጽ፤ እዚ ሕክምናዊን ስነ-ኣእምሮኣዊን ሓገዝ፣ ሓገዝ ሕጊን ምሕዳስን የጠቓልል። AWSAD ኣብ ኢትዮጵያ ሽዱሽተ ውሑሳት ገዛውቲ ከምዘለዉዋ ትገልጽ፤ ኣድራሻኦምን ኣገባብ ምእታውን ግን ኣብቶም ዝተጠቕሱ ገጻት ኣይተሓትመን።",
  },
  provider_unhcr_ethiopia_gbv: {
    am: "የUNHCR ኢትዮጵያ ገጽ በአዲስ አበባ የጾታዊ ጥቃት አደጋ ያጋጠማቸው ሰዎች የጥሪ ማዕከሉን እንዲያነጋግሩ ይመክራል። በተረፈው ሰው ፈቃድ ወደ ጤና፣ ሥነ ልቦናዊና የሕግ አገልግሎቶች ሪፈራል እንዳለም ይገልጻል። ገጹ የመነሊክ ዳግማዊና ጋንዲ መታሰቢያ ሆስፒታሎችን የአንድ ማዕከል አገልግሎት ይጠቅሳል። ይህ የታተመ መረጃ ነው፤ የጋሊኒ አጋርነት ወይም ሪፈራል ስምምነት አይደለም።",
    om: "Fuulli UNHCR Itoophiyaa namoota Addis Ababa keessatti miidhaa saalaa mudate giddugala bilbilaa akka qunnaman gorsa. Hayyama nama miidhaan irra ga’eetiin gara tajaajila fayyaa, xiinsammuu fi seeraatti dabarsuu ibsa. Fuulli kun wiirtuuwwan Menelik II fi Gandhi Memorial Hospital ni kaasa. Kun odeeffannoo maxxanfame qofa; tumsa yookaan waliigaltee dabarsuu Galini miti.",
    ti: "ናይ UNHCR ኢትዮጵያ ገጽ ኣብ ኣዲስ ኣበባ ጾታዊ ዓመጽ ዘጋጠሞም ሰባት ናብ ማእከል ጻውዒት ክድውሉ ይመክር። ብፍቓድ እቲ ዝተጎድአ ሰብ ናብ ጥዕናዊ፣ ስነ-ኣእምሮኣዊን ሕጋዊን ኣገልግሎታት ሪፈራል ከምዘሎ ይገልጽ። ገጹ ናይ Menelik IIን Gandhi Memorial Hospitalን ማእከላት ይጠቅስ። እዚ ዝተሓትመ ሓበሬታ እዩ፤ ሽርክነት ወይ ስምምዕ ሪፈራል Galini ኣይኮነን።",
  },
  provider_menelik_one_stop: {
    am: "የUNHCR ኢትዮጵያ ገጽ ይህን የአዲስ አበባ አንድ ማዕከል አገልግሎት ይጠቅሳል፤ ጤና እንክብካቤ፣ ምክርና ድጋፍ፣ የአጭር ጊዜ ደህንነቱ የተጠበቀ ቦታ፣ የመጠለያ ሪፈራልና ወደ ፖሊስ/አቃቤ ሕግ መድረስን ይገልጻል። አሁን በቦታው ያለው አገልግሎትና የሪፈራል ሂደት በቀጥታ አልተረጋገጡም።",
    om: "Fuulli UNHCR Itoophiyaa wiirtuu tajaajila tokkoo Addis Ababa kana ni kaasa; kunis kunuunsa fayyaa, gorsa fi deeggarsa, bakka nageenyaa yeroo gabaabaa, dabarsa gara mana jireenyaa fi tajaajila poolisii/yeroo seeraa argachuu dabalata. Tajaajilli bakka sanaa fi adeemsi dabarsaa ammaa kallattiin hin mirkanoofne.",
    ti: "ናይ UNHCR ኢትዮጵያ ገጽ ነዚ ኣብ ኣዲስ ኣበባ ዝርከብ ሓደ ማእከል ኣገልግሎት ይጠቅስ፤ ክንክን ጥዕና፣ ምኽሪን ሓገዝን፣ ንሓጺር ግዜ ውሑስ ቦታ፣ ሪፈራል መጽለሊን ናብ ፖሊስ/ዓቃቢ ሕጊ ምብጻሕን ይገልጽ። ናይ ሕጂ ኣብቲ ቦታ ዘሎ ኣገልግሎትን ኣገባብ ሪፈራልን ብቐጥታ ኣይተረጋገጸን።",
  },
  provider_gandhi_one_stop: {
    am: "የUNHCR ኢትዮጵያ ገጽ ይህን የአዲስ አበባ አንድ ማዕከል አገልግሎት ይጠቅሳል፤ ጤና እንክብካቤ፣ ምክርና ድጋፍ፣ የአጭር ጊዜ ደህንነቱ የተጠበቀ ቦታ፣ የመጠለያ ሪፈራልና ወደ ፖሊስ/አቃቤ ሕግ መድረስን ይገልጻል። አሁን በቦታው ያለው አገልግሎትና የሪፈራል ሂደት በቀጥታ አልተረጋገጡም።",
    om: "Fuulli UNHCR Itoophiyaa wiirtuu tajaajila tokkoo Addis Ababa kana ni kaasa; kunis kunuunsa fayyaa, gorsa fi deeggarsa, bakka nageenyaa yeroo gabaabaa, dabarsa gara mana jireenyaa fi tajaajila poolisii/yeroo seeraa argachuu dabalata. Tajaajilli bakka sanaa fi adeemsi dabarsaa ammaa kallattiin hin mirkanoofne.",
    ti: "ናይ UNHCR ኢትዮጵያ ገጽ ነዚ ኣብ ኣዲስ ኣበባ ዝርከብ ሓደ ማእከል ኣገልግሎት ይጠቅስ፤ ክንክን ጥዕና፣ ምኽሪን ሓገዝን፣ ንሓጺር ግዜ ውሑስ ቦታ፣ ሪፈራል መጽለሊን ናብ ፖሊስ/ዓቃቢ ሕጊ ምብጻሕን ይገልጽ። ናይ ሕጂ ኣብቲ ቦታ ዘሎ ኣገልግሎትን ኣገባብ ሪፈራልን ብቐጥታ ኣይተረጋገጸን።",
  },
  provider_setawit: {
    am: "UNFPA በ2023 EWLA ለሥነ ልቦናዊ ድጋፍ ወደ Setaweet እንደሚልክ ዘግቧል። Setaweet Movement በኋላ የAlegnta 6388 ስልክ መስመር በየካቲት 2025 መቋረጡን አሳውቋል፤ ተረፉ ሰዎችን በሌሎች መንገዶች መደገፉን እንደሚቀጥልም ገልጿል። Galini የአሁኑን አገልግሎት ወይም የአሁኑን የግንኙነት መንገድ አላረጋገጠም፤ 6388ን እንደ ንቁ አገልግሎት አይደውሉ።",
    om: "UNFPA bara 2023 keessatti EWLA gargaarsa xiinsammuutiif namoota gara Setaweet akka dabarsu gabaase. Setaweet Movement booda sararri bilbilaa Alegnta 6388 Guraandhala 2025 keessa akka cufame beeksise; karaa biraatiin namoota miidhaan irra ga’e deeggaruu akka itti fufu ibse. Galini tajaajila yookaan karaa qunnamtii ammaa hin mirkaneessine; 6388 akka tajaajila hojii irra jiruutti hin bilbiliin.",
    ti: "UNFPA ኣብ 2023 EWLA ንስነ-ኣእምሮኣዊ ሓገዝ ናብ Setaweet ከምዝልእኽ ሓቢሩ። Setaweet Movement ድሒሩ እቲ መስመር Alegnta 6388 ኣብ ለካቲት 2025 ከምዝተዓጽወ ኣፍሊጡ፤ ብኻልእ መንገዲ ንዝተጎድኡ ሰባት ምድጋፉ ከምዝቕጽል ድማ ገሊጹ። Galini ናይ ሕጂ ኣገልግሎት ወይ መራኸቢ መንገዲ ኣየረጋገጸን፤ 6388 ከም ዝሰርሕ ኣገልግሎት ኣይትደውሊ።",
  },
};

export function localizedProviderDescription(id: string, lang: Lang, source: string) {
  if (lang === "en") return { text: source, translated: false };
  const text = providerDescriptions[id]?.[lang];
  return { text: text || source, translated: Boolean(text) };
}
