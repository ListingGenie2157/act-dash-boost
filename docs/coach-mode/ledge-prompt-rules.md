# Coach Mode: Ledge prompt rules

Status: draft for founder review (2026-11-28). Nothing here is built yet.

## Purpose

During a Coach Mode practice test, Ledge shows one short line at the moments a good tutor would speak up. The student should read it and hear it as their own voice. Every line is either a real ACT strategy that helps find the answer or a pacing move. Encouragement-only lines and app-navigation tips are out.

## How Ledge appears

- A small, still goat icon docked next to the section timer. It never moves, bounces or makes sound.
- A tip is one line of text beside the icon. It shows for about 5 seconds (6 for longer lines) and then fades. There's nothing to close.
- In Timed mode Ledge is hidden and silent.
- His jokes and personality never appear during a test.

## Voice

- Short self-talk the student could say in their head: "Too long. Flag it."
- No "you", no exclamation points, no emoji.
- Plain words, at most about 10 words.
- Never names, hints at or rules out an answer choice for the current question.
- Each rule has 2 or 3 versions, picked at random, so the line doesn't feel canned.

## Global limits

| Rule | Value |
|---|---|
| Lines on screen at once | 1 |
| Minimum gap between lines | 30 s (urgent pacing lines skip the gap) |
| Quiet time at the start of each question | 5 s |
| Most lines per section | English and Math 10, Reading and Science 8 |
| If two rules fire together | urgent pacing > stuck > pass two > strategy > checkpoint |
| Extended time | every time threshold is multiplied by the student's time multiplier (1.5 or 2) |
| Logging | every line shown is saved (rule, question, time) for the results page and for fading later |

## Section pace (Enhanced ACT)

| Section | Questions / minutes | Pace per question | "Too long" (1st nudge) | "Way too long" (2nd nudge) |
|---|---|---|---|---|
| English | 50 / 35 | 42 s | 60 s | 90 s |
| Math | 45 / 50 | 67 s | 90 s | 150 s |
| Reading | 36 / 40 | 67 s | 90 s | 150 s |
| Science | 40 / 40 | 60 s | 75 s | 120 s |

On Reading, the first question of each passage gets an extra 3 minutes before the clock for "too long" starts, because that time is spent reading the passage.

## Pacing rules (all sections)

| ID | When it fires | Limit | Lines |
|---|---|---|---|
| STUCK_1 | No answer yet and past the "too long" time for this section, on pass one | Once per question | "Too long on this one. Flag it." · "Stuck. Flag it, keep moving." · "Not this one yet. Flag it." |
| STUCK_2 (urgent) | Still no answer past the "way too long" time | Once per question | "Best guess, flag it, move on." · "Guess now, come back on pass two." |
| BEHIND_PACE | After the first 20% of the time, at least 3 questions behind where the clock says they should be (4 on English). Checked every 2 minutes | 2 per section, at least 4 min apart | "Three behind. Quicker flags." · "Behind pace. Easy ones first." |
| HALFWAY | Half the section time has passed | Once | Behind: "Halfway on the clock. Aim for question {n}." · On pace: "Halfway. On pace." |
| RUSHING | The last 3 answers each took under a third of the pace time (not in the last 5 minutes) | 2 per section | "Fast run. Reread what it asks." · "Slow down. What is it really asking?" |
| PASS_TWO_START | Pass two begins | Once | "Pass two. Easiest flagged one first." · "Pass two. Shortest flagged one first." |
| PASS_TWO_SINK | On pass two, time on this question is more than the time left divided by the flagged questions left (and over 60 s) | Once per question | "This one's eating the clock. Guess and go." |
| FIVE_MIN (urgent) | 5:00 left and any question has no answer | Once | "Five minutes. Fill every blank. No penalty for guessing." |
| ONE_MIN (urgent) | 1:00 left and any question has no answer | Once | "One minute. A letter in every blank." |

## Strategy rules by section

The app can see each question's text, answer choices, figures and difficulty, so each rule only fires on questions where it applies.

### English

