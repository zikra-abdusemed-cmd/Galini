# Codex Task: Galini Landing Page, GBV Awareness Dashboard, Ethiopian Statistics and Survivor Empowerment Campaign

You are Member 2, responsible for Galini's public-facing experience, GBV awareness content, Ethiopian statistics dashboard, and survivor empowerment campaign.

Your work must align with the existing project architecture, documentation, privacy model, and implemented features.

## 1. Mandatory project inspection

Before writing or modifying code:

1. Read the project's Markdown documentation, especially:
   - README.md
   - IMPLEMENTATION_STATUS.md
   - API documentation
   - Security documentation
   - Deployment documentation
   - Architecture and feature documentation.
2. Inspect the existing frontend structure, landing page, routes, components, styling system, localization files, authentication flow, and available backend APIs.
3. Inspect existing GBV guidance, evidence preservation, safety planning, support directory, consultation, and privacy features.
4. Identify what is implemented, partially implemented, documented only, or planned.
5. Follow the existing architecture and technology stack. Do not rebuild existing functionality unnecessarily.

Do not advertise a feature as available if it is not implemented. If a requested feature requires backend work, document the dependency and implement only what can be completed safely within your scope.

---

## 2. Landing page redesign

Create a modern, polished, responsive landing page that clearly communicates Galini's purpose.

Galini

Protect. Preserve. Respond.

Suggested hero heading:

Your Safety. Your Voice. Your Choice.

Suggested supporting text:

Galini is a privacy-focused platform designed to help survivors of gender-based violence access guidance, document experiences, explore support options, and make informed decisions about their safety and future.

The landing page must communicate that Galini addresses gender-based violence broadly, not only digital violence.

### Hero section

Include:

- Galini branding and logo, if available.
- Clear navigation.
- A strong headline and concise introduction.
- A primary "Get Guidance" action.
- A "Find Support" action.
- An easily accessible emergency-support link.
- A clear privacy and safety message.
- An appealing but calm visual design.

Emergency information and essential guidance must remain accessible without requiring login.

### Suggested landing page sections

1. Hero / introduction.
2. Ethiopian GBV statistics.
3. Understanding gender-based violence.
4. How Galini works.
5. Survivor safety, privacy and protection.
6. Digital safety and online abuse protection.
7. Support and professional guidance.
8. Financial independence and empowerment pathway.
9. Digital skills and learning resources.
10. Languages supported.
11. About Galini and the team.
12. Campaign message and call to action.
13. Footer with relevant links and emergency information.

---

## 3. Ethiopian GBV statistics and awareness dashboard

Create a dedicated GBV awareness section using the following nine proposed Ethiopian statistics.

The purpose is to help visitors understand the different forms of gender-based violence, the barriers survivors face, and why confidential support and accessible guidance matter.

### Mandatory source verification

The statistics below are supplied as initial research material. Before adding them to the application:

- Open and inspect the original source.
- Confirm the figure appears in the cited publication.
- Confirm the population and age range.
- Confirm the survey year or study period.
- Confirm the definition of violence used.
- Confirm whether the figure represents lifetime experience, recent experience, or another measure.
- Confirm the geographic coverage.
- Preserve the original publication date and reference URL.
- Do not silently substitute a different statistic.

If a figure cannot be verified, do not publish it as established fact. Mark it for review in the content documentation and either replace it with a verified statistic or omit it from the public dashboard.
### Nine proposed statistics

1. Physical violence — 24%

Proposed wording:

24% of Ethiopian women aged 15–49 have experienced physical violence since the age of 15.

Proposed source: EDHS 2024/25, UNICEF Ethiopia.

Original source:
https://www.unicef.org/ethiopia/child-protection

2. Domestic / spousal violence — 34%

Proposed wording:

Approximately one in three ever-married Ethiopian women aged 15–49 had experienced physical, sexual or emotional spousal abuse.

Source: EDHS 2016, UN Women analysis.

Original source:
https://africa.unwomen.org/sites/default/files/Field%20Office%20Africa/Attachments/Publications/2020/EDHS%202016%20VAW%20Analysis%20Sep%202019.pdf

