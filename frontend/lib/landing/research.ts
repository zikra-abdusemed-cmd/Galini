const unWomen = "https://africa.unwomen.org/sites/default/files/Field%20Office%20Africa/Attachments/Publications/2020/EDHS%202016%20VAW%20Analysis%20Sep%202019.pdf";
const unfpa = "https://www.unfpa.org/GBV-dashboard/countries/ET";
type Statistic = {
  id: string; value: number; category: "since15" | "lifetime" | "recent" | "response" | "perception" | "practice"; period: string; source: string;
  url: string; publication: string | null; age: string; geography: "Ethiopia";
  verification: "source-checked"; secondary?: string; highlighted?: boolean;
};
const et = { geography: "Ethiopia", verification: "source-checked" } as const;
const records = [
  { id: "physical", value: 24, category: "since15", period: "2024/25", source: "UNICEF Ethiopia · EDHS", url: "https://www.unicef.org/ethiopia/child-protection", publication: null, secondary: "https://ess.gov.et/download/ethiopia-demographic-and-health-survey-edhs-2024-25-detail-report/", age: "15–49", highlighted: true },
  { id: "spousal", value: 34, category: "lifetime", period: "2016", source: "UN Women · EDHS", url: unWomen + "#page=5", publication: "2019-09", age: "15–49", highlighted: true },
  { id: "disclosure", value: 66, category: "response", period: "2016", source: "UN Women · EDHS", url: unWomen + "#page=5", publication: "2019-09", age: "15–49", highlighted: true },
  { id: "stigma", value: 50, category: "perception", period: "2023", source: "Afrobarometer · AD861", url: "https://www.afrobarometer.org/publication/ad861-ethiopians-condemn-violence-against-women-but-consider-domestic-violence-a-private-matter/", publication: "2024-09-23", age: "18+", highlighted: true },
  { id: "sexual", value: 10, category: "lifetime", period: "2016", source: "CSA / ICF · EDHS", url: "https://preview.dhsprogram.com/pubs/pdf/SR241/SR241.pdf#page=16", publication: "2017", age: "15–49" },
  { id: "partner", value: 19.8, category: "recent", period: "2000–2018", source: "UNFPA · SDG 5.2.1", url: unfpa, publication: null, age: "15–49" },
  { id: "help", value: 22.5, category: "response", period: "2016", source: "BMC Women’s Health · EDHS", url: "https://link.springer.com/article/10.1186/s12905-021-01574-0", secondary: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8710004/", publication: "2021-12-25", age: "15–49" },
  { id: "marriage", value: 40.3, category: "practice", period: "2015–2016", source: "UNFPA · SDG 5.3.1", url: unfpa, publication: null, age: "20–24" },
  { id: "fgm", value: 65, category: "practice", period: "2018–2020", source: "UNFPA · SDG 5.3.2", url: unfpa, publication: null, age: "15–49" },
] as const satisfies readonly Omit<Statistic, keyof typeof et>[];
export const statistics = records.map((stat) => ({
  secondary: undefined as string | undefined, highlighted: false as boolean,
  ...et, ...stat,
}));
export const learning = [
  { id: "ibm", name: "IBM SkillsBuild", url: "https://skillsbuild.org/adult-learners", checked: "2026-12-11" },
  { id: "microsoft", name: "Microsoft Learn", url: "https://learn.microsoft.com/en-us/training/", checked: "2026-12-11" },
] as const;

export const topics = ["physical", "emotional", "sexual", "economic", "control", "digital", "domestic", "evidence", "support", "autonomy", "safety", "health"] as const;