| ID | When it fires | Limit | Lines |
|---|---|---|---|
| EN_OPEN | First question, after 5 s | Once | "Read the whole sentence, not just the underlined part." |
| EN_NO_CHANGE | A choice is NO CHANGE and no answer after 25 s | 2 per section | "NO CHANGE is a real answer. Test it too." · "Could it already be right? Check NO CHANGE." |
| EN_DELETE | A choice says DELETE or OMIT, after 10 s | 2 per section | "If the sentence works without it, cut it." · "Does this part add anything? If not, delete." |
| EN_SHORTER | No answer after 40 s | 2 per section | "Two look right? The shorter one usually wins." · "Same meaning, fewer words. Pick that one." |

### Math

| ID | When it fires | Limit | Lines |
|---|---|---|---|
| MA_OPEN | First question, after 5 s | Once | "Check what it asks for before solving." |
| MA_BACKSOLVE | All choices are numbers and no answer after 45 s | 2 per section | "Try the answer choices. Start with the middle one." · "Work backward. Plug in a choice." |
| MA_PICK_NUMBERS | Choices contain variables and no answer after 45 s | 2 per section | "Variables in the choices? Plug in a simple number." · "Pick x = 2. Test each choice." |
| MA_ASKS_FOR | An answer is picked in under 20% of pace time | 1 per section | "Solved for x. Did it ask for x?" |

### Reading

| ID | When it fires | Limit | Lines |
|---|---|---|---|
| RD_OPEN | First question, after 5 s | Once | "Read for the main idea. Details can wait." |
| RD_LINES | The question cites lines or a paragraph, after 10 s | 2 per section | "Go back to those lines. Read a bit before and after." |
| RD_EVIDENCE | No answer after 45 s (not the first question of a passage) | 2 per section | "Which line proves it? No proof, not the answer." · "Find it in the passage before picking." |
| RD_BIG_PICTURE | A main idea, purpose or "primarily" question among the first 3 of a passage | 1 per section | "Big-picture question. Save it for last on this passage." |

### Science

| ID | When it fires | Limit | Lines |
|---|---|---|---|
| SC_OPEN | First question, after 5 s | Once | "Skip the reading. Question first, then the figure." |
| SC_FIGURE | The question has a figure or names a Figure or Table, and no answer after 20 s | 2 per section | "Check the axis labels and units first." · "Which figure? Find the right one before reading values." |
| SC_TREND | The question asks how something increases or decreases | 1 per section | "Follow the trend. Up, down or flat?" |

## Removed from the current tip list

| Current tip | Why it's removed |
|---|---|
| Halfway encouragement ("Keep up the great work") | Encouragement only. Replaced by the HALFWAY pace checkpoint |
| Question navigator and highlight tips | App mechanics, not test strategy |
| "Trust your ear" | Not reliable on the ACT, where many wrong choices sound fine |
| "OMIT wins a lot" | Overstated. Replaced by EN_DELETE, which tests whether the part is needed |
| "Calculator is a tool, not a crutch" and the Desmos tips | Not tied to a moment in the question. Calculator skills are taught in the calculator lessons |
| "4 choices per question" | A fact, not a strategy |

## After the test: "Where your points are hidden"

A results-page panel after every Coach Mode test, and after Timed tests too, because that's where a student proves the habit holds. It uses data the app already saves: time per question, right or wrong, difficulty, blanks. It also needs a small addition: saving which questions were flagged and which answers came on pass two.

| Card | What it shows | Example |
|---|---|---|
| Time sinks | The 3 questions that took the longest past 2× pace, with time and result | "Question 38 (hard): 3:10, missed." |
| What that time could buy | Total time in sinks ÷ the student's own median time on easy and medium questions they got right | "That 5:40 is about 6 easy questions at your pace." |
| Blanks and unreached | Questions left blank or never reached. With 4 choices, each guess is worth a 1-in-4 chance | "4 blank. Guessing is worth about 1 point." |
| Quick misses | Easy or medium questions missed in under half the pace time | "3 easy misses in under 20 s each. Reread what it asks." |
| Pass two payoff | Flagged questions answered right on pass two | "Pass two earned 3 points." |
| Bottom line | Estimated extra correct answers from the sink time spent at the student's own easy and medium accuracy, plus blanks × ¼, rounded down and labeled "about" | "About 5 more correct answers were in reach." |

All estimates use the student's own accuracy and speed from this test, never a general average, and are always labeled as estimates.

## Open questions for the founder

1. Should the "too long" times above stay as they are, or be stricter?
2. Should a student be able to turn strategy lines off and keep only pacing lines?
3. Should "Where your points are hidden" also appear after a Timed test? (Recommended: yes.)