3. Sexual violence — 10%

Proposed wording:

In the 2016 Ethiopian survey, approximately one in ten women aged 15–49 had experienced sexual violence.

Source: EDHS 2016.

Original source:
https://preview.dhsprogram.com/pubs/pdf/SR241/SR241.pdf

4. Intimate partner violence — 19.8%

Proposed wording:

An estimated 19.8% of ever-partnered Ethiopian women and girls aged 15–49 experienced physical or sexual partner violence within a 12-month period.

Source: UNFPA estimates based on studies from 2000–2018.

Original source:
https://www.unfpa.org/GBV-dashboard/countries/ET

5. Barriers to seeking help — 22.5%

Proposed wording:

Fewer than one in four Ethiopian women experiencing physical or sexual violence sought assistance, according to an analysis of 1,540 women.

Source: BMC Women's Health, 2021; analysis of EDHS 2016 data.

Original research:
https://pmc.ncbi.nlm.nih.gov/articles/PMC8710004/

6. Non-disclosure and lack of assistance — 66%

Proposed wording:

Two-thirds of Ethiopian women who experienced physical or sexual abuse neither disclosed the experience to anyone nor sought assistance.

Source: UN Women analysis of EDHS 2016.

Original report:
https://africa.unwomen.org/sites/default/files/Field%20Office%20Africa/Attachments/Publications/2020/EDHS%202016%20VAW%20Analysis%20Sep%202019.pdf

7. Perceived stigma surrounding reporting — 50%

Proposed wording:

Half of Ethiopian respondents believed that women reporting gender-based violence to authorities were likely to face negative reactions such as harassment or shaming.

Source: Afrobarometer, September 2024.

Original research:
https://www.afrobarometer.org/publication/ad861-ethiopians-condemn-violence-against-women-but-consider-domestic-violence-a-private-matter/

8. Child marriage — 40.3%

Proposed wording:

Approximately four in ten Ethiopian women aged 20–24 entered marriage or a union before turning 18.

Source: UNFPA, DHS 2015–2016.

Original source:
https://www.unfpa.org/GBV-dashboard/countries/ET

9. Female genital mutilation — 65%

Proposed wording:

An estimated 65% of Ethiopian women and girls aged 15–49 have undergone female genital mutilation.

Source: UNFPA, survey data from 2018–2020.

Original source:
https://www.unfpa.org/GBV-dashboard/countries/ET

### Statistics presentation requirements

For each verified statistic, store:

- Unique content ID.
- Percentage or numerical value.
- Category.
- Short title.
- Explanation.
- Population.
- Age range, where applicable.
- Geographic coverage.
- Survey year or study period.
- Publication date.
- Source organization.
- Original source URL.
- Verification status.
- Translation in all four supported languages.

Do not present national survey statistics as Galini user statistics or incident reports.

Never add percentages from different surveys together or present them as directly comparable. The nine statistics have different definitions, populations, survey years, and measurement periods.

Clearly distinguish:
- Lifetime prevalence.
- Recent or 12-month prevalence.
- Spousal violence.
- Intimate partner violence.
- Perceptions and attitudes.
- Barriers to seeking help.
- Harmful practices.

Do not imply that every figure measures the same phenomenon.

### Recommended four highlighted statistics

Give visual priority to these four, once their sources and definitions are verified:
| Statistic | Connection to Galini |
|---|---|
| 24% physical violence | Physical violence awareness, evidence preservation and safety guidance |
| 34% spousal abuse | Awareness of multiple forms of domestic violence |
| 66% non-disclosure / no assistance | The importance of accessible and confidential guidance |
| 50% perceived negative reactions to reporting | Survivor autonomy, privacy and survivor-controlled support |

The 24% statistic may be the primary visual highlight if its EDHS 2024/25 attribution and exact wording are confirmed.

---

## 4. GBV educational awareness collection — 12 content items

Alongside the nine statistical cards, create an educational content collection containing the following twelve messages.

These are general educational statements, not Ethiopian survey statistics. Label them accordingly.

1. Physical abuse

Physical violence includes hitting, pushing, kicking and other acts that cause bodily harm.

