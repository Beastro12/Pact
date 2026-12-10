# Library sources

Rechecked 2026-12-01 by the research lead (brief `docs/briefs/research-redo.md`). This replaces the 1 Dec content-lead file, where no source could be opened.

How to read this file:
- One `### ` section per source. `URL:` is the exact link the library uses. `Opened:` says the date and the route actually used to read the text. Lines starting with `> ` are copied from the source.
- `Supports:` lists the library ids that rely on the section. `Verdict:` says what the claim was and what it is now.
- `tests/unit/library-content.test.ts` checks that every `VER` benefit or note has a section here with its URL and at least one quote line.
- Routes: "page" means the URL itself, fetched with curl. "E-utilities" means `eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi` (PubMed abstract text, or PMC article XML). "Europe PMC" means the `www.ebi.ac.uk/europepmc/webservices/rest/search` API (`resultType=core`, which returns the full abstract). PMC pages served a reCAPTCHA wall after the first request, so later PMC articles were read through E-utilities or Europe PMC, as the brief allows.

## Summary (claim tags)

- Original table rows: 13. VER restored with a quote: 11 rows (some reworded). Still BLOCKED: 1 row (Mayo Clinic Q&A). One row is `P` by design (30-day window).
- New sources opened and quoted: 27 (review round, 1 Dec: Hunt 2018, Brown & Kuss 2020, Harvard Health, EHYT Päihdeneuvonta, the de Visser & Piper corrigendum).
- Quit line (safety rule 4): name, number, hours and URL quoted from Hengitysliitto today. Hours now `VER`.
- Alcohol help line: EHYT ry's Päihdeneuvonta, quoted from its own page today. Added to the alcohol entry, hours `VER`.
- Review round (1 Dec, independent reviewer opened 26 sources and found every quote): wording tightened per the reviewer; details are in the sections below.

## Original table rows (from `docs/briefs/phase-2-content.md`)

| # | Row | Now | Library id(s) | What changed |
|---|---|---|---|---|
| 1 | Nicotine receptors peak in week 1 (PMC2796827) | VER, reworded | nic-peak, nic-note-timing | The study shows receptors raised at 1 week, back to non-smoker level by 4 to 12 weeks. Text names the study size (19) and says "higher than in non-smokers at one week". A note says timing differs between studies. |
| 2 | Receptors normal by ~d21–28 (J Nucl Med 2007) | VER, reworded | nic-normal | Study size (16) and "about 21 days" from the abstract. |
| 3 | Cue cravings outlast receptor change (Mayo Clinic News Network) | BLOCKED (Mayo page). Claim now VER from a primary study | nic-cue | Mayo page could not be read (see Blocked hosts). The claim is now sourced to Bedi et al. 2011 (86 smokers, 35 days), which I opened. Mayo row stays open. |
| 4 | CB1 normal at ~d28 (PubMed 21747398) | VER, reworded | can-cb1 | "chronic daily cannabis smokers ... on a secure research unit ... about four weeks". |
| 5 | Part of CB1 difference closes within days (PMC4742341) | VER, reworded (stronger) | can-early | Source says the group difference was no longer evident after 2 days, in 11 cannabis-dependent men. Old text ("part of the difference") understated it. |
| 6 | Grey-matter recovery d1–14, dependent drinkers (PubMed 23072363) | VER, reworded | alc-brain-gm | Adds n = 49 and "partly recovered after two weeks". Keeps "people treated for alcohol dependence" and "light drinkers were not studied". |
| 7 | Recovery continues for months, fastest early (recoveryanswers) | VER, exact URL found | alc-brain-long, alc-note-pop | Exact recoveryanswers URL found and opened; primary paper (Durazzo et al. 2024, PMC10902196) also read. Review round: the library now links the primary paper and says "40 people followed to seven months"; recoveryanswers stays here as the secondary summary. |
| 8 | Phone: 2 weeks blocking mobile internet; 91% improved (PNAS Nexus) | VER, with exact numbers | pho-study, pho-attn, pho-time, pho-sleep, pho-mood, pho-social, pho-body, pho-self, pho-note-comply | Read via PMC11834938 as instructed. "91%" restored, and (review round) shown next to the comparison group, about half of whom also improved. Participants were from the US and Canada. Compliance and one-trial caveats are in a note. Pooled before/after results are labelled as such. |
| 9 | One-week social media break (PubMed 35512731) | VER | soc-week | Adds n = 154 and the four platforms. |
| 10 | 6 weeks off Facebook/Instagram, small mood gain (NBER w33697) | VER, reworded | soc-six | "a combined measure of happiness, depression and anxiety ... The effect was small." |
| 11 | Gaming: no receptor-level data | INF (looked) | gam-note-expect | I searched Europe PMC for gaming abstinence studies (see Searches). Found brain-imaging studies of gaming disorder only, none of brain change after a break in everyday players. Stays INF. |
| 12 | "Dopamine fasting" is not literal (Harvard Health 2020) | VER (review round, host allowed) | gen-dopamine-fasting | Exact Harvard URL opened and quoted; the note now cites it. The Psychology Today critics' quote stays below as a second source. |
| 13 | 30-day trial (Lembke; Psychology Today 2025) | `gen-30day` stays P; `gen-lembke` VER | gen-30day, gen-lembke, gen-not-treatment | Exact URL found. The article is by Mark S. Gold MD and describes Lembke's view. Text says so. |

## Sources

### Cosgrove et al. 2009, Arch Gen Psychiatry 66(6):666 (PMC2796827)
URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC2796827
Opened: 2026-12-01, page (full text).
Title: "β2-Nicotinic Acetylcholine Receptor Availability during Acute and Prolonged Abstinence from Tobacco Smoking". DOI 10.1001/archgenpsychiatry.2009.41.
> Participants Tobacco smokers (n=19) and an age-matched nonsmoker comparison group (n=20).
> Compared to nonsmokers, β2*-nAChR availability in the striatum, cortex and cerebellum of smokers was not different at one day of abstinence, significantly higher at 1week of abstinence and not different at 4 or 6-12 weeks of abstinence.
> These data suggest higher β2*-nAChR availability persists up to 1 month of abstinence, and normalizes to nonsmoker levels by 6-12 weeks of abstinence from tobacco smoking.
Supports: nic-peak, nic-note-timing.
Verdict: VER. Old text "receptor levels peak around now, then settle" reworded to "higher than in non-smokers at one week". The paper does not measure a peak day.

### Mamede et al. 2007, J Nucl Med 48(11):1829
URL: https://jnm.snmjournals.org/content/48/11/1829.short
Opened: 2026-12-01, page (abstract). Title: "Temporal Change in Human Nicotinic Acetylcholine Receptor After Smoking Cessation: 5IA SPECT Study". DOI 10.2967/jnumed.107.043471.
> We performed 5-123I-iodo-A-85380 (123I-5IA) SPECT on nonsmokers and smokers (n = 16) who had quit smoking for 4 h, 10 d, and 21 d
> The binding potential of nAChRs (Vt of 123I-5IA) in the brains of smokers decreased by 33.5% ± 10.5% after 4 h of smoking cessation, increased by 25.7% ± 9.2% after 10 d of smoking cessation, and decreased to the level of nonsmokers after 21 d of smoking cessation.
Supports: nic-normal.
Verdict: VER, reworded: "In a brain-scan study of 16 smokers, nicotine receptor levels were back to non-smoker levels about 21 days after quitting." The two receptor studies disagree on timing (21 days vs 4 to 12 weeks); note nic-note-timing says so.

### Bedi et al. 2011, Biol Psychiatry 69(7):708 (PubMed 20817135)
URL: https://pubmed.ncbi.nlm.nih.gov/20817135
Opened: 2026-12-01, Europe PMC (full abstract) and E-utilities (PubMed abstract). Title: "Incubation of cue-induced cigarette craving during abstinence in human smokers".
> Eighty-six non-treatment-seeking, adult smokers (≥10 cigarettes daily) were paid to abstain for 7 (Group 1), 14 (Group 2), or 35 (Groups 3 and 4) days. Abstinence was verified daily.
> Between and within groups, smoking-cue-induced craving increased with abstinence on some measures.
> Cue-induced craving did not decrease with abstinence on any measure.
> The observation that cue-induced craving increases with abstinence, even as "background" craving and withdrawal symptoms subside, might have treatment implications.
Supports: nic-cue.
Verdict: new source for original row 3 (Mayo page blocked). VER.

