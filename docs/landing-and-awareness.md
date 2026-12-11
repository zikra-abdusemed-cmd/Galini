# Galini landing and awareness

The landing page is served at `/`. The `/landing` URL remains an alias and the previous public homepage is available at `/welcome`. Legacy root anchors for support and emergency still lead to the matching calls to action. The landing page includes the illustrated hero, Ethiopian survey research, education, product links, survivor safety and digital abuse campaign, optional financial independence pathway, learning resources, languages, project information, and a closing call to action.

## Project integration

| Link | Access and scope |
| --- | --- |
| `/guidance`, `/safety` | Public scenario guidance and safety instructions |
| `/support-directory`, `/emergency` | Public contact information. The existing backend supplies the listings and verification status. |
| `/evidence`, `/safety-plan`, `/home` | Account required. The existing middleware handles authentication. Guests land on the app home after signing in. |
| `/register`, `/login` | Existing account flows |

Galini is not an emergency service, healthcare provider, financial institution, or legal service. The existing support directory provides information, not a referral guarantee. The current consultation workflow can keep a consented request within Galini but does not send it to providers. The landing page does not offer or promise provider referrals or describe quick exit as removing traces.

## Ethiopian statistics source review

Source review performed 2026-12-11. The values are national indicators or country-level estimates, not Galini incident reports or user data. Household surveys reflect the studied households, sampled respondents and survey coverage, not every resident or every incident. The periods in the UNFPA dashboard can describe pools of underlying studies rather than one national fieldwork period. Estimates from different surveys, groups and time windows should not be pooled, compared directly, or treated as current rates.

