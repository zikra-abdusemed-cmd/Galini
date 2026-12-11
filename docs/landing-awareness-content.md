# Public landing page and awareness content

Reviewed: 11 December 2026. This is a static public page. No analytics, external runtime data, user topic history, survivor stories, or financial intake are added.

## Landing page

The public route `/` now introduces Galini, links guest-accessible Guidance, safety and Emergency information, and explains that GBV includes violence at home, in relationships, at work and online. It includes the awareness collection, privacy and survivor-autonomy campaign, optional learning links and product limitations. It does not claim that anonymous use is guaranteed. Existing Find Support and Emergency routes are used; public directory integration remains subject to verified source data and API contracts as described in `docs/integration-guide.md`.

## Statistics and source review

All nine supplied figures are published as static national research cards with source links, populations, survey/study period, organization and measurement notes. Card dismissal exists only in component memory and resets on page reload; no topic-view preferences are persisted. Each card can be reopened from its source disclosure. Statistics are not directly comparable and do not represent Galini users or incidents.

| ID | Figure and exact scope | Source / publication or data period | Status |
| --- | --- | --- | --- |
| physical-2025 | 24% of women aged 15–49 experienced physical violence since age 15 | UNICEF Ethiopia, EDHS 2024/25; child protection page | Verified; lifetime since age 15 |
| spousal-2016 | 34% of ever-married women aged 15–49 experienced emotional, physical and/or sexual violence by current or most recent husband/partner | UN Women Ethiopia, further analysis of EDHS 2016; September 2019 | Verified |
| sexual-2016 | 10% of women aged 15–49 experienced sexual violence at some point in life by husband or anyone else | EDHS 2016 further analysis / DHS report; 2017 report | Verified; lifetime, different from 7% in preceding year |
| ipv-12m | 19.8% of ever-partnered women and girls aged 15–49 experienced physical or sexual IPV in 12 months | UNFPA country dashboard; studies 2000–2018 | Verified on dashboard; dashboard publication date not stated |
| help-2021 | 22.5% sought help among 1,540 reproductive-age women in analysis who experienced violence | BMC Women's Health; 2021; EDHS 2016 analysis | Verified; sample is those reporting physical/sexual violence |
| disclosure-2016 | 66% neither sought help nor told anyone among women experiencing physical and/or sexual violence | UN Women Ethiopia, EDHS 2016 analysis; September 2019 | Verified |
| reporting-stigma-2024 | 50% of respondents judged criticism, harassment or shaming somewhat/very likely after reporting to authorities | Afrobarometer AD861; published 23 September 2024; Round 9 (2021/2023 module) | Verified; perception measure, not survivor prevalence |
| child-marriage | 40.3% of women aged 20–24 entered union before 18 | UNFPA dashboard; DHS 2015–2016 | Verified as dashboard figure; older estimate. UNICEF now reports EDHS 2025 prevalence of 32%; measures/surveys must not be conflated |
| fgm-2020 | 65% of women and girls aged 15–49 have undergone FGM/C | UNFPA dashboard; population survey data 2018–2020 | Verified as dashboard figure; older data. UNICEF now reports EDHS 2025 prevalence of 58% for women aged 15–49 and 41% for girls aged 15–19 |

Source links: [UNICEF Ethiopia child protection](https://www.unicef.org/ethiopia/child-protection); [UN Women EDHS 2016 analysis](https://africa.unwomen.org/sites/default/files/Field%20Office%20Africa/Attachments/Publications/2020/EDHS%202016%20VAW%20Analysis%20Sep%202019.pdf); [DHS SR241](https://preview.dhsprogram.com/pubs/pdf/SR241/SR241.pdf); [UNFPA Ethiopia dashboard](https://www.unfpa.org/GBV-dashboard/countries/ET); [BMC Women's Health study](https://pmc.ncbi.nlm.nih.gov/articles/PMC8710004/); [Afrobarometer AD861](https://www.afrobarometer.org/publication/ad861-ethiopians-condemn-violence-against-women-but-consider-domestic-violence-a-private-matter/).

The UNFPA page does not state a publication date; source survey periods are preserved instead. Where UNICEF EDHS 2025 data supersede older dashboard estimates, the card retains the requested sourced figure and expressly records the limitation. No unlabeled replacement or arithmetic comparison is made.

## Education and campaign

The public collection contains the 12 requested general education messages: physical abuse, emotional abuse, sexual violence and consent, economic abuse, controlling behaviour, digital violence, domestic violence, safe evidence preservation, confidential support, survivor autonomy, personal safety, and healthcare. These are educational messages and are not presented as survey findings.

Campaign copy: “Your story belongs to you. Your safety comes first.” Safety guidance notes that changing passwords, disabling tracking, or moving evidence may raise risk in some circumstances. Calls to action target existing `/guidance`, `/safety`, `/support-directory`, `/emergency`, and `/safety-plan` routes. The app is not an emergency service, law firm, or therapist.

## Empowerment resources

An optional pathway links to official public learning sites: Microsoft Learn, IBM SkillsBuild, Cisco Networking Academy, and freeCodeCamp. Their online catalogs were opened on 11 December 2026. They are not described as locally available programs or partnerships; individual eligibility, access, language and course terms can vary and should be checked at the destination. No course is free of charge unless that status is stated by the provider; Microsoft Learn, IBM SkillsBuild and freeCodeCamp describe free learning, while Cisco terms can vary. No financial institution, loan, grant, or employment service is advertised.

## Localization and accessibility

The section labels and all 12 education entries have English, Amharic, Afaan Oromo and Tigrinya strings in `frontend/lib/i18n/awareness.ts`. Statistics and some campaign/resource detail remain canonical English and are marked as draft/fallback on non-English locales. All non-English sensitive copy is **REVIEW REQUIRED** by qualified speakers; this implementation is not a linguistic or safeguarding review. Exact percentages, age ranges and survey periods stay in source-backed English metadata to avoid changing their meaning.

Cards use semantic headings, disclosure controls, keyboard-operable buttons, source links with new-tab labels, visible focus styling, reduced-motion global styles, and text values rather than inaccessible charts. Statistics can be dismissed and restored in the current page view. No automatic rotation or animation is used.

## Known limitations and handoff

- Provider and emergency content remains governed by the public API, verification provenance and empty/error state work in the integration guide. The landing links to existing routes without reproducing the directory.
- Emergency route content is informational; Galini is not a dispatcher.
- Learning availability from Ethiopia is not guaranteed. Check current terms with the provider.
- No financial resource or local training initiative was verifiably established for this update.
- Qualified translation, accessibility and safeguarding review remain outstanding.
- No runtime tests or production build have yet been recorded for this change.