### Hughes 2007, Nicotine Tob Res 9(3):315 (PubMed 17365764)
URL: https://pubmed.ncbi.nlm.nih.gov/17365764
Opened: 2026-12-01, Europe PMC and E-utilities (abstract). Title: "Effects of abstinence from tobacco: valid symptoms and time course". Review of 120 studies.
> Anger, anxiety, depression, difficulty concentrating, impatience, insomnia, and restlessness are valid withdrawal symptoms that peak within the first week and last 2-4 weeks.
Supports: nic-sleep (insomnia), nic-work (difficulty concentrating).
Verdict: new source. Both were INF. Now VER.

### Taylor et al. 2014, BMJ 348:g1151 (PMC3923980)
URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC3923980
Opened: 2026-12-01, Europe PMC (abstract); E-utilities PubMed record 24524926. Title: "Change in mental health after smoking cessation: systematic review and meta-analysis". The brief calls it "2015"; it is BMJ 2014 (a corrected version was republished, PMC4817717).
> 26 studies that assessed mental health with questionnaires designed to measure anxiety, depression, mixed anxiety and depression, psychological quality of life, positive affect, and stress were included. Follow-up mental health scores were measured between seven weeks and nine years after baseline.
> Anxiety, depression, mixed anxiety and depression, and stress significantly decreased between baseline and follow-up in quitters compared with continuing smokers
> Smoking cessation is associated with reduced depression, anxiety, and stress and improved positive mood and quality of life compared with continuing to smoke.
Supports: nic-mood.
Verdict: new source. Was INF ("Irritability may ease"). Now VER, window day 42 to 365 to match the follow-up period. Studies are observational; text says "fell more in people who quit", not "quitting causes".

### World Health Organization, Tobacco: health benefits of smoking cessation (25 Feb 2020)
URL: https://www.who.int/news-room/questions-and-answers/item/tobacco-health-benefits-of-smoking-cessation
Opened: 2026-12-01, page.
> 2-12 weeks, your circulation improves and your lung function increases.
> 1-9 months, coughing and shortness of breath decrease.
Supports: nic-breath.
Verdict: new source. Was INF. Now VER, worded "If you smoked" because the page is about smoking, not snus or vaping.

### Chéruel et al. 2017, Tob Induc Dis 15:15 (PMC5329949)
URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC5329949
Opened: 2026-12-01, Europe PMC and E-utilities (PubMed 28261024 abstract). Title: "Effect of cigarette smoke on gustatory sensitivity, evaluation of the deficit and of the recovery time-course after smoking cessation".
> a follow-up study looking at the taste sensitivity recovery in smokers after smoking cessation (n = 24) and compared with non-smokers.
> After 2 weeks a recovery could be observed on the 3 Tip and the 2 edge loci; the recovery in the posterior loci was complete after 9 weeks, and in the dorsal loci recovery was observed only after 2 months or more.
> Smoking cessation does lead to a rapid recovery of taste sensitivity among smokers
Supports: nic-joy.
Verdict: new source. Was INF. Now VER.

### Hengitysliitto, Stumppi-palvelut ja elämä ilman nikotiinia
URL: https://www.hengitysliitto.fi/elamanlaatu-ja-hyvinvointi/savuttomuus/
Opened: 2026-12-01, page. `https://stumppi.fi` returns this page after a redirect (curl final URL, 1 Dec 2026).
> Stumppi-neuvontapuhelin 0800 148 484 maanantaisin ja tiistaisin kello 10–18 torstaisin kello 13–16
> Maksuton Stumppi-neuvontapuhelin tarjoaa sinulle yksilöllistä tukea ja neuvontaa.
> Puhelut ovat luottamuksellisia, ja voit soittaa myös kertomatta nimeäsi. Neuvontapuhelimeen vastaavat terveydenhuoltoalan ammattilaiset, jotka ovat perehtyneitä nikotiinituotteiden käytön lopettamiseen.
(English: Stumppi advice line 0800 148 484, Mondays and Tuesdays 10–18, Thursdays 13–16. Free. Confidential, you can call without giving your name. Answered by health professionals who know about quitting nicotine products.)
Supports: nicotine `support` line.
Verdict: name "Stumppi quit line (Hengitysliitto), free", URL, phone 0800 148 484 and hours "Mon and Tue 10–18, Thu 13–16" all VER today. `hoursTag` VER. Holiday exceptions are not on the page.