2. Emotional abuse

Humiliation, intimidation, threats and manipulation can be forms of abuse, even without physical injuries.

3. Sexual violence

Sexual activity without freely given consent is sexual violence. Marriage does not remove the need for consent.

4. Economic abuse

Controlling someone's money, preventing employment or restricting access to essential resources can constitute economic abuse.

5. Controlling behaviour

Restricting someone's movements, friendships or communication can be a form of abuse.

6. Digital violence

Online harassment, cyberstalking and unauthorized account monitoring can be forms of gender-based violence.

7. Domestic violence

Abuse can occur within marriages, intimate relationships and family settings.

8. Evidence preservation

Messages, photographs, medical records and incident notes may help document abuse when safely preserved.

9. Confidential support

Survivors can explore available support options without immediately committing to a formal report.

10. Survivor autonomy

Survivors have the right to make informed decisions about their next steps.

11. Personal safety

Immediate safety takes priority over collecting evidence.

12. Access to healthcare

Medical care after physical or sexual violence can be important even when someone does not wish to report to police.

### Educational content UI

Create an approachable awareness section with:

- Category icons.
- Short explanations.
- Expandable educational cards where useful.
- A clear distinction between educational information and statistical research.
- Links to relevant Galini guidance pages where implemented.

Avoid overwhelming visitors with too much text at once.

---

## 5. Dashboard presentation and interactions

Suggested dashboard heading:

Awareness begins with knowledge.

Supporting text:

Understand gender-based violence and discover your options for safety and support.

Suggested primary statistic card:

24%

of Ethiopian women aged 15–49 have experienced physical violence since age 15.

EDHS 2024/25 · UNICEF Ethiopia

Read the source.

Only display this card with that wording if the source verification confirms it.

### Visual presentation

Use:

- Large statistic cards.
- Animated numerical counters.
- Clean bar charts where comparisons are meaningful.
- Donut charts only where a valid denominator exists.
- Infographic-style representations.
- Category-based illustrations.
- Expandable source information.
- Subtle transitions.

Important requirements:

- No fabricated data.
- No unsupported comparisons.
- No invented denominators.
- Clear labels, units, population, and reporting periods.
- Screen-reader-friendly text alternatives.
- Respect reduced-motion preferences.
- No automatic rotation of statistics.

### Dismissible statistics

Make statistical cards dismissible so visitors can control their viewing experience.

Requirements:

- No automatic carousel or forced rotation.
- Allow users to close individual cards.
- Provide a way to revisit dismissed statistics.
- Do not store sensitive personal information about which GBV topics a visitor viewed.
- Avoid external tracking.
Store the content locally or serve it through the existing application backend. Do not introduce external analytics or tracking dependencies.

---

## 6. Survivor safety, anonymity and online abuse protection campaign

The landing page must include a dedicated campaign section focused on:

Survivor Safety. Privacy. Protection.

Galini must communicate that survivors deserve to seek help without being exposed to further abuse, surveillance, harassment, or unnecessary disclosure.

### Campaign objectives

1. Promote survivor safety.
2. Protect privacy and personal information.
3. Support people experiencing online abuse.
4. Explain how survivors can access guidance safely.
5. Encourage informed, voluntary decisions.
6. Help survivors discover pathways toward independence.

### Suggested campaign message

Your story belongs to you. Your safety comes first.

You deserve support without judgment, pressure, or unnecessary exposure. Whether you are experiencing violence at home, in a relationship, at work, or online, Galini aims to help you understand your options, protect your information, and take your next steps at your own pace.

Suggested supporting message:

You are more than what happened to you. You deserve safety, dignity, privacy, and the freedom to choose your future.

Include calls to action:

- Get Guidance.
- Explore Digital Safety.
- Find Support.
- Create a Safety Plan.

Only link these buttons to features that actually exist.

### Digital abuse awareness

Explain that online abuse can include:

- Cyberstalking.
- Online harassment.
- Threats and intimidation.
- Unauthorized access to accounts.
- Non-consensual sharing of private images.
- Impersonation.
- Location tracking.
- Monitoring of devices or communications.