| Content ID and figure | Source and publication | Population, measure and verification result |
| --- | --- | --- |
| `physical` · 24% | [UNICEF Ethiopia, Child protection](https://www.unicef.org/ethiopia/child-protection) (undated). [ESS detail-report listing](https://ess.gov.et/download/ethiopia-demographic-and-health-survey-edhs-2024-25-detail-report/) posted 2026-07-08. | EDHS 2024/25, women aged 15–49 in Ethiopia, physical violence by any perpetrator since age 15. Matched the supplied UNICEF source and chapter 15, §15.2 / table 15.1 text of the survey report as available in a [public mirror](https://www.scribd.com/document/1092653409/ethiopia-demographic-and-health-survey-edhs-2024-25-detail-report-pdf). The ESS raw PDF did not load in the research browser. |
| `spousal` · 34% | [UN Women further analysis](https://africa.unwomen.org/sites/default/files/Field%20Office%20Africa/Attachments/Publications/2020/EDHS%202016%20VAW%20Analysis%20Sep%202019.pdf#page=5), September 2019. | EDHS 2016, Ethiopia, ever-married women aged 15–49. Ever experienced emotional, physical, or sexual violence by their current or most recent husband or partner. The report’s table 1 gives 33.8%, rounded to 34% in the summary. |
| `sexual` · 10% | [EDHS 2016 Key Findings](https://preview.dhsprogram.com/pubs/pdf/SR241/SR241.pdf#page=16), 2017. See also the September 2019 UN Women reanalysis. | Ethiopia, women aged 15–49. Sexual violence at any time, not the preceding-year measure. The 2016 survey figure is historical. |
| `partner` · 19.8% | [UNFPA Ethiopia data dashboard](https://www.unfpa.org/GBV-dashboard/countries/ET), page undated. WHO estimates report listed as 2021. | Ethiopia estimate of physical or sexual violence by a current or former intimate partner in the previous 12 months among ever-partnered women and girls aged 15–49. 2000–2018 is the window for population-based study inputs, not the measure’s recall period. |
| `help` · 22.5% | [Handebo et al., BMC Women’s Health](https://link.springer.com/article/10.1186/s12905-021-01574-0), 2021-12-25. [Original proposed PMC link](https://pmc.ncbi.nlm.nih.gov/articles/PMC8710004/) hit a browser challenge; the publisher copy is the same paper. | EDHS 2016 secondary analysis, weighted sample of 1,540 women aged 15–49 with reported physical or sexual violence in Ethiopia. Proportion who sought help, not the share of all Ethiopian women. The paper’s abstract rounds 22.45% to 22.5%. |
| `disclosure` · 66% | [UN Women further analysis](https://africa.unwomen.org/sites/default/files/Field%20Office%20Africa/Attachments/Publications/2020/EDHS%202016%20VAW%20Analysis%20Sep%202019.pdf#page=5), September 2019. | EDHS 2016, Ethiopia, women aged 15–49 who ever experienced physical or sexual violence. Retains the rounded summary figure. Chart 13 shows 66.3% for neither seeking help nor telling anyone. Chart 14 reports different subgroup results and the prose next to chart 13 contains an inconsistent aggregate. Use the summary and chart 13 only, not that aggregate or subgroup figures. |
| `stigma` · 50% | [Afrobarometer dispatch AD861](https://www.afrobarometer.org/publication/ad861-ethiopians-condemn-violence-against-women-but-consider-domestic-violence-a-private-matter/), 2024-09-23. | Ethiopia Round 9 (2023), adults 18+. Respondents considered criticism, harassment or shaming in the community somewhat or very likely for a woman who reported GBV to authorities. This is perceived likelihood, not an observed rate. |
| `marriage` · 40.3% | [UNFPA Ethiopia data dashboard](https://www.unfpa.org/GBV-dashboard/countries/ET), page undated. DHS input 2015–2016. | Ethiopian women aged 20–24 married or in a union before age 18 under SDG 5.3.1. The dashboard describes both under-15 and under-18 indicators; the displayed figure uses the under-18 indicator, corroborated by the [rounded UNICEF Ethiopia country indicator](https://data.unicef.org/country/ethiopia/). |
| `fgm` · 65% | [UNFPA Ethiopia data dashboard](https://www.unfpa.org/GBV-dashboard/countries/ET), page undated. Dashboard lists 2018–2020 as the source-data window. | Ethiopian girls and women aged 15–49 who had undergone female genital mutilation/cutting under SDG 5.3.2. This is the dashboard’s historical value, not a claim that Ethiopia fielded a new FGM survey in 2018–2020 or that 65% is current. UNICEF’s 2024 annual report attributes 65% to EDHS 2016, while its current child protection page cites a lower newer estimate. |

Study dates and publication dates are stored separately. Where a site provides only a study period, the card says the page is undated. Source metadata and official URLs stay the same when languages change. The four highlighted cards are shown initially, with five more in a disclosure. No rotation or comparative chart. The physical violence card has a decorative single-denominator donut with the same value in accessible text. Individual cards can be hidden and all hidden cards can be restored.

## Educational collection and campaign

The separate education collection has twelve items, with full wording in [the content dictionary](../frontend/lib/landing/messages.ts): physical abuse, emotional abuse, sexual violence and consent, economic abuse, controlling behaviour, digital violence, domestic violence, evidence preservation, confidential support, survivor autonomy, personal safety, and access to healthcare.

The campaign’s central message is **Your story belongs to you.** It links to guest guidance, public support, digital safety information and the existing account-based Safety Plan. Technology advice emphasizes using a safer device or communication channel when possible and considering escalation before changing credentials, turning off tracking or deleting evidence. [NNEDV Safety Net technology safety plan](https://www.techsafety.org/resources-survivors/technology-safety-plan). Healthcare copy encourages seeking care as appropriate while asking providers about confidentiality and reporting rules. [WHO clinical management guidance](https://iris.who.int/bitstream/handle/10665/380157/9789240100213-eng.pdf?sequence=1#page=40).

## Optional empowerment and learning

Visitors can open **Financial independence and skills development** from both the landing page and signed-in Safety Plan. Its checklists are optional and do not affect Safety Plan completion. Checked items are page-local, with no backend writes or account persistence. Galini does not collect financial details, recommend financial products, provide funding, or enroll anyone. No named financial institution or local service is listed without a separate verification of current eligibility and availability.

| Resource | What was verified 2026-12-11 |
| --- | --- |
| [IBM SkillsBuild](https://skillsbuild.org/adult-learners) | Official adult-learner catalog with free online digital and career skills training. Registration may be required. |
| [Microsoft Learn](https://learn.microsoft.com/en-us/training/) | Self-paced technology and Microsoft product training. The [provider FAQ](https://learn.microsoft.com/en-us/training/support/faq) states that self-paced training is free and reading requires no profile. Check individual lab, exam and instructor-led terms. |

These links are optional and direct. Ethiopia-based access and course eligibility were not tested from within the country. No partnership with either provider is claimed.

## Language, privacy and accessibility

- English, Amharic, Afaan Oromoo, and Tigrinya share Galini’s language switcher. Landing copy and educational/statistical wording are centralized in [copy](../frontend/lib/landing/copy.ts) and [messages](../frontend/lib/landing/messages.ts). The three non-English versions are drafts, visibly marked as pending qualified speaker review. No professional medical, legal, language or safeguarding approval is claimed.
- Data and images are bundled with the app. Statistics need no live data endpoint or third-party script. Dismissals are React memory only. No analytics, behavioral tracking, survey form or survivor stories were added. The existing language preference is saved separately. Guest reading without a sign-in is not anonymous access. Server, device and network logs can still exist. There is no anonymized incident dataset on this page.
- Supplied flower meadow art and Galini wordmark are locally served optimized WebP copies. The alternate artwork with a baked-in logo was not reused. The hero and disclosure motion use CSS. Landing-only GSAP reveals load on demand and are skipped with reduced-motion settings. The navigation tracks the current section without taking control of scrolling. Native disclosures, visible keyboard focus, a skip link, chart text, and an urgent help link support keyboard and assistive-technology access.

## Verification

Content tests cover all nine proposed values, the four featured cards, all twelve educational items in every locale, numeric preservation, source link format, and learning-link review dates. Live viewport and interaction verification requires a connected browser. Source checking does not substitute for a qualified-language review or direct verification of organizations.

The production build and standalone TypeScript check passed. Next.js reported the repository's existing missing ESLint dependency. All 34 frontend tests passed, plus two focused backend tests including the emergency contact endpoint. A local production HTTP smoke check returned 200 for the landing, assets, public guidance, safety, emergency, support directory, registration, and sign-in routes. The protected home, Evidence Vault and Safety Plan returned the expected guest redirect to sign-in. The generated HTML also contains the nine cards, links to both image assets, and valid in-page anchors. The in-app browser was unavailable, so no interactive viewport, dismiss/restore, or language-switch walkthrough was completed.