### D'Souza et al. 2016, Biol Psychiatry Cogn Neurosci Neuroimaging 1(1):60 (PMC4742341)
URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC4742341
Opened: 2026-12-01, E-utilities (PMC XML; the page served a reCAPTCHA wall). Title: "Rapid Changes in CB1 Receptor Availability in Cannabis Dependent Males after Abstinence from Cannabis".
> CB1R availability ... was measured in male CDs (n=11) and matched healthy controls (HCs) (n=19). CDs were scanned at baseline (while they were neither intoxicated nor in withdrawal), and after 2 days and 28 days of monitored abstinence.
> Compared to HCs, [11C]OMAR VT was 15% lower in CDs (effect size Cohen's d=−1.11) at baseline in almost all brain regions. However, these group differences in CB1R availability were no longer evident after just 2 days of monitored abstinence from cannabis.
> Cannabis dependence is associated with CB1R downregulation, which begins to reverse surprisingly rapidly upon termination of cannabis use and may continue to increase over time.
Supports: can-early.
Verdict: VER, reworded. Old text "part of the difference closed" understated the result; new text gives n = 11 men and "no longer different ... after just two days".

### Hirvonen et al. 2012, Mol Psychiatry 17(6):642 (PubMed 21747398)
URL: https://pubmed.ncbi.nlm.nih.gov/21747398
Opened: 2026-12-01, E-utilities (abstract; the PubMed page returned HTTP 429). Title: "Reversible and regionally selective downregulation of brain cannabinoid CB1 receptors in chronic daily cannabis smokers".
> Here we show, using positron emission tomography imaging, reversible and regionally selective downregulation of brain cannabinoid CB(1) receptors in human subjects who chronically smoke cannabis.
> After ∼4 weeks of continuously monitored abstinence from cannabis on a secure research unit, CB(1) receptor density returned to normal levels.
Supports: can-cb1.
Verdict: VER, reworded. Window moved to day 21 to 35 to centre on "about four weeks".

### Connor et al. 2022, Addiction 117(7):2075 (PMC9110555)
URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC9110555
Opened: 2026-12-01, Europe PMC (abstract); E-utilities PubMed record 34791767. Title: "Clinical management of cannabis withdrawal". Narrative review.
> Cannabis withdrawal is a well-characterized phenomenon that occurs in approximately half of regular and dependent cannabis users after abrupt cessation
> Symptom onset typically occurs 24-48 hours after cessation and most symptoms generally peak at days 2-6, with some symptoms lasting up to 3 weeks or more in heavy cannabis users. The most common features of cannabis withdrawal are anxiety, irritability, anger or aggression, disturbed sleep/dreaming, depressed mood and loss of appetite.
Supports: can-sleep.
Verdict: new source. Was INF. Now VER.

### Budney et al. 2003, J Abnorm Psychol 112(3):393 (PubMed 12943018)
URL: https://pubmed.ncbi.nlm.nih.gov/12943018
Opened: 2026-12-01, Europe PMC and E-utilities (abstract). Title: "The time course and significance of cannabis withdrawal".
> A 50-day outpatient study assessed 18 marijuana users during a 5-day smoking-as-usual phase followed by a 45-day abstinence phase.
> A withdrawal pattern was observed for aggression, anger, anxiety, decreased appetite, decreased body weight, irritability, restlessness, shakiness, sleep problems, and stomach pain. Onset typically occurred between Days 1-3, peak effects between Days 2-6, and most effects lasted 4-14 days.
Supports: can-mood.
Verdict: new source. Was INF ("ease after the first couple of weeks"). Now VER, window day 2 to 14.

### Schuster et al. 2018, J Clin Psychiatry 79(6):17m11977 (PMC6587572)
URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC6587572
Opened: 2026-12-01, Europe PMC (abstract); E-utilities PubMed record 30408351. Randomized trial.
> Eighty-eight adolescents and young adults (aged 16-25 years) who used cannabis regularly were recruited
> There was an effect of abstinence on verbal memory (P = .002) that was consistent across 4 weeks of abstinence, with no time-by-abstinence interaction, and was driven by improved verbal learning in the first week of abstinence.
> There was no effect of abstinence on attention: both groups improved similarly, consistent with a practice effect.
Supports: can-memory.
Verdict: new source. Was INF ("Memory and focus may feel sharper"). Now VER and reworded: memory yes, attention no. Review round: the first version said "Attention did not change", which was wrong; attention improved in both groups (practice effect). Now: "Attention improved just as much in those who kept using, so the gain was in memory, not attention."

### van Eijk et al. 2013, Alcohol Clin Exp Res 37(1):67 (PubMed 23072363)
URL: https://pubmed.ncbi.nlm.nih.gov/23072363
Opened: 2026-12-01, E-utilities (abstract; the PubMed page returned HTTP 429). Title: "Rapid partial regeneration of brain volume during the first 14 days of abstinence from alcohol".
> All 49 alcohol-dependent patients included in this study were scanned within the first 24 hours of detoxification and after 2 weeks of supervised abstinence.
> Already after 2 weeks of abstinence, a significant albeit partial recovery of GM volume occurred in several brain regions.
> Our results show that recovery of GM volume in alcohol-dependent patients starts within a few days after detoxification but varies between brain regions.
Supports: alc-brain-gm (also alc-note-pop).
Verdict: VER, reworded with n = 49. Keeps the population and "light drinkers were not studied".

### Durazzo, Stephens & Meyerhoff 2024, Alcohol 114:51 (PMC10902196), primary
URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC10902196
Opened: 2026-12-01, E-utilities (PMC XML, abstract). Title: "Regional cortical thickness recovery with extended abstinence after treatment in those with alcohol use disorder". PubMed 37657667.
> AUD participants were studied at approximately 1 week (n=68), 1 month (n=88) and 7.3 months (n=40) of abstinence.
> AUD demonstrated significant linear thickness increases in 25/34 ROI over 7.3 months of abstinence. The rate of change from 1 week to 1 month was greater than 1 month to 7.3 months in 19/34 ROIs.
Supports: alc-brain-long, alc-note-pop.
Verdict: VER. Review round: the library links this primary paper (was the recoveryanswers summary) and says "In 40 people treated for alcohol use disorder and followed to seven months".

### Recovery Research Institute summary of Durazzo et al. 2024 (secondary)
URL: https://www.recoveryanswers.org/research-post/brain-recovery-over-time-abstinence-after-alcohol-use-disorder/
Opened: 2026-12-01, page. The exact URL asked for in row 7. Kept as the plain-language secondary source; the library no longer links it.
> The findings of this study suggest that the brain has the capacity for physical recovery with continued abstinence, demonstrated by increased thickness in certain brain regions after 7.3 months of abstinence.
> The increase in brain thickness was more pronounced during early abstinence compared to the extended phase.
> ... impeded brain recovery in this sample of abstinent individuals who received treatment for alcohol use disorder
Supports: none directly (secondary to the section above).

### Ebrahim et al. 2013, Alcohol Clin Exp Res 37(4):539 (PubMed 23347102)
URL: https://pubmed.ncbi.nlm.nih.gov/23347102
Opened: 2026-12-01, Europe PMC and E-utilities (abstract). Title: "Alcohol and sleep I: effects on normal sleep". Review of studies in healthy volunteers.
> This review provides a qualitative assessment of all known scientific studies on the impact of alcohol ingestion on nocturnal sleep in healthy volunteers. At all dosages, alcohol causes a reduction in sleep onset latency, a more consolidated first half sleep and an increase in sleep disruption in the second half of sleep.
Supports: alc-sleep.
Verdict: new source. Was INF ("sleep may feel more settled"). Now VER, worded as what alcohol does to the second half of the night.

### de Visser & Piper 2020, Alcohol Alcohol 55(4):433 (PubMed 32391879)
URL: https://pubmed.ncbi.nlm.nih.gov/32391879
Opened: 2026-12-01, Europe PMC and E-utilities (abstract). Title: "Short- and Longer-Term Benefits of Temporary Alcohol Abstinence During 'Dry January' Are Not Also Observed Among Adult Drinkers in the General Population: Prospective Cohort Study".
> We compared 1192 Dry January participants and 1549 adult drinkers who did not attempt to abstain from alcohol. Key outcomes were self-rated physical health, psychological well-being (Warwick-Edinburgh Mental Well-Being Scale)
> Beneficial changes in health, WEMWBS, DRSE and AUDIT-C observed among people completing Dry January were not observed among other adult drinkers.
> Completion of Dry January is associated with short- and longer-term benefits to well-being that are not observed in the general population.
Corrigendum (Alcohol Alcohol 2022;57(2):272, doi 10.1093/alcalc/agab074, PubMed 34652419).
RAW TEXT NOT FETCHED (checked again 1 Dec, final polish). Routes tried with curl: PubMed record (title only, no body); Crossref `api.crossref.org/works/10.1093/alcalc/agab074` (metadata only, no abstract or body); doi.org → https://academic.oup.com/alcalc/article/57/2/272/6398062 (HTTP 403, Cloudflare "Just a moment..."); the Crossref-listed full-text PDF https://academic.oup.com/alcalc/article-pdf/57/2/272/42884646/agab074.pdf (HTTP 403, same Cloudflare page). No PMC or Europe PMC copy.
The quote below is WEBFETCH-BASED, NOT RAW: WebFetch at https://academic.oup.com/alcalc/article/57/2/272/6395012 on 2026-12-01 returned the page title and DOI 10.1093/alcalc/agab074 and the body as short pieces passed through its summarising model. Treat the wording as close to verbatim, not as checked verbatim:
> In the originally published version of this manuscript, there was an error in the third paragraph of the Results section.
> The percentage 30.2% should read 36.2% as follows:
> 69.8% of Dry January registrants completed the challenge, but only 36.2% of those who did not register completed it (χ2 = 220.96, P < 0.01).
> The result of the statistical test is accurate, and the conclusions drawn are not affected.
The corrigendum changes one completion percentage. It does not touch the well-being result, so alc-mood stands.
Supports: alc-mood.
Verdict: new source. Was INF. Now VER. Observational, self-selected participants.

### de Visser et al. 2016, Health Psychol 35(3):281 (PubMed 26690637)
URL: https://pubmed.ncbi.nlm.nih.gov/26690637
Opened: 2026-12-01, Europe PMC and E-utilities (abstract). Title: "Voluntary temporary abstinence from alcohol during 'Dry January' and subsequent alcohol use".
> 857 British adults (249 men, 608 women) participating in the "Dry January" alcohol abstinence challenge completed a baseline questionnaire, a 1-month follow-up questionnaire, and a 6-month follow-up questionnaire.
> Structural equation modeling revealed that participation in Dry January was related to reductions in alcohol consumption and increases in DRSE among all respondents at 6-month follow-up, regardless of success, but indicated that these changes were more likely among people who successfully completed the challenge.
(DRSE = drink refusal self-efficacy, named in the abstract.)
Supports: alc-social.
Verdict: new source. Old alc-social ("more present in conversations") was INF with no source found; reworded to what this study measured. VER.

### de Visser & Nicholls 2020, Psychol Health 35(11):1293 (PubMed 32216557)
URL: https://pubmed.ncbi.nlm.nih.gov/32216557
Opened: 2026-12-01, Europe PMC and E-utilities (abstract). Title: "Temporary abstinence during Dry January: predictors of success; impact on well-being and self-efficacy".
> In this study, 4232 adults participating in 'Dry January' completed a baseline questionnaire and a 1-month follow-up questionnaire.
> Participation in Dry January was associated with increases in well-being and GSE among all respondents: these changes were larger among people who successfully completed the challenge.
(GSE = general self-efficacy, named in the abstract.)
Supports: alc-self.
Verdict: new source. Was INF. Now VER.

### Mehta et al. 2018, BMJ Open 8(5):e020673 (PMC5942469)
URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC5942469
Opened: 2026-12-01, Europe PMC (abstract); E-utilities PubMed record 29730627. Prospective observational study.
> Inclusion criteria were baseline alcohol consumption >64 g/week (men) or >48 g/week (women). Exclusion criteria were known liver disease or alcohol dependence.
> Significant reductions from baseline in the abstinence group (all p<0.001) were found in: HOMA score (-25.9%, IQR -48.6% to +0.3%), systolic BP (-6.6%, IQR -11.8% to 0.0%), diastolic BP (-6.3%, IQR -14.1% to +1.3%), weight (-1.5%, IQR -2.9% to -0.4%)
> These findings demonstrate that abstinence from alcohol in moderate-heavy drinkers improves insulin resistance, weight, BP and cancer-related growth factors.
Supports: alc-body.
Verdict: new source. Was INF ("Skin, weight or stomach may feel calmer"). Now VER, reworded to the measured outcomes, window day 21 to 35.

### Lally et al. 2010, Eur J Soc Psychol 40(6):998 (doi 10.1002/ejsp.674)
URL: https://doi.org/10.1002/ejsp.674
Opened: 2026-12-01, Crossref (`api.crossref.org/works/10.1002/ejsp.674`, publisher-deposited abstract). doi.org resolves to onlinelibrary.wiley.com, which the proxy blocks, so the abstract was read through Crossref. Title: "How are habits formed: Modelling habit formation in the real world".
> To investigate the process of habit formation in everyday life, 96 volunteers chose an eating, drinking or activity behaviour to carry out daily in the same context (for example 'after breakfast') for 12 weeks.
> Nonlinear regressions fitted an asymptotic curve to each individual's automaticity scores over the 84 days. The model fitted for 62 individuals, of whom 39 showed a good fit.
> The time it took participants to reach 95% of their asymptote of automaticity ranged from 18 to 254 days; indicating considerable variation in how long it takes people to reach their limit of automaticity and highlighting that it can take a very long time. Missing one opportunity to perform the behaviour did not materially affect the habit formation process.
Supports: alc-habit, can-cue, gam-self, pho-cue, soc-cue.
Verdict: new source. These were INF ("cravings ... often ease as the routine changes"). Review round wording, used in all five: "In a study of 96 people building a new daily habit, the estimated time to become automatic ranged from 18 to 254 days among those whose data fit the model. Missing one day did not materially set it back." (final polish adds "among those whose data fit the model"). The range is modelled (estimated), from the 39 good fits among 96 people followed for 84 days, so the text says "estimated". gam-self says "may be starting to become a routine". The study is about forming new habits, not stopping old ones. The often-quoted "66 days" median is not in the abstract and is not used. Publisher full text: onlinelibrary.wiley.com was allowed on 1 Dec but serves a Cloudflare page to curl (twice, 30 s apart), and WebFetch cannot resolve it, so the wording rests on the Crossref abstract (see Blocked hosts).

### Terveyskirjasto (Duodecim), Alkoholivieroitusoireyhtymä ("krapula"), dlk00197
URL: https://www.terveyskirjasto.fi/dlk00197
Opened: 2026-12-01, page. Lääkärikirja Duodecim, 20.05.2026, päihdelääkäri Margareeta Häkkinen. Also read dlk00376 (Delirium tremens, same date and author).
> Alkoholivieroitusoireyhtymän oireita ovat hikoilu, nopea sydämen syke (yli 100/min), käsien vapina, unettomuus, ahdistuneisuus, pahoinvointi ja oksentelu, liikkeisiin liittyvä (motorinen) kiihtyneisyys, joskus hetkelliset näkö-, kuulo- tai kosketusharhat tai epileptiset kouristukset.
> Pienellä osalla alkoholivieroitusoireyhtymä etenee voimakkaan harhaiseksi ja hengenvaaralliseksi delirium tremens -tilaksi
> Alkoholin vieroitusoireet voivat olla niin voimakkaita, että henkilö ei omin avuin kykene lopettamaan alkoholinkäyttöään. Näissä tilanteissa henkilön tulee vuorokauden sisällä tai lähivuorokausien kuluessa kääntyä lääkärin tai päihdehoitoyksikön puoleen. Mikäli henkilöllä ilmenee vieroitusoireiden yhteydessä epileptisiä kouristuksia tai harha-aistimuksia, hänen tulee hakeutua tai hänet tulee toimittaa hoitoon päivystyksellisesti.
> Pitkään kestäneen runsaan alkoholinkäytön jälkeiset vieroitusoireet – kuten ahdistuneisuus, unettomuus ja ärtyneisyys – voivat kestää jopa viikkoja alkoholinkäytön loputtua.
From dlk00376: "Delirium tremens voi kehittyä 1–6 vuorokautta pitkään kestäneen ja runsaan alkoholinkäytön lopettamisen jälkeen. ... henkilön tajunnan taso ja keskittymiskyky ovat häiriintyneet ja hänen ajan- ja paikan tajunsa on hämärtynyt." (confusion)
(English: withdrawal symptoms include sweating, fast heart rate over 100/min, hand tremor, insomnia, anxiety, nausea; sometimes hallucinations or seizures. In a small share it progresses to life-threatening delirium tremens. Symptoms can be so strong a person cannot stop unaided; then see a doctor or addiction unit within a day or the next few days; with seizures or hallucinations, go to emergency care. After long heavy drinking, anxiety, insomnia and irritability can last weeks.)
Supports: alc-note-shaky, alc-note-guard; the "poor sleep can last a few weeks" line in alc-sleep howItFeels.
Verdict: new Finnish primary source. Both safety notes were INF; now VER. alc-note-guard adds the delirium tremens sentence from this page.
Review round (orchestrator decision, worded to follow this page): alc-note-shaky, the day-1 alc-time warning and alc-mood now say "If you feel shaky, sweaty or anxious, or your heart races, contact a doctor, health centre or addiction clinic within a day. If you have a seizure, see or hear things that are not there, or are confused, call 112." The page's "vuorokauden sisällä ... lääkärin tai päihdehoitoyksikön puoleen" gives "within a day", and "epileptisiä kouristuksia tai harha-aistimuksia ... päivystyksellisesti" gives the emergency line. Confusion is the delirium sign in dlk00376. Final polish: "addiction clinic" added, because the page names both "lääkärin tai päihdehoitoyksikön". The content test now requires "doctor, health centre or addiction clinic within a day", "seizure" and "112".

### Castelo et al. 2025, PNAS Nexus 4(2):pgaf017 (PMC11834938)
URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC11834938
Opened: 2026-12-01, E-utilities (PMC full-text XML). academic.oup.com shows a Cloudflare page, so the PMC copy was used as instructed. Title: "Blocking mobile internet on smartphones improves sustained attention, mental health, and subjective well-being". Authors Castelo, Kushlev, Ward, Esterman, et al.
> The intervention improved mental health, subjective well-being, and objectively measured ability to sustain attention; 91% of participants improved on at least one of these outcomes.
> when people did not have access to mobile internet, they spent more time socializing in person, exercising, and being in nature.
> Participants (n = 467) agreed to install a smartphone application (Freedom) that blocked all mobile internet access (including Wi-Fi and mobile data) from their phones for 2 weeks.
> We recruited American and Canadian participants from Prolific.co, an online labor pool. Only iPhone users were eligible
> finding that blocking mobile internet for 2 weeks reduces smartphone use and improves subjective well-being (SWB) (including life satisfaction and positive affect), mental health (more than antidepressants), and sustained attention (as much as being 10 years younger).
> Average screen time decreased in the Intervention group from 314 min at T1 to 161 min at T2 (Cohen's d z = 2.22, P < 0.001)
> Blocking mobile internet increased social connectedness (d z = 0.29, P < 0.001), feelings of self-control (d z = 0.66, P < 0.001), and sleep (d z = 0.14, P = 0.016).
> and sleep (M pre = 7.10, SD = 2.75; M post = 7.39, SD = 2.19; F (1,311) = 5.872, P = 0.016, d z = 0.15)
> These experience sampling results suggest that the intervention becomes increasingly beneficial as time progresses and that these benefits persist over time.
> of the 467 who committed to blocking mobile internet for 2 weeks, 266 set up the app required to do so and 119 (25.5% of those who committed) met our preregistered definition of "compliant" (having the block active for at least 10 of the 14 intervention days
> Even those who did not fully comply with the intervention experienced significant, though more modest, improvements.
> Across both conditions, 70.5% of participants reported better mental health postintervention than preintervention; this figure was 73.3% for SWB and 58.5% for objectively measured sustained attention. Overall, 90.7% of participants experienced an improvement in at least one of these three outcomes.
> From T1 to T2, more participants in the Intervention group improved compared with those in the Delayed Intervention group (SWB: 75 vs. 47%, χ 2 = 17.6, P < 0.001; mental health: 68 vs. 52%, χ 2 = 13.0, P < 0.001; sustained attention: 59 vs. 46%, χ 2 = 3.5, P = 0.062).
> To increase power, we pooled the data from both intervention conditions into combined "pre intervention" observations collected at baseline (T1) and "post intervention" observations collected immediately after the intervention for each group (T2 data for the Intervention group and T3 data for the Delayed Intervention group).
> In the Delayed Intervention group, daily screen time decreased slightly from 336 min at T1 to 322 min at T2 (d z = 0.32, P = 0.011) and dropped to 190 at T3
Supports: pho-study, pho-attn, pho-time, pho-sleep, pho-mood, pho-social, pho-body, pho-self, pho-note-comply.
Verdict: row 8 VER with the exact "91%". pho-attn, pho-time, pho-sleep, pho-mood, pho-social, pho-body and pho-self were INF and are now VER from this paper. Old text said "467 US adults"; corrected to US and Canada.
Review round: (1) pho-study keeps the 91% only next to the comparison group: over the same two weeks, 47% (well-being), 52% (mental health) and 46% (attention) of the comparison group also improved, so the text says "about half of the comparison group also improved". (2) pho-sleep, pho-social, pho-body and pho-self come from the pooled before/after analysis quoted above, not from a comparison with the control group; each text now says "comparing people before and after their two weeks of blocking (both groups pooled)". (3) pho-time gives the first group's before/after screen time and the comparison group's over the same two weeks (336 to 322 min). (4) pho-note-comply says all phone findings come from this one volunteer trial of US and Canadian iPhone users.

### Lambert et al. 2022, Cyberpsychol Behav Soc Netw 25(5):287 (PubMed 35512731)
URL: https://pubmed.ncbi.nlm.nih.gov/35512731
Opened: 2026-12-01, E-utilities (abstract; the PubMed page returned a bot challenge). Title: "Taking a One-Week Break from Social Media Improves Well-Being, Depression, and Anxiety: A Randomized Controlled Trial".
> We randomly allocated 154 participants (mean age of 29.6 years) to either stop using SM (Facebook, Twitter, Instagram, and TikTok) for 1 week or continue to use SM as usual.
> At a 1-week follow-up, significant between-group differences in well-being (mean difference [MD] 4.9, 95% confidence interval [CI] 3.0-6.8), depression (MD -2.2, 95% CI -3.3 to -1.1), and anxiety (MD -1.7, 95% CI -2.8 to -0.6) in favor of the intervention group were observed
Supports: soc-week.
Verdict: VER. The abstract does not say the participants were British, so the text does not say "UK".

### Allcott et al. 2025, NBER Working Paper 33697
URL: https://www.nber.org/papers/w33697
Opened: 2026-12-01, page. Title: "The Effect of Deactivating Facebook and Instagram on Users' Emotional State".
> People who deactivated Facebook for the six weeks before the election reported a 0.060 standard deviation improvement in an index of happiness, depression, and anxiety, relative to controls who deactivated for just the first of those six weeks. People who deactivated Instagram for those six weeks reported a 0.041 standard deviation improvement relative to controls.
Supports: soc-six.
Verdict: VER, reworded: "improved a combined measure of happiness, depression and anxiety. The effect was small."

### Allcott et al. 2019, NBER Working Paper 25514 (published AER 2020)
URL: https://www.nber.org/papers/w25514
Opened: 2026-12-01, page (abstract) and the paper PDF from nber.org (introduction). Title: "The Welfare Effects of Social Media".
> In a randomized experiment, we find that deactivating Facebook for the four weeks before the 2018 US midterm election (i) reduced online activity, while increasing offline activities such as watching TV alone and socializing with family and friends; ... (iii) increased subjective well-being
> Deactivating Facebook freed up 60 minutes per day for the average person in our Treatment group.
Supports: soc-time, soc-social.
Verdict: new source. Both were INF. Now VER.

### Tromholt 2016, Cyberpsychol Behav Soc Netw 19(11):661 (PubMed 27831756)
URL: https://pubmed.ncbi.nlm.nih.gov/27831756
Opened: 2026-12-01, Europe PMC and E-utilities (abstract). Title: "The Facebook Experiment: Quitting Facebook Leads to Higher Levels of Well-Being".
> Based on a 1-week experiment with 1,095 participants in late 2015 in Denmark
> taking a break from Facebook has positive effects on the two dimensions of well-being: our life satisfaction increases and our emotions become more positive. Furthermore, it was demonstrated that these effects were significantly greater for heavy Facebook users, passive Facebook users, and users who tend to envy others on Facebook.
Supports: soc-self.
Verdict: new source. Old soc-self ("compare yourself less") was INF; reworded to what was measured (life satisfaction, larger in people who envy others). VER.

### Maerevoet et al. 2025, Front Public Health (PubMed 40520283)
URL: https://pubmed.ncbi.nlm.nih.gov/40520283
Opened: 2026-12-01, E-utilities (abstract). Title: "Causal effects of social media use on self-esteem, mindfulness, sleep and emotional well-being: a social media restriction study".
> Participants in the experimental condition were asked to limit their SMU to a maximum of 30 min (divided across their preferred apps) per day for two consecutive weeks
> During the experiment, we monitored self-esteem, mindfulness, sleep, and emotional well-being.
> In conclusion, this study found no benefits from a temporary social media reduction on mental health outcomes.
Supports: soc-note-null; the reason soc-sleep stays INF and says "Studies have not shown this clearly yet".
Verdict: new source, a null result. Added so the social entry does not read as one-sided.

### De Rosa et al. 2024, Sleep Med 124:91 (PubMed 39284267)
URL: https://pubmed.ncbi.nlm.nih.gov/39284267
Opened: 2026-12-01, E-utilities (abstract). Title: "Video gaming and sleep in adults: A systematic review". 26 studies.
> Observational studies showed an association between excessive video gaming, poor sleep quality, and delayed sleep timing, whereas habitual and/or casual use was not associated with poor sleep
> Experimental evidence shows that playing an arousing VG before sleep delays sleep onset with possible alteration of sleep structure
Supports: gam-sleep.
Verdict: new source. Was INF ("go to bed earlier and sleep better"). Now VER, worded as what the review found. Review round: the text now also says "casual play was not linked with poor sleep" (first quote above: "habitual and/or casual use was not associated with poor sleep").

### Psychology Today, "Do We Need to Detox From Dopamine?" (Mark S. Gold MD, Addiction Outlook)
URL: https://www.psychologytoday.com/us/blog/addiction-outlook/202502/detoxing-from-dopamine
Opened: 2026-12-01, page. "Updated November 25, 2025 | Reviewed by Hara Estroff Marano". URL dated 2025-02.
> Anna Lembke, professor of psychiatry at Stanford University, contends that many human problems today stem from a world increasingly designed to overstimulate the brain's dopamine system
> Lembke encourages dopamine fasting—abstaining from activities such as social media for a set period as a way to restore the brain's natural responsivity to pain and pleasure
> Dopamine fasting—typically for 30 days, but at least five to 10 days—entails a break from old behavioral patterns
> The goal is resetting the brain's reward system by abstaining from highly stimulating activities.
> Critics argue that you cannot "detox" from dopamine, a naturally occurring neurotransmitter essential for survival. The real issue, they contend, is dopamine overstimulation, not dopamine itself. And while dopamine fasting may work for mild compulsions, it's no substitute for real addiction treatment.
Supports: gen-lembke, gen-not-treatment (and, as a second source, gen-dopamine-fasting).
Verdict: exact URL found (row 13). The article is not by Lembke; it is Mark S. Gold describing her view. gen-lembke VER, reworded to say so. gen-30day stays `P` (the owner's chosen window). gen-not-treatment is new. Review round: gen-dopamine-fasting now cites the Harvard Health page (next section).

### Harvard Health Publishing, "Dopamine fasting: Misunderstanding science spawns a maladaptive fad" (Peter Grinspoon MD, 26 Feb 2020)
URL: https://www.health.harvard.edu/blog/dopamine-fasting-misunderstanding-science-spawns-a-maladaptive-fad-2020022618917
Opened: 2026-12-01, page (curl). The URL 301-redirects to the same path on www.harvardhealth.org, allowed by the owner on 1 Dec.
> February 26, 2020 By Peter Grinspoon, MD
> The dopamine fast, created by California psychiatrist Dr. Cameron Sepah, has very little to do with either fasting or dopamine. As Sepah told the New York Times, "Dopamine is just a mechanism that explains how addictions can become reinforced, and makes for a catchy title. The title's not to be taken literally."
> While dopamine does rise in response to rewards or pleasurable activities, it doesn't actually decrease when you avoid overstimulating activities, so a dopamine "fast" doesn't actually lower your dopamine levels.
> What Sepah intended with his dopamine fast was a method, based on cognitive behavioral therapy, by which we can become less dominated by the unhealthy stimuli — the texts, the notifications, the beeps, the rings — that accompany living in a modern, technology-centric society.
Supports: gen-dopamine-fasting.
Verdict: row 12 done. VER. Text: "'Dopamine fasting' is a loose name. Its creator said the title is not to be taken literally, and a Harvard Health article notes that avoiding stimulating activities does not actually lower your dopamine levels. It was meant as a way to be less driven by stimuli such as notifications."

### Hunt, Marx, Lipson & Young 2018, J Soc Clin Psychol 37(10):751 (doi 10.1521/jscp.2018.37.10.751)
URL: https://doi.org/10.1521/jscp.2018.37.10.751
Opened: 2026-12-01, Crossref (`api.crossref.org/works/10.1521/jscp.2018.37.10.751`, publisher-deposited abstract). doi.org resolves to guilfordjournals.com, allowed on 1 Dec, but it serves a Cloudflare page to curl (twice, 30 s apart) and WebFetch cannot resolve it. Title: "No More FOMO: Limiting Social Media Decreases Loneliness and Depression".
> After a week of baseline monitoring, 143 undergraduates at the University of Pennsylvania were randomly assigned to either limit Facebook, Instagram and Snapchat use to 10 minutes, per platform, per day, or to use social media as usual for three weeks.
> The limited use group showed significant reductions in loneliness and depression over three weeks compared to the control group. Both groups showed significant decreases in anxiety and fear of missing out over baseline, suggesting a benefit of increased self-monitoring.
Supports: soc-lonely (new benefit, social).
Verdict: new source, VER. Worded as a limit, not a full break: "limiting Facebook, Instagram and Snapchat to 10 minutes a day per app for three weeks reduced loneliness and depression compared with normal use."

### Brown & Kuss 2020, Int J Environ Res Public Health 17(12):4566 (PMC7345987)
URL: https://pmc.ncbi.nlm.nih.gov/articles/PMC7345987
Opened: 2026-12-01, E-utilities (PubMed 32599962 abstract). Title: "Fear of Missing Out, Mental Wellbeing, and Social Connectedness: A Seven-Day Social Media Abstinence Trial".
> employing a combination of an experimental within-subjects mixed methodology using surveys to obtain both quantitative and qualitative data, this study aimed to compare psychosocial factors of fear of missing out (FoMO), mental wellbeing (MWB), and social connectedness (SC) before and after seven days of SM abstinence.
> Results revealed that participants (N = 61) experienced a significant increase in MWB and SC, and a significant decrease in FoMO and smartphone use following SM abstinence.
Supports: soc-note-nocontrol.
Verdict: new source, VER, used only with "no control group" (the design is within-subjects, before vs after).

### EHYT ry, Päihdeneuvonta (alcohol and drug helpline)
URL: https://ehyt.fi/paihde-peli-info/paihdeneuvonta/
Opened: 2026-12-01, page. `https://paihdeneuvonta.fi/` redirects here (curl final URL). Page title: "Päihdeneuvonta: Maksutonta tukea päihteidenkäytön aiheuttamaan huoleen - EHYT ry".
> Soita maksuttomaan numeroon 0800 900 45, saat apua päihdetyön ammattilaisilta ympäri vuorokauden, vuoden jokaisena päivänä. Puhelut ovat luottamuksellisia ja anonyymeja.
> Päivystämme 24/7, joten voit soittaa meille vuoden jokaisena päivänä, mihin kellonaikaan tahansa.
> Soittaminen Päihdeneuvonnan numeroon 0800 900 45 on maksutonta kaikkialta Suomesta.
> Jos olet akuutissa hädässä tai hengenvaarassa, soita hätänumeroon 112.
> Emme anna hoitoa tai lääketieteellisiä ohjeita.
(English: call the free number 0800 900 45 for help from substance-work professionals around the clock, every day of the year; confidential and anonymous; free from anywhere in Finland; in acute danger call 112; they do not give treatment or medical instructions.)
Supports: alcohol `support` line.
Verdict: name "Päihdeneuvonta (EHYT ry), free", URL, phone 0800 900 45, hours "24/7, every day of the year (checked 1 Dec 2026)", all VER today. hoursTag VER. A test checks the quote is here.

## Blocked hosts and pages (not done, not downgraded)

State after the owner allowed more hosts on 1 Dec 2026 (www.harvardhealth.org, paihdelinkki.fi, ehyt.fi, paihdeneuvonta.fi, a-klinikka.fi, onlinelibrary.wiley.com, guilfordjournals.com, each with www.).

| Host | Item | What happened (1 Dec 2026) |
|---|---|---|
| newsnetwork.mayoclinic.org | Row 3, Mayo Clinic News Network Q&A "Smokers' brains change in response to high levels of nicotine" | STILL BLOCKED. Exact URL: https://newsnetwork.mayoclinic.org/discussion/smokers-brains-change-in-response-to-high-levels-of-nicotine/. curl reaches the host but the site's CDN (Akamai) returns "Access Denied" (HTTP 403) to the script; WebFetch says the host is outside the allowed network domains. I did not try to get around the site's block. Not quoted. The claim itself rests on Bedi et al. 2011. |
| onlinelibrary.wiley.com | Lally et al. 2010 full text (review item 14) | STILL BLOCKED. The proxy now allows it, but the site serves a Cloudflare "Just a moment..." page to curl (two tries, 30 s apart). WebFetch: "getaddrinfo ENOTFOUND onlinelibrary.wiley.com" (not in its allowed domains). The wording rests on the Crossref abstract. |
| guilfordjournals.com | Hunt et al. 2018 full text (review item 14) | STILL BLOCKED. Same as Wiley: Cloudflare page to curl (two tries, 30 s apart); WebFetch "getaddrinfo ENOTFOUND guilfordjournals.com". The wording rests on the Crossref abstract. |
| academic.oup.com | de Visser & Piper 2020 corrigendum | Cloudflare page to curl. Read through WebFetch instead (see that section). Done. |
| www.harvardhealth.org | Row 12, Harvard Health dopamine fasting | RESOLVED 1 Dec after the owner allowed the host. Opened and quoted. |
| ehyt.fi, paihdeneuvonta.fi | Alcohol help line (Päihdeneuvonta) | RESOLVED 1 Dec. paihdeneuvonta.fi redirects to the EHYT page; opened and quoted. |
| paihdelinkki.fi, a-klinikka.fi | Alcohol help line (other operators) | Not needed: the operator's own page (EHYT) verified the line. Not opened. |
| thl.fi | THL pages | Cloudflare "Just a moment..." page (site bot wall, not the network). Not needed once Terveyskirjasto was readable. |
| www.cdc.gov | CDC "Benefits of quitting" | Akamai "Access Denied". Not needed: the WHO page covers the same claim. |

## Searches with nothing usable (INF kept after looking)

All on 2026-12-01 through the Europe PMC REST search API unless noted.
- Gaming abstinence: `(TITLE:"gaming abstinence" OR TITLE:"abstinence from gaming" OR TITLE:"abstinence from video gam*" OR TITLE:"abstain from gaming" OR TITLE:"84-h abstinence")` (3 hits: a 7-day study of gaming-disorder patients on a lab reward task, a letter, a predictor study) and a broader `(abstinence OR abstain OR "break from") AND ("video gaming" OR "video games") AND (randomized OR experiment) AND (sleep OR well-being)` (508 hits, first 10 read, none tested a gaming break in everyday players). Gaming time, mood, focus, social, work, body, money and joy stay INF. gam-note-expect stays INF.
- Social comparison and loneliness after a social media break: `("social media" OR Facebook OR Instagram) AND (abstinence OR break OR deactivat* OR limiting) AND (loneliness OR "social comparison" OR envy) AND (randomized OR experiment*)`. Found Tromholt 2016 by title; nothing else directly on comparison. The reviewer then pointed to Hunt et al. 2018 and Brown & Kuss 2020, which I had missed; both are now opened and used (sections above).
- Social media break and sleep: `("social media" OR smartphone) AND (abstinence OR restriction OR "break" OR reduction) AND sleep AND (RCT OR meta-analysis)`. Found only the null trial (Maerevoet 2025). soc-sleep stays INF and says the evidence is unclear.
- Smell and taste after quitting smoking: broad search returned 14,767 unrelated hits; a title search found Chéruel 2017 (used) and studies of smell after quitting (Frye 1990, Laryngoscope 2020, NSHAP 2019) that show slow, years-long recovery of smell. Smell is therefore no longer promised in nic-joy or nic-breath.
- Cannabis 30-day break outcomes: the Clear30 app paper (2025) describes users, not outcomes.
- Not searched for a source because the claim is arithmetic on the owner's own input or plainly practical: every money item, and "time back" items without a study (alc-time, can-time, gam-time, nic-time). These stay INF.

## Still INF (with reason)

- Alcohol: alc-morning, alc-money, alc-time, alc-work, alc-joy (no study of these outcomes found in the Dry January literature I could open; the 2025 scoping review PMC12415855 full text is not downloadable through E-utilities or Europe PMC).
- Nicotine: nic-money, nic-time, nic-social, nic-self, nic-note-dopa.
- Cannabis: can-money, can-time, can-work, can-social, can-self, can-joy.
- Gaming: all except gam-sleep and gam-self.
- Phone: pho-work, pho-money, pho-joy.
- Social media: soc-brain, soc-sleep, soc-work, soc-joy, soc-body, soc-money.
- Every "Not medical advice" note stays INF (it is a rule, not a claim).

## Finnish aliases

Checked 2 Dec 2026 by `scripts/check-aliases.py` (brief: `docs/briefs/finnish-aliases-verified.md`). Replaces the memory-based set in commit 4a7bc8f (never merged).

### Tools (VER)
- Kotus *nykysuomen sanalista*, copy in `scripts/data/kotus-kaikkisanat.txt` (93,086 lines, 93,085 distinct headwords; source, SHA-256 and licence in `scripts/data/README.md`). LGPL / EUPL 1.1 / CC BY 3.0.
- Voikko: `voikko-fi 2.5-1build1`, `python3-libvoikko 4.3.2-1build1` (Debian/Ubuntu packages). `analyze()` gives BASEFORM and WORDBASES (compound parts with their lemmas).

### Method
1. **False positives, per `stem*` alias.** Candidates: every Kotus headword starting with the stem, plus every string `stem + 0–2 letters + Finnish ending` that Voikko accepts (Voikko cannot generate forms, so we generate and let it accept or reject; this reaches inflected forms whose headword does not start with the stem, e.g. *puhelimme* from *puhella*). For a headword, only its own reading counts; a productive compound reading (several parts, baseform not in Kotus) gives way to a lexical one (*krapulasta* is *krapula*, not *krapu+lasta*); surname/place-name readings are ignored. A candidate is **related** when a reading's BASEFORM or a WORDBASES part is in the habit's lemma list (`scripts/data/alias-vocabulary.json`), **unrelated** when no reading is and the word (or its lemma) is in Kotus. One unrelated or ambiguous Kotus match fails the stem: we have no frequency data, so we err toward failing. A Kotus headword Voikko does not know is split into two Voikko words (first part in base form); if that fails it counts as unrelated.
2. **Expected matches.** `scripts/data/alias-corpus.json`: 207 names (alcohol 41, nicotine 30, gaming 28, social 28, phone 25, cannabis 23; 36 that match nothing; 17 English). The script derives each name's habits from Voikko lemmas (any reading; a compound counts if any part is a habit lemma) and fails if they differ from the written `expect`. Words Voikko does not know (slang, brands) match only through `unknownStems` (UNV). English names use the English word list (INF).
3. **Matcher agreement.** `tests/unit/library-content.test.ts` runs the app's real `matchEntries` on every corpus name, one library entry at a time (so the safety fallback words in `library.ts` do not count), and requires the expected habits exactly, plus `matchLibrary` must never prefill a name that should match nothing.
4. Alias limit: 60 per habit since D-018 (alcohol uses 48, nicotine 34). `overflowAliases` in the vocabulary file would be checked the same way if a habit outgrew the limit (none now).

### Stems rejected (Kotus/Voikko evidence, VER)
| Stem | Catches (Kotus headword or Voikko-accepted form → lemma) | Used instead |
|---|---|---|
| tupak* | tupakeittiö (tupa+keittiö), tupakki (own lemma), tupakaan (tupa) | tupakan*, tupakat*, tupakoi*, tupakato*, tupakkala*, tupakkatau*, tupakka, tupakkaa |
| tupakk*, tupakka* | tupakki; tupakkamassi (Kotus, unknown to Voikko, no split) | as above |
| tupako* | tupako (tupa + -ko) | tupakoi* |
| nuusk* | nuuskia, nuuskija (to sniff), nuuskaista | nuuska, nuuskaa*, nuuskan*, nuuskat*, nuuskato* |
| nuuska* | nuuskaista (Kotus) | as above |
| savuk* | savukala, savukaasu, savukinkku, savukanava (savu+…) | savuke*, savukk* |
| sätkä*, sätkät* | sätkättää, sätkätys | sätkä, sätkät |
| veip* | veipä (viedä + -pä) | veipp* (UNV) |
| kalja* | kaljaasi, kaljama (Kotus) | kalja, kaljaa, kaljat* |
| kaljaa* | kaljaasi (inflected) | kaljaa |
| kaljo*, kaljoi* | kaljoitella (Kotus) | kaljoja*, kaljoitta |
| viina* | viinakset (Voikko lemma viinas) | viina, viinaa*, viinan*, viinat* |
| viini* | viinimarja, viinietikka, viinirypäle (P notAbout, below); viinittää (Kotus, unknown to Voikko) | viini, viiniä*, viinit, punaviini*, valkoviini* |
| viinit* | viinittää | viinit |
| viine* | viineri (pastry) | viinej* |
| raittii* | raitti (Kotus), raittiin ambiguous raitis/raitti | raittiu*, raitis, raittiina |
| tipatt* | tipatta (tippa, abessive) | tipaton*, tipattom* |
| peli* | pelikaani, pelimanni (lexicalised) | peli, pelit*, pelej*, pelie*, peliä*, peliai*, pelikiel*, pelikons* |
| puhelin* | puhelinseksi (lexicalised), puhelinhan (puhella) | puhelin, puhelint*, puhelinpaasto |
| puhelim* | puhelimme (puhella, "we talked") | puhelime*, puhelimi* |
| puhelinp* | puhelinpa (puhella) | puhelinpaasto |
| some* | somero, somerikko, somentaa, somentua, soma | some, somen, somea*, somet*, somep*, somev*, somes*, somee*, someil* |
| somen* | somentaa, somentua | somen |
| insta* | installaatio, installoida, instanssi | instat (UNV) |
| konsoli* | passed the Kotus check (Kotus lacks konsolidointi) but the corpus caught "Konsolidointi" (Voikko: konsolidoida) | konsoli, konsolia*, konsolit*, konsolip* |
| sätkiä*, ryyp*, ryyppä* | sätkiä (verb); ryypiskellä, ryyppäjäiset | not used |

Run against 4a7bc8f's lists, the script fails 6 of its stems: kalja*, viina*, tupak*, nuuska*, sätkä*, puhelim* (exit 1).

### Judgements that are not dictionary-checked
- P (owner confirmed 10 Dec 2026, a native speaker): `notAbout` compounds: viinimarja (currant), viinietikka (vinegar), viinirypäle (grape). Voikko gives viini as a part; the head noun decides the meaning. No definition dictionary is in the toolchain.
- INF: vocabulary choices: alkoholisti, alkoholismi, alkoholisoitua, krapulainen count as alcohol words (Voikko gives them as their own lemmas, not as alkoholi/krapula).
- UNV: slang and brands unknown to both Kotus and Voikko: kossu, bisse, skumppa, pössy, gandza, ganja, jointti/jointit, weed, snus, vape, veippaus, röökata, pleikka/pleikkari, playstation, xbox, fortnite, tiktok, snapchat, reddit, insta(t), someilu, scrollaus/skrollaus/doomscrollaus. Their stems collide with no Kotus word (VER); their meaning is not dictionary-checked.
- Known semantic false positives (kept, in the corpus with notes): "Raitis ilma" (raitis = sober and fresh; one Voikko lemma; Kotus lists raitisilma), "Weed the garden", "Drink some water" (Finnish some = social media).


### Brand aliases (10 Dec 2026)
- Added (UNV for meaning, VER by `check-aliases.py` run for dictionary collisions): gaming `steamia`, `steamin`, `steamiin`, `steamissa`, `steamista`, `steam games`, `steam deck`, `twitch`, `twitchiä`, `twitchin`, `twitchissä`, `twitchistä`, `roblox*`, `minecraft*`, `fortnite*` (replaces `fortnitea`), `valorant*`, `league of legends`, `counter strike` (the app normalises "Counter-Strike"), `epic games`; social `linkedin*`, `threadsi*`, `bluesky*`, `pinterest*`. The matching unknownStems / english entries are in `alias-vocabulary.json` (needed by the script).
- Rejected: bare `steam` (collides with "Steam room sauna"); `steami*` (English steaming, steamed, steamer); `twitch*` (twitchy); bare `threads` (collides with "Threads of yarn"), so only the Finnish-inflected `threadsi*` (Threadsia, Threadsin). Bare "Steam", "Threads" and inflected multiword names (Counter-Strikea) are left to the round trip.
- Deliberately NOT added: netflix and other streaming (not in any library habit), whatsapp, discord, telegram (messengers: not clearly social-media use or gaming; ambiguous), "x" (single letter, ambiguous). The round trip (user picks the habit once, the app remembers) covers them.
- "Pinterest-ideoita leipomiseen" matches social: it is Pinterest, a social platform.

### Alias limit and "pot" (D-018, 2 Dec 2026)
- The schema limit went from 30 to 60. The 22 verified overflow aliases are now in the library files. All 207 corpus names agree with the matcher; precision and recall are 1.000 for every habit against the Voikko-derived labels (VER, `PACT_ALIAS_METRICS=1`).
- English "pot" dropped (reviewer finding confirmed: "Pot plants on the balcony" matched cannabis). The corpus now expects it to match nothing; "weed" stays.
- Compound head-word rule (D-018 item 5): NOT applied, pending the orchestrator. Measured with Voikko on this corpus, "a compound counts only if its last WORDBASES part is a habit lemma" turns 18 habit names into non-matches (Alkoholitauko, Kaljalakko, Lonkerotauko, Drinkkitauko, Raittiusviikko, Tupakkalakko, Tupakanpoltto, Tupakkatauko, Nikotiinipussit, Kannabistauko, Kannabisvapaa, Pelitauko, Pelikielto, Peliaika, Puhelinpaasto, Kännykkäpaasto, Somepaasto, Somevapaa) (VER). In Kotus it treats tupakkalakko and tupakkatauko exactly like viinimarja (VER). The three INF `notAbout` compounds stay until then.

### Review round 2: paradigm check (2 Dec 2026)
The first corpus was written by the same author as the aliases, so its recall of 1.0 was overfit (reviewer: 11 of 25 fresh probes missed). The check now measures recall on every form of every habit lemma, not on hand-picked names.

**Paradigm method (`scripts/check-aliases.py`, VER by run).**
- For every lemma in `alias-vocabulary.json` the script generates candidate strings and keeps the ones Voikko analyses as that lemma: BASEFORM = lemma, or the only lexical WORDBASES part is the lemma (pelaamaton = pelaa(pelata)+ma+ton; tupakaton = tupaka(tupakka)+ton).
- Candidate strings are built from a base, then up to two stem letters, then an ending. The bases are the lemma minus 2 or 3 letters, plus their consonant-gradation variants (kk/k, pp/p, tt/t, t/d, nt/nn, nk/ng, mp/mm, lt/ll, rt/rr, k/∅, ht/hd). The endings cover case, number, verb person and tense, participles, infinitives, comparatives and the -ton/-tön caritive.
- Strings that break vowel harmony are not sent to Voikko. Voikko cannot generate forms; it only accepts or rejects them.
- Compounds: the lemma (nouns only), or its genitive singular, is joined to a generic head (tauko, vapaa, lakko, paasto, kone, aika, kielto, ilta, viikko, lasi, lasillinen, riippuvuus, addiktio, käyttö). A compound is kept when Voikko accepts it with the lemma as the first part.
- Rule-based exclusions:
  - Possessive and clitic forms (Voikko POSSESSIVE, FOCUS or KYSYMYSLIITE; -hAn and -pA are detected as a valid form plus the clitic). Pact names are not written that way.
  - Forms that are also a Kotus word with another meaning, e.g. nuuskia "to sniff", sätkiä "to twitch", raittiin (raitti), puhelin (puhella). These are left to the corpus. "sätkiä" was added as a whole word on purpose, because the reviewer probe "Ei sätkiä" must match.
- Every kept form must match its habit through the library aliases; alcohol and nicotine forms must also trip the safety fallback words. The forms are written to `scripts/data/alias-paradigm.json`, and vitest runs the app's real matcher, `isAlcoholPact` and `isNicotinePact` on all of them.
- Coverage on 2 Dec 2026 (forms caught by the library aliases / forms checked):

| Habit | Library | Safety fallback |
|---|---|---|
| Alcohol | 1472/1697 | 1697/1697 |
| Nicotine | 846/863 | 863/863 |
| Gaming | 293/293 | – |
| Phone | 175/175 | – |
| Social | 174/174 | – |
| Cannabis | 117/117 | – |

**Over the 60-alias limit (BLOCKED on the schema, orchestrator).** Full coverage needs 165 aliases for alcohol (60 in the library + 105 verified in `overflowAliases`) and 77 for nicotine (60 + 17).
- The cause is the false-positive rule. A short stem that would cover a lemma fails on one Kotus collision, and then each inflection group needs its own stem:
  - viina* fails on viinakset
  - viini* fails on viinittää and the notAbout compounds
  - kalja* fails on kaljaasi and kaljama
  - kaljo* fails on kaljoitella
  - ryyp* fails on ryypiskellä
  - sätkä* fails on sätkättää
  - nuuska* fails on nuuskaista
- The 60 library aliases were chosen greedily by coverage (a corpus name weighs 25 forms). Every corpus name is caught.
- The check exits 1 with "OVER LIMIT" until the limit is raised or the requirement changes. The over-limit forms are listed in alias-paradigm.json, and vitest checks they are not matched yet.

**English pass.** A stem fails if it starts a common English word (lowercase entries of `/usr/share/dict/american-english`, package wamerican 2020.12.07-2) that is not one of the habit's English words.
- Replaced: somet* → somett* (sometimes, something); somep* → somepa* (someplace); weed* → weed, weediä (weeded, weeding); jointi* → jointit (jointing); scroll* → scrolla*, scrolling (scroll, scrolls).
- marihuana and vape* are counted as the habit's own English words.
- Whole words: "some" is kept as a written exception (`englishOk`). It is the core Finnish word, and "Drink some water" stays a known false prefill.

**insta (item 5).** insta, instaa, instassa, instasta, instaan and instat are in neither Kotus, Voikko nor the English list (VER, checked one by one), so as whole words they collide with nothing. Their meaning (Instagram) is UNV. insta* stays rejected (installaatio, instanssi).

**Productive compounds.** A string that Voikko accepts only as an ad-hoc compound, whose baseform is not a Kotus headword, is counted as "productive-only" and does not fail a stem.
- sikari* reaches sika+rieha, sika+riekko and similar (415 strings).
- viski* reaches "viskin", which Voikko also reads as its own lemma (viskin, viskimen…; not in Kotus, 42 strings).
- These are possible words, not common ones. Kotus is the measure of "common", so they don't fail the stem.

**Safety fallback words (`src/lib/library.ts`).**
- Added for alcohol: vodk*, konjak*, romm*, liköör*, samppanj*, ryyp*, juopot*, drinkk*, drinke*, drinki*, kaljo*, siider*, viske*, känni*, känne*, tipato*, tipatto*, raitis*, krapul*.
- Added for nicotine: sätk*, nikotii*, savuto*, savutto*.
- They are greedy on purpose: they only show the guard or the quit line. Kotus words they catch that Voikko does not tie to the habit (printed by the script on every run):
  - ryyp*: ryypiskellä
  - viske*: viskellä
  - raitis*: raitisilma
  - sätk*: sätky, sätkytellä
  - savuto*: savutorvi
  - viin*: viineri, viinimarja
  - tupak*: tupakeittiö
- Unit tests: "Ei vodkaa", "Ryyppäämätön tammikuu", "Ei konjakkia", "Ei rommia" → isAlcoholPact; "Ei sätkiä" → isNicotinePact.

**Corpus.** 280 names: alcohol 58, nicotine 45, gaming 45, social 35, phone 31, cannabis 31, nothing 39.
- 25 review-round-2 probes, rebuilt from the round-2 notes, because the reviewer's exact list was not in the repo.
- 48 names generated with seed 20261202 from random paradigm forms and templates (Ei X, Vähemmän X, X-tauko, X pois, Ilman X).
- Expected values come from Voikko.
- The check also caught konsol* on "Konsolidointi" (Kotus lacks konsolidoida), so konsol* is replaced by konsoli-specific stems.

**Runtime.** About 100 s on 4 cores. About 70 s of that is Voikko spell-checking 13.5 M generated strings, in parallel and deduplicated. Voikko analyses are cached in-process. I didn't cut coverage to get under 90 s.
