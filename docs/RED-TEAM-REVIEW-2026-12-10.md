# Red-team review of 2026-12-10 — what was done with each finding

The running log for Claude Code sessions working through the red-team review the DGS received on
2026-12-10 (DGS: "follow the instructions here to fix the errors and bugs. This is a full-sweep
red-team review from another Claude code session"). The review itself is NOT in this repository:
it stays in the DGS's Downloads folder as `red-team-review.zip` (its `00-START-HERE.md` explains
it; `findings.json` holds every record by its RT id). It was made against `e2c88e4`; every line
number in it is a line of that commit.

**How each finding is handled** (the plan the DGS approved on 2026-12-10):

1. Re-checked against the code at HEAD and `docs/DECISIONS.md` first: one already fixed, wrong or
   settled by a recorded decision is skipped, with the reason below.
2. A failing test first (a scenario in `tests/scenarios/` for an engine bug); a test that passes
   on the code before the fix means no change.
3. Fixed, verified (`npx tsc --noEmit`, `npm test`, `npm run build`, `npm run e2e` for anything a
   student sees, WebKit and Firefox when layout changes), committed with the RT ids, pushed.
4. Wording a student reads is listed in `docs/WORDING-REVIEW.md` (W-CL744 on) and in the report.
5. Pinned verdicts (DGS 2026-12-10, “Yes, update and list”): when the only rows of
   `tests/verdicts.json` that move are those the finding describes, they are updated and every
   moved row is listed in the report; any other moved row stops the fix for the DGS.
6. Part A of the review's questions (Q1–Q24) changes no code until the DGS answers; part B
   (Q25–Q29) goes ahead on the default answer, except RT-012 (Q25), which waits. The review's
   five rules-sheet edits are the DGS's to make.

