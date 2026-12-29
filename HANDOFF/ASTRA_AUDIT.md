# Astra · a night before the exam

Baseline d1b3997. [All 124 captures](astra/before/) · [walk log](astra/before.log) · [first frame and orbit](astra/baseline-perf.log). The log records width, screen, current panel title, horizontal overflow, vertical overflow and count of buttons shorter than 40 CSS pixels. Some are behind the opening overlay. These are Chromium viewports with touch enabled, not hardware tests. The walkthrough follows all five places, the tour, subviews, settings, search, import and review. It captures entry states including loading screens. Separate functional tests exercise deeper tasks such as scan files.

As a student I wanted to get one question right before bed, see the thing I missed and stop. As a clinician I tried to disprove the leading answer, check the side and see the evidence. These are the problems I would address first.

|Rank|What happened and why it matters|Evidence|
|---|---|---|
|1|Both arms turn red for the opening cut. The next screen treats just one side as injured. A learner can take away the wrong distribution.|[Cut](astra/before/1180-cut.jpg)|
|2|The first phone question asks about hands outside the frame. Screen left and patient right also compete.|[Phone](astra/before/390-wrist.jpg)|
|3|The practical pin failed its pick check in the baseline. A student could name what the pin actually points at and lose credit. Investigate the camera still turning when a station opens.|[Lab entry](astra/before/820-lab.jpg)|
|4|Ask gives two plausible levels but opens one as a completed cut. The competing prediction is easy to mistake for a diagnosis.|[Ask](astra/before/1440-ask.jpg)|
|5|A second answer pane sits on top of the arm on portrait tablet. Reading and examining compete for the same pixels.|[Tablet](astra/before/820-ask.jpg)|
|6|Practice starts with a backlog of 910 cards. It offers no achievable stopping point across modes.|[Practice](astra/before/390-practice.jpg)|
|7|Spotting, recall and case mistakes live in separate sessions. There is no single return path to yesterday’s misses.|[Progress](astra/before/1180-progress.jpg)|
|8|A wrong case offers a textual distinction. Seeing the actual injury discards the alternative I chose.|[Case](astra/before/390-case.jpg)|
|9|The first screen points out a yellow nerve amid full-strength red tissue. The paint functions change without uploading the new colors.|[First frame](astra/before/1180-welcome.jpg)|
|10|Explore scrolls another 4,344 pixels on a phone. Closely stacked names are hard to hit, especially with an Apple Pencil put away.|[Explore](astra/before/390-home.jpg)|
|11|Lab setup inherits the last random card’s close-up. It appears to give away the first target.|[Lab](astra/before/1440-lab.jpg)|
|12|The tablet renders the body at less than half screen height, leaving the hand hard to select.|[Portrait](astra/before/820-home.jpg)|
|13|Scan entry presents a blank viewport before file selection. It resembles a loading failure.|[Scan](astra/before/1180-scan.jpg)|
|14|Import can use a model served by Ollama but the picker accepts cloud tags and the card validator can silently change the cited line. Provenance needs to be exact.|[Import](astra/before/390-import.jpg)|
|15|The offline control promises access yet an update deletes the cache containing optional study material. Students discover the loss away from Wi-Fi.|[Settings](astra/before/390-settings.jpg)|

## Three directions

**Ward rounds.** Start each day with an unknown patient. Reveal the anatomy after choosing an exam. Strong for placement, too much terminology for a first visit.

**Dissection bench.** Make the whole window an atlas, with tools at the point of contact. Excellent for spotting. A tired student still has to design the session.

**Predict, then compare.** Keep one body in view. Make one prediction, see the change, then switch a single assumption and inspect the difference. Offer six decisions for the day and collect the misses for a second try. This is the choice. It uses the same gesture for a student asking why and a doctor looking for contrary evidence. It needs no extra place in the navigation and can use the existing models without introducing clinical claims.