Provide practical safety information where appropriate, including account security, safer communication, and device privacy.

Do not recommend actions that could increase risk without explaining that the safest choice depends on the survivor's circumstances.

For example, abruptly changing passwords, disabling tracking, or deleting evidence can alert an abuser or escalate danger in some situations.

### Privacy and anonymity requirements

Ensure that the application follows privacy-by-design principles.

- Collect only information necessary for a clearly explained purpose.
- Avoid exposing survivor identities in public interfaces.
- Do not expose private incident records through public APIs.
- Do not send sensitive survivor details to third-party analytics services.
- Do not store sensitive browsing or awareness-topic histories unnecessarily.
- Do not expose personal information in application logs.
- Apply appropriate encryption and access controls to sensitive stored data.
- Avoid sensitive notifications.
- Make sharing and referral voluntary and consent-based.
- Distinguish anonymous access from registered-account access.

Important: Do not promise complete anonymity unless the entire technical system has been reviewed to support that claim. Explain any information that may still be collected, such as account details, server logs, or information voluntarily provided by a user.

If data is described as anonymized, ensure the process removes identifying information and reduces re-identification risks. Pseudonymized data must not be described as fully anonymous.

Do not collect or publish survivor stories, images, or testimonials without explicit informed consent and a clear safeguarding process.

### Safe exit and emergency access

If the project already has an emergency lock or safe-exit feature, integrate it appropriately.

If it does not exist, do not falsely advertise it as available.

Emergency and essential safety information must remain accessible without login.

---

## 7. Financial independence and survivor empowerment pathway

Add a dedicated landing page section and a guidance-plan pathway explaining that safety and recovery may also involve economic independence.

Suggested heading:

Building a future on your own terms.

Suggested supporting message:
Access to skills, financial knowledge, and economic opportunities can help survivors build greater independence. Galini aims to help users explore relevant learning opportunities and women-focused financial resources when they choose to do so.

### Optional financial empowerment pathway

Add an optional section within the guidance plan that allows a survivor to explore:

1. Digital skills training.
2. Vocational and professional skills development.
3. Entrepreneurship and small-business learning.
4. Financial literacy.
5. Savings education and savings groups.
6. Women-focused financial services and institutions.
7. Employment and income-generation opportunities.

This pathway must be optional. It must never be presented as a requirement for receiving GBV support.

### Guidance plan integration

If the existing guidance-plan feature supports structured steps, add a separate optional category called:

Financial Independence and Skills Development

Possible steps:

- Explore digital skills resources.
- Identify an area of interest.
- Find relevant skills training.
- Learn about budgeting and savings.
- Explore suitable women-focused financial resources.
- Review available employment or entrepreneurship opportunities.

Let the user choose whether to include this pathway in their plan.

Do not automatically enroll users in a course, savings group, loan, or financial service.

Do not pressure survivors to become financially independent before seeking safety or support.

### Women-focused finance and savings

Provide information about relevant financial resources only after verifying the institution, service, eligibility requirements, location, and current availability.

Do not imply that Galini provides loans, grants, savings accounts, or financial products itself.

Do not guarantee access to funding.

Do not recommend financial products or collect sensitive financial information unless a clearly justified, secure feature has been designed.

Make clear that these resources are optional and separate from emergency or GBV support.

---

## 8. Digital skills resources and external links

Add a dedicated section called:

Learn. Build Skills. Explore Opportunities.

Provide useful links to reputable digital skills learning resources.

Research and select resources that are:

- Credible and established.
- Accessible online.
- Suitable for beginners.
- Relevant to digital literacy, computer skills, coding, online work, entrepreneurship, or professional development.
- Free or clearly labeled if paid.
- Accessible from Ethiopia where possible.

Potential organizations and platforms to investigate include:

- Google Digital Skills / Grow with Google.
- Cisco Networking Academy.
- Microsoft Learn.
- IBM SkillsBuild.
- freeCodeCamp.
- Coursera financial aid and relevant free learning opportunities.
- Ethiopian digital skills and women-in-technology initiatives, where their current programs can be verified.