**Status** — `fixed` (commit), `skipped` (why), `waiting` (for the DGS's answer, by question).

| RT | severity | what | status |
|---|---|---|---|
| RT-001 | high | A later retake re-dated an on-time core area or specialization, so it read completed after the four semesters | fixed — `6b7d781` |
| RT-008 | medium | A core area met by a transfer-credit block row was dated by its posting term and could read late | fixed — same commit (`6b7d781`) |
| RT-002 | high | Ph.D. residency, and with it candidacy's “apply now”, counted a semester that had not begun | fixed — `0dda842` (Q26 on its default answers (a)(a)(a)) |
| RT-044 | high | A school whose name merely contains “Notre Dame” was taken for the University: §5.2 transfer lost | fixed — `5341cf2` (the “NaN0000-level” sentence is RT-047's) |
| RT-045 | high | A pre-entry Notre Dame course in non-degree status counted in full as MSCSE coursework and moved the §5.2 window | fixed — `899a7da` |
| RT-046 | high | The “transfer recorded” tick covered every same-term sibling with no number or a shared topics number | fixed — `5e21244` |
| RT-130 | high | Typing the probation-letter deadline stored a date nobody typed, and threw | fixed — `9b7dc95` |
| RT-131 | high | Typing a milestone date by keyboard saved a date nobody typed, and threw | fixed — same commit |
| RT-133 | medium | A rebuild while a box held typed text threw; a transcript read then called a good PDF unreadable | fixed — same commit (both parts: the re-entry guard, and the imports' catch) |
| RT-136 | medium | After typing in a box, Tab dropped focus to the top of the page and the next click was swallowed | fixed — same commit |
| RT-156 | high | An edit was saved before it was drawn, and a rebuild error was uncaught: blank page, then only a delete-all button | fixed — same commit (items 1–3; item 4 by `root.replaceChildren()`; item 5, a second fallback button, not taken; item 6 is RT-159 and RT-026) |
| RT-157 | high | The Print file showed the GPA (“Cumulative GPA of 3.0 or better: 3.70.”) under a footer saying it was left out | fixed — `a71ed9f` (its neighbour RT-162 is still to do) |
| RT-158 | high | A tab left open wrote its older copy over the whole stored record at its next change, and no tab said so | fixed — `c901f67` (the stop-and-reload form the review prefers; also closes the open-simulating-tab case of RT-212) |
| RT-253 | high | A short readmission 5+ years after a dated OCE made the OCE read “0 of 24” credits at the exam | fixed — `251ede3` |
| RT-034 | high | M.S. residency reads Met on a semester that has not begun | waiting — Q1 |
| RT-200 | low | The embedded footer's course-rules link loaded the app's own page in the frame | skipped — already fixed by `fd5fd82` (2026-12-09) |
| RT-310 | high | A previous university's course printed above 15 credits is imported, then zeroed at the next load | waiting — Q2 |

**Area file 01 — Ph.D. rules**

| RT | severity | what | status |
|---|---|---|---|
| RT-004 | medium | The 8- and 5-year limits (a term's first day) were inclusive: a simulated Fall 2029 read “due this semester” | fixed — `ce20e25` |
| RT-005 | medium | Under a dated admission, an OCE waiting for the DGS (coursework short at the exam) showed on no card | waiting — the fix moves one pinned row the finding does not describe: phd-finished-past-the-limit-one-blank · Admitted to doctoral candidacy, Met → Cannot evaluate (with `category_courses_required` missing, the dated OCE cannot be judged, so neither can the admission card that now waits with it — required by the missing-number invariant). The DGS sees the row first (rule of 2026-12-10). The work is parked in the session's stash. |
| RT-006 | medium | Seminar ids matched as raw strings: “CSE63801” or “;” in phd_seminar_courses made passed seminars Overdue | fixed — `a7dad2c` |
| RT-007 | medium | A passed research seminar whose credit waits for the DGS or the Graduate School read “done” and the row Met | fixed — `51b8f2d` (W-CL753, W-CL754) |
| RT-009 | medium | An Overdue research component was only “still open” on the qualifier card and in Next steps while §4.4 was open | fixed — `1b1eb16` (Q27 default (a); W-CL755) |
| RT-010 | medium | A research fail dated after the 18 months turned a late pass into Met and hid that the 18 months were missed | fixed — `a078737` (W-CL756, W-CL757) |
| RT-011 | medium | A research fail with the committee’s six months over and no pass read “Conditionally met”; the qualifier too | fixed — same commit (W-CL758) |
| RT-012 | medium | A course taken twice, once counted toward the bachelor’s, fills two specialization groups: Met on two courses | **waiting for the DGS** (Q25: the review holds its fix for the answer) |
| RT-059 | medium | Credit rows read “Conditionally met” while in-progress courses were still needed; one more pass undid it | fixed — `b3a137e` (pinned: phd-readmitted-exams-before-gap and -ruled-to-stand · phd.credits.nd → In progress, both named by the finding) |
| RT-254 | medium | Time away after the eighth semester read as “included” in the candidacy deadline and asked for an exception | fixed — `e3bd8cf` (the 2026-10-06 note, W-CL176–W-CL179, now appears in fewer cases) |
| RT-255 | medium | A probation date kept a finished record’s time-limit card from reading Met; past the limit it read Overdue | fixed — `183f7a8` |
| RT-256 | medium | Before the §4.4 deadline, a core area or specialization whose course ends after it read plain In progress | fixed — `3889054` (W-CL759–W-CL762; the status before the deadline is left for the DGS) |
| RT-257 | medium | A listed earlier Notre Dame course with a blank core_area read “Pending review”; the review request never asked | fixed — `4a43a6b` |
| RT-014 | medium | A medical-leave semester before the entry term, or given for two leaves, was dropped from the candidacy deadline without a word | fixed — `054d72d` (W-CL763, W-CL764) |
| RT-015 | low | A defense or submission dated after the eight-year limit lost the “check both dates” order note | fixed — `38d743b` (no new wording: W-CL202/W-CL203 shown in one more case) |
| RT-031 | low | A defense and submission dated before the admission to candidacy read Met with no date-order check | waiting — Q11 |
| RT-016 | low | An Overdue seminar card whose open seminar is in progress read “…first year of the program; .” | fixed — `0dbae83` (W-CL765; the in-progress clause the review offers as a proposal is not added) |
| RT-017 | low | A GPA typed with four decimals just under 3.0 printed as “Cumulative GPA 3.00 is below the 3.0 minimum” | fixed — `b31fc7a` (no new wording: the figure is cut at the third decimal) |
| RT-018 | low | Next steps showed the seminar already done (“CSE 63801: done (Fall 2025).”) and never named the open one | fixed — `397d28b` (W-CL766) |
| RT-021 | low | After a research fail the chip said “due by Spring 2027” / “ran out at Fall 2026” while the note said “mid-” | fixed — `3d30dc4` (W-CL767, W-CL768) |
| RT-022 | low | A group pick set aside: the card said “the page set it for you” and labelled its own choice “your assignment” | fixed — `c781574` (W-CL769, W-CL770) |
| RT-023 | low | The OS title keyword matched inside words: “Cooperating …” made Operating Systems “Conditionally met” | fixed — `e90dd18` |
| RT-025 | low | A non-medical approved leave broke the residency run without a word in the row; a medical leave was explained | fixed — `2a9a07f` (W-CL771; also the residency notes’ “four” for RT-141) |
| RT-026 | low | The “no registration” question named semesters not yet begun when a course was planned two semesters ahead | fixed — `434d14f` (a unit test; no requirement row reads the list, so no scenario) |
| RT-027 | low | The Ph.D. bridge-course note said the countable course “needs the DGS’s approval first”; the sheet pre-approves it | fixed — `acfb3ab` (W-CL772) |
| RT-069 | low | A prior ND course the Met specialization card counts read “pending approval” / “May count toward” on its line | fixed — `e03b90a` |
| RT-070 | low | “May count toward” omitted a seminar in progress and an in-progress course the specialization card counts on | fixed — same commit |
| RT-141 | low | A changed Parameters number reached the card titles but not the notes, warnings and Your standing’s sentences that repeat it | fixed — `c7e98dd` (W-CL773, W-CL774; the residency notes’ “four” came with RT-025; the glossary is RT-142) |
| RT-152 | low | A flexible course’s group pick was not checked against its listed groups: an unlisted pick counted for §4.4.2 | fixed — `853d311` (the form’s picker too; no new wording) |
| RT-172 | low | Three “Relevant Policies” quotes printed straight ' and " where the handbook has ’ and “B” | fixed — `7344a79` (W-CL775) |
| RT-258 | low | After a 5+ year readmission the seminar card named the held year-one passes and ignored those after the return | fixed — `a70d12e` (no new wording) |
| RT-259 | low | A credit sum just under the minimum printed rounded up to it: “In progress — 24 of 24 credits complete” | fixed — `47281c9` (no new wording: the figure is cut, “23.99 of 24”) |
| RT-260 | low | The seminar card called a lapsed Incomplete “not yet” and advised retaking it while the DGS confirms it | fixed — `8d84efc` (W-CL776, W-CL777) |

## Area file 02 — MSCSE rules

| RT | Severity | Finding | Status |
|---|---|---|---|
| RT-033 | medium | The MSCSE candidacy-application step counted credits registered for later semesters, yet said “this semester’s” | fixed — `cc8005a` (no new wording) |
| RT-035 | medium | An undecided M.S. route with both route signals skipped the final-thesis submission once a defense was dated, and read 9/9 | fixed — `a6ee677` (W-CL778) |
| RT-037 | low | The M.S. thesis dates were never checked against each other: a submission before or without the defense read Met | fixed — `3f1496a` (W-CL779, W-CL780) |
| RT-038 | low | The review request named an absent “my advisor — not tenured or tenure-track” when only a co-advisor was entered | fixed — `05b4ab5` (no new wording) |
| RT-043 | low | A co-advisor answered not tenured or tenure-track beside an advisor answered Yes draws nothing: §2.3’s written request and DGS approval unsaid | **waiting for the DGS** (Q13) |
| RT-041 | low | Credit and allowance rows waiting on an approval printed a sentence in lower case (“meeting this depends …”, “needs approval: …”, “approved by the DGS, as you ticked: …”) | fixed — `27370ab` (W-CL781) |
| RT-262 | low | A withdrawn or failed CSE 68901, or another university’s, pre-filled the MSCSE route as “M.S. thesis” | fixed — `25f56c1` (no new wording) |
| RT-263 | low | The 4+1 notes said shared credits go “40000-level first, best grade first” when 60000-level ones are picked by date | fixed — `836c6b4` (W-CL782, W-CL783). Seen while checking it, not a finding of the review: a 40000-level pick waiting for approval can be discarded by §3.2’s six-credit cap while a counted one is left unshared — taken up with area file 03 |

## Area file 03 — course allocation and transfer

| RT | Severity | Finding | Status |
|---|---|---|---|
| RT-044, RT-045, RT-046 | high | (logged above, with the high findings) | fixed |
| RT-047 | medium | An unlisted non-CSE Notre Dame course with no five-digit number was refused as “below the 60000 level”, not sent to review | fixed — `3b7e74f` (W-CL784, W-CL785). Left as the review found it (its own out-of-scope note): the add-a-course hint says an unlisted course “goes to the DGS in the review request” also for a non-CSE number read below 60000, which is refused |
| RT-063 | low | “CSE-60111” was not read as CSE 60111: a listed CSE course was filed as an unlisted course from outside CSE | fixed — `97945be` (no wording) |
| RT-064 | low | The retake rule grouped attempts by the stored id: “cse60641” then “CSE 60641” counted one course twice, no warning | fixed — `e90034f` (the narrower fix: the grouping reads the canonical id; loading is unchanged) |
| RT-065 | low | A final grade dated after today warned “it is still counted, but check the term” beside an F, W or V that counts nothing | fixed — `6ea379e` (the warning names the counting only when the course counts; the question about the term stays) |
| RT-066 | low | With “The Graduate School approved my transfer credit” ticked, the §5.2 card still said “then tick …” for a transfer the tick does not cover | fixed — `bde4753` (the closing sentence names the courses the tick does not cover and says to untick the box and tick it again once they are recorded; the counting is unchanged) |
| RT-067 | low | The Ph.D. asked “Which degrees …?” of a W or F row from the undergraduate years, and a “both” answer on it spent the six shared credits | fixed — `af2fc6e` (no question on a withdrawn, audited or failed row; an answer kept on one is not read, so a corrected grade brings it back) |
| RT-068 | low | The CSE §5.1 Incomplete warning dropped an I whose course was retaken in a later term | fixed — `503c6d0` (an I superseded by an attempt in another term counts; a same-term duplicate does not, and one course counts once a term) |
| RT-071 | low | An earlier-ND-program course with no transfer decision yet offered an approval tick that changed nothing | fixed — `b91355b` (no box until the course’s ExternalCourses row decides it; a box already ticked stays so it can be unticked) |
| RT-268 | low | A course taken elsewhere during an interruption of five years or more was said to be “taken before an interruption” | fixed — `16d9f0e` (still held; its line, the held-course list and the review request’s “Why” say “taken during an interruption”) |
| RT-269 | low | MSCSE tab: the below-40000 line for a Notre Dame bachelor’s course said listed CSE 50000-level courses can count | fixed — `6b2327f` (the MSCSE sentence names only 40000- and 60000-level courses and cites §3.6.1; the Ph.D. sentence is unchanged; the stale mscse.ts comment corrected) |
| RT-270 | low | The §5.2 card listed an earlier Notre Dame course still waiting for its Courses-tab approval as “Approved by the DGS”, with a processing-request instruction, and read “In progress” | fixed — `1f31c80` (listed as waiting on the course itself, no processing note, the card waits for the DGS; pinned row moved: phd-earlier-nd-program-case-by-case-on-top · phd.transfer in_progress → needs_dgs_review) |
| RT-032 | low | A medical leave moves the eight-year limit and eighth semester, not §4.4’s four semesters or the 18 months | waiting — Q12 |
| RT-261 | low | MSCSE-to-Ph.D. transfer gets the “earlier requirements, third year or later” tick in Ph.D. semester one | waiting — Q22 |
| RT-072 | low | A CSE 50502 retake under the Spring 2027 row that refuses it supersedes the Fall 2026 attempt that counted | waiting — Q14 |
| RT-272 | low | Ph.D. dual degree: a transfer makes the two allocator passes give the 9 shared credits to different courses | waiting — Q23 |
| RT-143 | low | The MSCSE leave hint read “the five-year limit move only for medical leave …” | fixed — `16a9e67` (the verb sits in each branch: “… move” for the Ph.D.’s two clocks, “the five-year limit moves” for the MSCSE) |
| RT-145 | low | Year boxes kept 2025.5, 20255, 10000 or 1e21; the report then printed “Fall NaN”, “Spring 20256”, “Fall 1007” | partly fixed — `2dfd3b0` (step 1: a year is a whole number — every year box refuses 2025.5 in place with its own sentence, credits stay fractional; a year already in the record or a saved file goes with the loader’s fix, RT-179; five-digit years wait for a DGS question: a technical ceiling of 9999, or every date comparison rewritten) |
| RT-024 | low | Once the self-check rendered, nothing said today’s date came from the device clock (the course-rules page keeps a banner) | fixed — `5f55833` (the course page’s banner is shared — `clockNotice` in `src/ui/clock-notice.ts`, `clockBanner` in `page-frame.ts` — and the self-check page shows it beside the snapshot banner while the date is the device’s or the zone unknown, naming the real date in simulation mode too; W-CL819. The print header and the emails’ “Checked with” line are unchanged, as the finding advises) |
| RT-146 | low | A semester picked before its year snapped back on the next re-render; the year was then saved with the default semester | fixed — `2eaf97c` (a UI-only map in `app.ts`, `pendingSeasons`, keeps the pick by `data-key` until the year arrives, the year box is emptied or the record is replaced — every term picker, the bachelor’s award and the readmission; a count box that removes slots drops their picks; the record still stores no semester without a year) |
| RT-147 | low | The leave and accommodation count boxes silently erased the count (and its semesters) on 1.5 or -2 and stored 99 as 20 | fixed — `260c237` (a `SEMESTER_COUNT_RANGE` in `ranges.ts`, whole numbers 0–20, read by the three boxes — now `rangedNumber` boxes — and by a saved file; a refused count keeps the stored count and its semesters; an accepted smaller count cuts the slots, an emptied box clears them; W-CL821) |
| RT-148 | low | Unparseable text (“2022-”, “3.5-”) in an optional number box erased the stored value with no message | fixed — `260c237` (`rangedNumber` reads `validity.badInput` first: the text is refused with its own sentence, W-CL820, and the record keeps its value; the next render shows the value on file; the required entry-year box takes the same branch) |
| RT-155 | low | The qualifier-extension box silently erased the stored extension on 1.5 or -1 and turned 25 into 20 | fixed — `7cb124d` (a `rangedNumber` box on RT-147’s `SEMESTER_COUNT_RANGE`, its error line in the fold: 1.5, -1 and 25 are refused with W-CL821 and the extension kept; empty or 0 is still no extension; a saved file is read with the same range; the legacy tick still reads as 1) |
| RT-149 | low | “Set the exact semester” removed itself and dropped keyboard focus to the page body | fixed — `ab038d0` (its click sets the focus target to the semester select it reveals, as the card’s “Looks right” already did) |
| RT-151 | low | An advisor name of only spaces counted as an advisor: the advisor row read Met with “Advisor:.” | fixed — `07765a5` (both name boxes store the name trimmed, and nothing when it is only spaces; a saved file’s names are trimmed the same way on load, so every check downstream sees no name) |
| RT-153 | low | Any change elsewhere on the page silently emptied a half-filled Add-a-course form | fixed — `d523ace` (a session-only draft beside `lastEntry`, `courseDraft`, written on every input and change in the form and seeded into the rebuilt form with what it shows — the University and Taken as boxes, the number’s note and group picker — without the group toast or a refilled title; cleared on Add, wherever `lastEntry` is, on a program change, and put back with the record when a change cannot be drawn) |
| RT-154 | low | A double Add showed a false “Enter a course number” error; a double copy click stacked two dialogs | fixed — `f5fbfaa` (an empty Add within 600 ms of a course added does nothing — the time is kept outside the form, and Add stays the form’s one submit path; `copyDialog` refuses a second call while one is on its way or open, cleared when it closes or could not be shown) |
| RT-176 | low | The next-step ring for the advisor tenure question circled the answer “Yes” alone, its outline over the question | fixed — `49bd8eb` (`boxOf` in `next-step.ts` takes a radio’s fieldset first, so the ring and its tag round the legend and all three answers; focus stays on the first answer) |
| RT-297 | low | The Ph.D. entry note of a student who finished the Notre Dame MSCSE said the transcript “does not show” the Ph.D.’s start, then quoted that start in a Note; the next step left it out | fixed — `05bcd10` (when the reading carries a degree awarded mid-record, the note says “your transcript suggests Fall 2024, the first graduate semester after a degree it shows awarded” — hedged, since the latest such degree need not be the MSCSE — and the Note is not repeated; the step adds “; your transcript suggests Fall 2024”. Which term the import sets is unchanged, and so is the W-CL347 sentence for a reading with no such degree. W-CL822, W-CL823) |
| RT-298 | low | An impossible date (06/31, 02/29/2029) in a milestone or probation date box silently deleted the stored date | fixed — `327c9a1` (`dateBox` refuses a box the browser reports as `badInput` — on change, on Enter and when the box is left — with an error line under it and the date on file kept; a box emptied completely still removes the date, on leaving it; the next rebuild shows the date on file, as for RT-148, since a browser cannot be given an impossible date back. W-CL824) |
| RT-299 | low | “Not answered” on a kept non-degree answer took the question away and dropped focus to the page | fixed — `93d30bb` (focus goes to “Special situations?”, the control before the question in the same card — the finding’s second target; every `rareFold` summary now carries a key of its own, `rare.<key>.summary`, so focus can be sent to it or kept on it across a rebuild. The question still goes, as 2026-10-03 asks) |
| RT-300 | low | Undoing two course removals oldest-first put a row back one place off; the table’s terms went out of order | fixed — `b662b9b` (the page keeps the record’s order with each removed row still in place while its Undo can be pressed — `src/ui/undo-order.ts`; an Undo puts the row back among the rows still on the record in that order, and focus on its own Remove button wherever it lands. Unit tests cover every order of three removals and three Undos) |
| RT-301 | low | Simulation mode: a milestone date box stored a five- or six-digit year — “Due by mid-Fall NaN”, and the saved plan was refused on load | fixed — `c38a6a2` (`dateBox` refuses a value `isIsoDate` rejects — the loader’s own test, now exported — with a line under the box; the text is kept in its box across a rebuild in `refusedValues`, as a refused number’s is; the probation box, which never had a latest date, is covered too and no longer deletes its date on such a year. W-CL825) |
| RT-302 | low | The add-a-course note promised the DGS’s review for an unlisted non-CSE Notre Dame number below 60000, which the engine refuses | fixed — `0f7e5c5` (the classifier and the note read one floor, `unlistedNonCseFloor` in `allocate.ts`; for such a number the note says it counts nothing — on the Ph.D., that the DGS is asked only if its title names a core area, RT-267’s rule — and the Title box asks for no title; an unreadable number keeps the review sentence, as RT-047 decided. `src/ui/unlisted-note.ts`. W-CL826, W-CL827) |
| RT-036 | medium | In the first semester, Next steps said to send the transfer processing request now while the §5.2 row said to wait | fixed — `1fe1f9c` (`nextSteps` gets `firstSemesterDone`, read as the row and the advisor summary read it; before then the processing step says “once your first semester is complete” and waits when the request holds only transfers — other items can go now, and the step says when the transfers are considered — and the step after the DGS’s answer gives the same timing. The closing side of §5.2’s window still comes first; the Grad Admin card is unchanged, 2026-10-06. W-CL828–W-CL830) |
| RT-159 | medium | A Notre Dame course graded I in a term year of five digits made the whole audit throw “Invalid time value” | fixed — commit “Red-team RT-159” (`addDaysIso` counts on numbers for a year of any length and has no date only when none can be formed; whether the Incomplete has lapsed is decided by `compareIso`, as numbers — text order put Fall 9999’s deadline, “10000-02-13”, in the past. Scenario `phd-incomplete-in-a-five-digit-year`: new pinned rows only) |
| RT-125 | low | A Notre Dame bachelor’s plus a degree “at another university” still got “Was it at the same university as your bachelor’s?”, and a Yes hid “master’s or Ph.D.?” | fixed — `2dba412` (the question is not asked beside a Notre Dame bachelor’s and its answer reads No — `samePlaceOf` in `background.ts`, used by every reader of it; a saved file’s Yes there loads as No and the notice asks the degree’s kind; a transcript reading fills no “same university” there. The finding’s step 3 — reset an automatic No when the bachelor’s answer goes back to another university — is not needed: nothing is stored for the hidden question, so the student’s own answer, or none, shows again) |
| RT-062 | low | A six-digit Notre Dame course number was read at its second digit’s level | fixed — `3b7e74f` (with RT-047) |
| RT-048 | medium | Unlisted Notre Dame courses below the level floors, taken before admission, waited for the DGS as possible credit | fixed — `bbb36fb` (no new wording; an unlisted CSE 40000-level one now also draws the six credits below 60000) |
| RT-049 | medium | Other universities’ numbers with an X beside a digit (“DA 231X”, “COMPSCI X479.2”) were refused as unfinished | fixed — `af45a5b` (no new wording) |
| RT-050 | medium | The nine spent before an over-maximum semester’s tier: the two passes refused different courses of the semester | fixed — `eada983` (no new wording) |
| RT-051 | medium | A sixth passed course in an over-maximum semester turned a Met seminar or MSCSE project row unmet | fixed — `eada983` (no new wording; a property test over generated records) |
| RT-053 | medium | Dual-degree MSCSE: ticked regular courses took the shared nine and a ticked CSE 68901 read 0 of 6 | fixed — `259d722` (W-CL786; the default reading — question 12’s rule applied to the nine — is in DECISIONS for the DGS to confirm) |
| RT-054 | medium | An earlier-Notre-Dame 40000-level candidate refused by the full six below 60000 was blamed on the 24-credit transfer cap | fixed — `ea76457` (W-CL787, W-CL788; “would add no credit” rather than the review’s “would count nothing”, since posted credit takes its caps first) |
| RT-055 | medium | A `yes` transfer row held by a record-level §5.2 hold (S grade, no earlier program, after admission) had no box to record the DGS’s ruling | fixed — `afe2b44` (W-CL789) |
| RT-056 | medium | A stored or hand-typed record paired a Notre Dame posting with the later of two topics under one number, not the row with its title | fixed — `6fe6504` (the engine now pairs through the imports’ pairBlockRows; no wording) |
| RT-264 | medium | A transfer course refused below B never said the DGS’s table reads its mark as B or better; waiting lines left out “your own reading” | fixed — `1affb97` (W-CL790) |
| RT-265 | medium | The later of two readmissions hid an earlier six-year interruption, and any readmission term answered every run of empty semesters | fixed — `c9f01e5` (W-CL791–W-CL796; readmissions as a list not done) |
| RT-266 | medium | With no Notre Dame course before the readmission the time away was assumed short, and earlier examinations read Met | fixed — `08fe994` (W-CL797–W-CL801) |
| RT-267 | medium | Ph.D.: an unlisted non-CSE Notre Dame course below 60000 with a core-area title was never offered for §4.4.1 review | fixed — `099d2fc` (no wording) |
| RT-028 | medium | A medical leave in the semester an accommodation or Appendix A.4 adds to the eighth semester does not move it | waiting — Q3 |
| RT-029 | medium | A live retake of a specialization course passed below B counts for neither §4.4.2 nor the OCE gate | waiting — Q4 |
| RT-030 | medium | The qualifier card reads “Conditionally met” at “0 of 3 parts done” once one part waits for the DGS | waiting — Q5 |
| RT-060 | medium | Answer “a Ph.D., not finished” is ignored: with no Ph.D.-level transfer row it reads as an unfinished master’s | waiting — Q6 |
| RT-061 | medium | A master’s and a Ph.D. at one university, one unfinished: one “finished?” answer sets one §5.2 cap | waiting — Q7 |
| RT-271 | medium | A 5+ year hole inside a conferred Notre Dame MSCSE goes unseen; whether §5.5 reaches it is a DGS call | waiting — Q10 |
| RT-013 | medium | Today’s date was read once per page load: a tab left open kept yesterday’s date, semester and deadlines | fixed — `cd0d33a` (a banner with “Reload this page” once Notre Dame’s calendar moves on, checked on focus, on return to the tab and each minute; Save to a file, Print and the three emails refuse until then) |
| RT-134 | medium | A blank MSCSE-to-Ph.D. transfer semester: the page said the §4.4 clocks count from the transfer while the rows dated them from the MSCSE start | fixed — `6fba632` (the earlier-degrees line, the prior-study sentence and the entry term’s sentence say the semester is not entered and what the clocks count from until it is; a Next steps item asks for it; the qualifier, seminar and research rows say the same beside their dates; no status or date moves) |
| RT-135 | medium | A transfer or 4+1 admission year outside 2000–2100 was dropped in silence, and a saved term erased | fixed — `e49da25` (refused in its box like every other year box — the typed text stays, marked invalid, the sentence beside it as its own alert inside the dialog — and never put on the answer, so a saved term is kept; Continue and Save wait and say which box; Enter in the box does nothing; an emptied box still clears the term; the 2100 ceiling is gone) |
| RT-137 | medium | The course table showed another course’s “Counts toward” line on no-number (N/A) rows of one semester | fixed — `f99e1a0` (each row takes the line the engine numbered for it, `entryIndex`; the course id + term match is only the fallback for a line without one; e2e: five no-number courses of one semester with two hidden, and three split over two tables) |
| RT-138 | medium | A first typed course, an untick or an emptied advisor name counted as a finished step and pulled focus away | fixed — `f170cfa` (the three changes are quiet: adding a course, the “Also counts toward my other degree” tick and an emptied advisor name finish no step, so focus stays where the student is working; a name entered still finishes the advisor-name step; `finishedIn`’s default is unchanged) |
| RT-227 | medium | The opening notice focused the unchosen Ph.D. radio for a returning MSCSE student: Space switched the degree | fixed — `5d8ce61` (the notice opens on the first thing still to answer — the acknowledgement, unticked on every visit; then a shown question with nothing chosen; then the choice made; then Continue — and the Change dialog on the answer already chosen) |
| RT-296 | medium | A readmission term before entry was accepted silently; the warning misread it and §5.5 could hold bachelor’s courses | fixed — `e7ca3ad` (the readmission box refuses a semester before the entry term in place — unless the Notre Dame MSCSE, finished or through the 4+1, is on the record: a readmission into it before the Ph.D.; not for a transfer from the unfinished MSCSE, whose entry term is the MSCSE’s own start — and questions the entry semester itself; the warning for such a term says no time away falls inside the clocks; the §5.5 measure already leaves out terms before entry since RT-266, so the bachelor’s-era courses are not held) |
| RT-160 | medium | Several over-maximum semesters of mixed-credit non-CSE courses made every audit take seconds to minutes | fixed — `d9a2025` (the joint bound over the semesters; the shared work budget it also proposed was left out: it would move results where the limit is reached, and no shape needs it — 400 random records peaked at 27 ms) |
| RT-052 | medium | Research added to a 16-credit semester took the seminar’s room | fixed — `eada983` (no new wording) |