Do not assume that a course is free, available in Ethiopia, or currently accepting learners without checking.

For every resource, include:

- Name.
- Short description.
- Skills covered.
- Cost or free-access information, if verified.
- Eligibility or access limitations, if relevant.
- Official website link.
- Last verification date.

Open links safely and do not embed third-party trackers.

Do not create fictional training providers, scholarships, financial services, or partnerships.

Make external resource links optional. Users should be able to access the rest of Galini without visiting them.

---

## 9. Four-language support

All landing page content, statistics, educational messages, and campaign messages must support:

1. English.
2. Amharic.
3. Afaan Oromo.
4. Tigrinya.

### Localization requirements
- Use centralized translation files.
- Do not hardcode translations throughout components.
- Preserve the exact meaning of statistics.
- Translate the source descriptions and educational messages.
- Keep source URLs unchanged.
- Preserve population, age range, survey year, and percentage in every language.
- Support correct Unicode rendering.
- Check text wrapping and layout in each language.
- Ensure language switching works throughout the landing page and dashboard.

Sensitive GBV, legal, medical, financial, and safety-related translations must be reviewed by qualified speakers. Do not present unreviewed machine translations as professionally verified.

If a translation is not yet reviewed, clearly record that status in the project documentation.

---

## 10. About Galini and team information

Add a section introducing Galini and its purpose.

Use actual team member names only if they are documented in the project or explicitly provided.

Do not invent:

- Team biographies.
- Professional qualifications.
- Organizational partnerships.
- Government affiliations.
- Survivor testimonials.
- Claims of service delivery.

Clearly explain that Galini is a platform for guidance, documentation, and access to information and support options, according to its actual implemented capabilities.

---

## 11. Visual design requirements

The overall aesthetic should be:

- Modern.
- Calm.
- Welcoming.
- Trustworthy.
- Survivor-centered.
- Accessible.
- Professional.

Suggested palette:

- Soft pink.
- Warm beige.
- Off-white.
- Muted purple.
- Dark neutral text for readability.

Use:

- Clean typography.
- Generous spacing.
- Rounded cards.
- Subtle shadows.
- Consistent icons.
- High-quality illustrations where appropriate.
- Restrained animations.
- Clear visual hierarchy.

Avoid:

- Graphic or distressing imagery.
- Excessive red emergency styling throughout the page.
- Excessive animations.
- Cluttered layouts.
- Generic corporate dashboard aesthetics.
- Images that portray survivors as helpless or powerless.

The visual design should communicate dignity, hope, autonomy, and empowerment without minimizing the seriousness of GBV.

Ensure responsive layouts for mobile, tablet, and desktop.

---

## 12. Accessibility, privacy and performance

Ensure:

- Semantic HTML.
- Keyboard navigation.
- Visible focus states.
- Accessible color contrast.
- Appropriate alternative text.
- Screen-reader-friendly statistics and charts.
- Reduced-motion support.
- Optimized images and assets.
- No unnecessary frontend dependencies.
- No third-party tracking.
- No unnecessary collection of personal data.
- No sensitive topic history stored without a clear purpose and informed consent.

Do not use external APIs to load the statistics or awareness content at runtime. The content should remain available through the local application or its existing backend.

---

## 13. Testing and documentation

Test:

- Landing page on mobile, tablet, and desktop.
- All navigation links and calls to action.
- Guest access to emergency information.
- Statistics and source links.
- Accurate labels and publication years.
- All twelve educational messages.
- Dismissible statistics and the ability to revisit them.
- Chart rendering and accessible text alternatives.
- Four-language switching.
- Financial empowerment pathway navigation.
- Digital skills resource links.
- Privacy and data-handling behavior.
- Loading and error states.
- Production build.

Update relevant Markdown documentation with:

- Landing page structure.
- All nine proposed statistics and their verification status.
- Exact source links and publication dates.
- Population and measurement limitations.
- The twelve educational messages.
- Campaign messaging.
- Anonymization and privacy considerations.
- Financial empowerment pathway.
- Digital skills resources and verification dates.
- Translation and review status.
- Accessibility improvements.
- Tests performed.
- Known limitations.


