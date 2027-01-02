# Architecture Decision Records — GymGate

One file per decision that is hard to reverse or easy to forget. Agents write ADRs as `accepted` when a decision is made and present them in the PR/MR; the human objects in review.

- Filename: `NNN-kebab-title.md` (three digits, as the existing records). Never renumber; supersede instead (`status: superseded`).
- Capture a decision with the `capture-decision` skill. Start from `TEMPLATE.md`.
- Front matter: `paths` (globs the decision applies to), `owner`, `status`, `date`.

## Index

| NNN | title |
|-----|-------|
| 001 | [PostgreSQL as the Database](001-postgresql.md) |
| 002 | [JWT Bearer Instead of Session Cookies](002-jwt-bearer.md) |
| 003 | [Offline-first with IndexedDB](003-offline-indexeddb.md) |
| 004 | [Context API Instead of External State Manager](004-context-api-state.md) |
| 005 | [Full Stats Rebuild Instead of Incremental Updates](005-stats-rebuild.md) |
| 006 | [Two Production Clients on One Backend](006-two-clients-one-backend.md) |
| 007 | [Agent Layer Generated from a Blueprint (mc-groundkeeper)](007-agent-layer.md) (entity docs point superseded by 008) |
| 008 | [One Doc per Table, Checked Against the Schema](008-database-docs-per-table.md) |
| 009 | [Bilingual Docs: English First, Polish Below](009-bilingual-docs.md) |
| 010 | [Business Processes Are BPMN Plus a Postman Collection, Guarded by a Sync Test](010-business-processes-bpmn-and-postman.md) |
| 011 | [Progression Suggestions Use Double Progression with Device-Level Settings](011-progression-suggestions.md) (partly superseded by 020) |
| 012 | [Progression Suggestions Are Opt-In](012-progression-suggestions-opt-in.md) |
| 013 | [The Weekly Streak Counts Weeks That Reach a Goal Set on the Device](013-weekly-streak-goal.md) (partly superseded by 021, 022, 026) |
| 014 | [Swipe Right Deletes Sets and Exercises in a Workout, with Undo](014-swipe-delete-sets-and-exercises.md) (superseded by 015) |
| 015 | [A Swipe Reveals a Delete Button; a Tap or a Full Swipe Deletes](015-swipe-reveals-delete-button.md) (superseded by 016) |
| 016 | [Only a Collapsed Exercise Card Swipes; the Delete Button Is a Soft Tint](016-swipe-collapsed-cards-soft-button.md) |
| 017 | [Exercises Name Their Primary Muscle Groups Next to the Full List](017-primary-muscle-groups.md) |
| 018 | [Gyms Live in the Database, Come from OpenStreetMap and Keep `gymName` in Step](018-gyms-list-and-workout-link.md) |
| 019 | [The Gym Map Uses MapLibre with OpenFreeMap Tiles, and the Position Stays on the Device](019-gym-map-maplibre-openfreemap.md) |
| 020 | [The Progression Assistant Speaks Only When More Is Recommended](020-progression-assistant-only-when-more.md) (partly superseded by 027) |
| 021 | [Each Week Is Judged by the Goal It Had](021-weekly-goal-per-week.md) |
| 022 | [The Weekly Goal Lives on the Account](022-weekly-goal-on-account.md) (superseded by 025) |
| 023 | [Deleting Is Undone, Not Confirmed, Except for a Whole Workout](023-undo-instead-of-confirmation.md) |
| 024 | [A Plan Keeps Two Names: the Short One for Training, the Full One for Choosing](024-two-plan-names.md) (superseded by 178) |
| 025 | [The Weekly Goal Lives on the Account and the Server Merges It by Week](025-weekly-goal-merged-by-week.md) (superseded by 026) |
| 026 | [The Server Merges the Weekly Goal by Week and Keeps Later Weeks](026-weekly-goal-keeps-later-weeks.md) |
| 027 | [No Progression After 10 Days Without Training; the Extra Set Can Be Switched Off](027-progression-rest-days-and-extra-set-switch.md) |
| 028 | [Each Exercise Has Its Own Rep Range, by Default from Its Kind](028-rep-range-per-exercise.md) (partly superseded by 030) |
| 029 | [Exercises Carry Equipment, a Family and Detailed Muscles; the Body Part Is Derived](029-exercise-equipment-families-detailed-muscles.md) |
| 030 | [Default Rep Range by Equipment, Then by the Stored Kind; Alternatives Are Similar Exercises](030-rep-range-by-equipment-and-similar-exercises.md) |
| 031 | [Planned Sets: a User Default and an Own Count per Exercise, on the Device](031-planned-sets-per-user-and-exercise.md) |
| 032 | ["Crazy Themes": Themes That Also Set Font, Shape and Tiles, Each Dark and Light](032-crazy-themes-shape-tokens.md) |
| 033 | ["Własny" Theme: Colours Derived From a Chosen Accent](033-custom-theme-from-palette.md) |
| 034 | [Finer Arm and Calf Muscles; the Muscle Picker Opens One Body Part at a Time](034-finer-arm-and-calf-muscles.md) |
| 035 | [Gym Machines: the Ratio Between Machines Is Computed on the Device; Only the Machine Choice Is Stored](035-gym-machines-ratio-on-device.md) (partly superseded by 036, 037) |
| 036 | [Home Gym Counts Completed Workouts; Ratio Thresholds with Float Tolerance](036-home-gym-completed-workouts-ratio-float-tolerance.md) |
| 037 | [Trend Shows Workouts on a Setup with an Unknown Ratio, Unconverted and Marked](037-trend-shows-unknown-ratio-points-unconverted.md) |
| 038 | [Body Weight Log on the Account, Changed One Day at a Time](038-body-weight-log-on-account.md) |
| 039 | [Bodyweight Exercises Count the Logged Body Weight](039-bodyweight-exercises-use-body-weight.md) |
| 040 | [Results per Gym: a Gym Filter, Not Separate Chart Series](040-results-per-gym-filter.md) |
| 041 | [Exercise Card: a Ready Set Replaces the Chips and the Inline Machine Hint](041-ready-set-replaces-chips-and-hint.md) |
| 042 | [Retire Five Crazy Themes and Calm Three Others](042-retire-five-crazy-themes.md) |
| 043 | [Supersets Are a Mark on Two Exercises, Defined in the Plan](043-supersets-mark-only.md) |
| 044 | [Gym Filter on the Exercise Screen Is a Dropdown, Not Chips](044-gym-filter-dropdown.md) |
| 045 | [Body Weight Is a Tile of the Treningi Summary Card](045-weight-is-a-summary-tile.md) |
| 046 | [Plan Versions Are Started by Hand, Each With Its Own History](046-plan-versions-manual.md) |
| 047 | [Exercise Card: Three Equal Choices Before a Set, No Default](047-three-set-choices-no-default.md) |
| 051 | [Plan Superset Is Made From the Exercise's Menu and Moves as One Block](051-plan-superset-from-row-menu.md) |
| 052 | [Plan Versions and Change History Are Separate Views, Each Version Has a Detail](052-plan-versions-browser.md) (partly supersedes 046) |
| 053 | [Settings in Sections, Weight Tracking as One Opt-In Switch](053-settings-sections-and-weight-tracking.md) (partly supersedes 038, 045) |
| 054 | [Settings Grouped by What the User Is Doing](054-settings-grouping-by-task.md) (partly supersedes 053) |
| 055 | [No Community Plans: Clients Show Only Own and Built-in Plans](055-no-community-plans.md) |
| 056 | [A Start Tab Opens the App: Summary, Quick Start and Quiet Hints](056-start-tab-home-screen.md) |
| 057 | [Treningi Holds Historia and Statystyki Behind One Switch](057-trainings-holds-history-and-stats.md) |
| 058 | [Built-in Plans Are Templates With an Audience; Users Always Train Their Own Copy](058-built-in-plans-are-templates.md) (the one-tap start changed by 100) |
| 059 | [Start Quick Start Shows Favourite Plans Only](059-quick-start-favourites-only.md) (partly supersedes 056) |
| 060 | [Every Plan Has a "Dla kogo" Option in the Plan Form](060-plan-audience-in-form.md) (resolves OQ-5, partly supersedes 058) |
| 061 | [The "Waga" tile asks for today's weight; without tracking it is an optional pick](061-weight-tile-highlight-and-optional-pick.md) (partly supersedes 053 and 056) |
| 062 | ["Twoje osiągnięcia" on Start: achievement stats and a gentle note on a drop](062-start-achievements.md) |
| 063 | [The second tab is "Historia" with "Treningi | Statystyki", and the workout list has filters](063-historia-tab-and-filters.md) (partly supersedes 057) |
| 064 | ["Ostatnie sesje" of an exercise is a month timeline](064-exercise-session-timeline.md) |
| 065 | [Plans with days](065-plans-with-days.md) (the copy button of 058 reads "Dodaj do moich planów" since 113) |
| 066 | [The workout list has no visible "Historia" title](066-history-list-without-title.md) (partly supersedes 063) |
| 067 | [Active plan, recommended day and whole-plan favourites](067-active-plan.md) |
| 068 | [A plan with days is edited on its own screen](068-plan-edit-screen.md) (the card of 065/067 loses its day actions) |
| 069 | [A plan with days has one version; a day's history stays inside a version](069-plan-level-versions.md) (versions of 046/052 for plans with days) |
| 070 | [Days are created only inside a plan; extra days](070-days-only-inside-a-plan.md) (the form part of 065) |
| 071 | [Start hints follow the recommended plan](071-start-hints-follow-the-plan.md) (partly supersedes 056) |
| 072 | [One common rep range can replace the defaults by exercise](072-common-rep-range.md) (partly supersedes 028, 030) |
| 073 | [One clear way to start: the active plan first, one primary button](073-one-clear-start.md) |
| 074 | [A coach changes the trainee's own plans, with one notice per change](074-coach-and-trainees.md) |
| 075 | [Phone notifications about a coach's change are empty Web Push signals](075-coach-notifications-web-push.md) |
| 076 | [The plan leads into the workout, with fewer taps](076-plan-leads-into-the-workout.md) (supersedes 073, 067, 058 and 047 in part) |
| 077 | [The browser's back closes one step in the PWA](077-browser-back-in-the-pwa.md) |
| 078 | [Ćwiczenia and Historia are compact lists, filters are one window](078-compact-lists-and-filter-window.md) (partly supersedes 063) |
| 079 | [A coach's change is a card on Start, without phone notifications](079-coach-change-is-a-card-on-start.md) (supersedes 075, and 074 in part) |
| 080 | [In a workout the current exercise stands out, the others are rows](080-current-exercise-stands-out.md) (partly supersedes 076) |
| 081 | [On Plany the active plan is first and open, the others are rows](081-active-plan-first-others-are-rows.md) (partly supersedes 067, 070, 073, 076) |
| 082 | [Four Calm Themes, Each Dark and Light](082-calm-themes.md) (adds to 032 and 042) |
| 083 | [A workout from a plan starts with a choice: all at once or one by one](083-plan-workout-starts-with-a-choice.md) (partly supersedes 076) |
| 084 | [The gym is always visible in the history](084-gym-visible-in-history.md) (partly supersedes 078 and 064) |
| 085 | [Pounds on the machines the user picks, storage in kg](085-pounds-per-machine.md) |
| 086 | [Statistics in one unit, kg or lb, and the list of machines in lb](086-one-unit-for-statistics.md) (partly supersedes 085) |
| 087 | ["Wpisz sam" starts from the last values, rows count sets done](087-own-set-starts-from-last-values.md) (partly supersedes 076, 047 and 080) |
| 088 | [The drop note is calm and names the weight to go back to](088-drop-note-is-calm.md) (supersedes 062 in part) |
| 089 | [Finishing asks when something of the plan is left, and can be undone](089-finish-question-and-reopen.md) |
| 090 | [The next plan exercise stands under the one being done](090-next-plan-exercise-under-the-current-one.md) (supersedes 083 in part) |
| 091 | [An empty weight is asked for, not saved as 0 kg](091-empty-weight-is-asked-for.md) (supersedes 087 in part) |
| 092 | [Every theme is a dark and light pair, picked on one screen with a live preview](092-theme-pairs-and-live-picker.md) (supersedes 033 in part) |
| 093 | [Historia shows weeks with the goal result and records](093-history-by-weeks-with-goal-and-records.md) (supersedes 078 in part) |
| 094 | [A set is typed in one panel at the bottom of the screen](094-set-entry-in-one-bottom-panel.md) (supersedes 080 in part) |
| 095 | [On a computer the PWA has its own layout, with a three-column planner](095-computer-layout-of-the-pwa.md) |
| 096 | [The drop note stands out, and the second set says "Poprzednia seria"](096-weaker-note-is-visible-and-second-set-is-named.md) (supersedes 088 and 047 in part) |
| 097 | [The exercise card says what to add today, then stays short](097-progress-tip-on-the-exercise-card.md) (supersedes 047, 041 and 096 in part) |
| 098 | [Nothing is offered after today's workout](098-nothing-offered-after-todays-workout.md) (partly supersedes 076) |
| 099 | [Built-in content reaches the shared database by script; seeds are local only](099-built-in-content-by-script-seeds-local-only.md) |
| 100 | [A short survey picks the plan; a guide points at the buttons up to the first workout](100-plan-survey-and-first-steps.md) |
| 101 | [Before a set: "Powtórz" or "Spróbuj", typing is the quiet third](101-repeat-or-try-before-a-set.md) |
| 102 | [Start compares results within one gym](102-start-hints-within-one-gym.md) |
| 103 | [The first settings come right after the first plan](103-first-settings-after-the-plan.md) |
| 104 | [A finished workout is shared as a picture made on the device](104-share-a-workout-as-a-picture.md) (partly superseded by 160) |
| 105 | [The user's own photo of a machine, per exercise and gym](105-own-photo-of-a-machine.md) |
| 106 | [Settings Say What They Do, in Plain Words](106-settings-in-plain-words.md) (partly supersedes 054) |
| 107 | [The Admin Panel Lives in the PWA and Starts With Looking Only](107-admin-panel-inside-the-pwa.md) |
| 108 | [An Admin Changes People's Plans With the Coach's Editor](108-admin-changes-plans.md) (partly supersedes 107) |
| 109 | [A Workout in Progress Shows One Exercise, the Others Are Tabs](109-one-exercise-on-the-screen.md) (supersedes part of 080 and 090) |
| 110 | [The Admin Sees the App as a Person and Looks After Accounts](110-admin-accounts-and-view.md) (partly supersedes 107) |
| 111 | [The Plans Tutorial Says What to Do After Every Tap](111-plans-tutorial-every-tap.md) (extends 100) |
| 112 | [Start Shows Only What Helps Today; Achievements Move to Statystyki, Articles Come In](112-start-shows-only-what-helps.md) (partly supersedes 056, 061, 062, 100) |
| 113 | [A Ready Plan Comes in Variants by the Number of Days](113-ready-plans-in-variants.md) (extends 099 and 100) |
| 114 | [Suggestions Speak Only When the Data Is Clear, and Learn the Rest by Themselves](114-suggestions-only-when-clear.md) (partly supersedes 020, 030, 035, 072 and 101) |
| 115 | [Every Ready Plan Has Its Variants, and the Survey Fits the Plan to the User](115-plan-fitted-to-the-survey.md) (partly supersedes 099, 100 and 113) |
| 116 | ["Samouczek" Is a Button of the Side Menu and Covers More of the App](116-tutorials-in-the-side-menu.md) (partly supersedes 100, extends 111) |
| 117 | [One Card per Ready Plan, with the Person and the Days Switched Inside](117-one-card-per-ready-plan.md) (partly supersedes 058 and 113) |
| 118 | [Texts Have No Long Dashes, and a Ready Plan Says "Kilka wariantów"](118-no-long-dashes.md) (partly supersedes 117) |
| 119 | [Lifted Kilograms Behind a Quiet Button](119-lifted-kilograms.md) (partly supersedes 062) |
| 120 | [A Fun Fact with the Lifted Kilograms on Start](120-lifted-fun-fact.md) (partly supersedes 119) |
| 121 | [The Things Are Cartoons in One Palette](121-cartoon-things.md) (partly supersedes 120) |
| 122 | [The Admin Looks After Every Exercise and Makes a Person's One Shared](122-admin-exercises.md) |
| 123 | [The Admin Merges a Double Into the Right Exercise](123-merge-exercises.md) |
| 124 | [The PWA Saves a Change Before It Sends It](124-pwa-change-saved-before-sent.md) |
| 125 | [A Workout Can Be Outside the Weekly Goal, and the User Says Which](125-workouts-outside-the-weekly-goal.md) (partly supersedes 013, 058, 076, 093 and 112) |
| 126 | [Start and an Exercise Say Roughly How Long They Take](126-estimated-time.md) |
| 127 | [The Time of a Workout Opens a Timer Set by Hand](127-timer-set-by-hand-in-a-workout.md) |
| 128 | [An Exercise Can Be Measured in Time, and Each Set Says Which It Is](128-timed-exercises.md) (refines 101, 114 and 126) |
| 129 | [Extra Workouts Have Their Own Card on Start: "Luźny trening"](129-loose-workouts-card-on-start.md) (partly supersedes 098 and 125) |
| 130 | [Every Finished Workout Counts Towards the Week](130-every-workout-counts.md) (supersedes 125, partly 129) |
| 131 | [Built-in Exercises Have Polish Names, and Every Former Name Still Finds Them](131-polish-names-of-exercises.md) (refines 099 and 128) |
| 132 | [The Admin Always Sees Where They Are and Whether They Edit](132-admin-always-knows-where.md) (partly supersedes 110) |
| 133 | [Statistics Have No Tiles to Pick](133-no-picked-tiles-in-statistics.md) (partly supersedes 045, 053, 061, 062, 112) |
| 134 | [Three Full Sets Earn More Weight at Once](134-three-full-sets-earn-more-weight.md) (partly supersedes 020, 114) |
| 135 | [Kg or Lb Is Picked in the Settings for Every Exercise](135-kg-or-lb-picked-in-settings.md) (superseded by 137) |
| 136 | [Exercise Photos Go Out as WebP Under Their JPEG Address](136-webp-photos-under-the-same-address.md) |
| 137 | [Kg or Lb Is Switched Only in the Workout, and Remembered From the History](137-machine-units-from-history.md) (supersedes 135, partly 086) |
| 138 | [Motion Says What Changed](138-motion-says-what-changed.md) |
| 139 | [Settings in Three Short Screens, Vibration Only When Switched On](139-settings-in-short-screens.md) |
| 140 | [The server keeps a journal of what people do, for the admin](140-journal-of-what-people-do.md) |
| 141 | [An Empty Place Invites Instead of Saying What Is Missing](141-empty-places-invite.md) (partly supersedes 067, 070, 076, 100, 112) |
| 142 | [People Read About the Journal a Week Before It Starts](142-journal-announced-first.md) (adds to 140) |
| 143 | [The Weaker Note Waits for a Second Workout, the Lifted Kilograms Show Their Drawing](143-weaker-note-waits.md) (partly supersedes 062, 088, 119) |
| 144 | [An Exercise of the Plan Is Skipped, and Its History Is One Tap Away](144-skip-and-history-in-the-exercise-menu.md) (adds to 023, 076) |
| 145 | [Start Says Nothing About the Journal](145-no-journal-card-on-start.md) (partly supersedes 142) |
| 146 | [The Exercise's Photo Is the Same Everywhere, the Own One Is in the Menu](146-own-photo-in-the-exercise-menu.md) (partly supersedes 105) |
| 147 | [A Wrong Weight on a New Machine Is Corrected in the Next Set](147-a-wrong-weight-on-a-new-machine.md) (adds to 114) |
| 148 | [Gym Names Typed by Hand Are Linked by the Person Who Typed Them](148-typed-gym-names-are-linked-by-their-owner.md) (adds to 018) |
| 149 | [Hint Settings Live on the Account](149-hint-settings-on-the-account.md) (supersedes the storage in 011, adds to 114) |
| 150 | [The PWA Downloads Only the Workouts That Changed](150-the-pwa-downloads-only-changed-workouts.md) |
| 151 | [Rare Actions of an Exercise Wait Behind "Więcej"](151-rare-exercise-actions-behind-more.md) (partly supersedes 146) |
| 152 | [Start Is Today's Workout and Tiles](152-start-tiles.md) (partly supersedes 071, 076, 112) |
| 153 | [Plates for a Barbell, Off Until Switched On](153-plates-for-a-barbell.md) |
| 154 | [Warm-up Sets Are Shown but Do Not Count](154-warm-up-sets.md) |
| 155 | [At Another Branch of a Chain the App Asks "Ta sama maszyna?"](155-same-machine-at-another-branch.md) |
| 156 | [A Workout Can Be Shared as a Link](156-link-to-a-workout.md) |
| 157 | [Repetitions in Reserve, Asked After a Set, Off by Default](157-reps-in-reserve.md) (partly superseded by 158, 159) |
| 158 | [The Reserve Starts at 2 and Is Changed on the Set](158-reserve-starts-at-two.md) |
| 159 | [With the Option Off the Reserve Is Not Shown Anywhere](159-reserve-hidden-when-off.md) |
| 160 | [The Shared Picture Shows Every Set](160-shared-picture-with-every-set.md) |
| 161 | [Light Motion, and None When the Phone Saves Energy](161-light-motion-and-none-when-saving-energy.md) |
| 162 | [A Record on a Machine Is Judged Per Machine and Through a Settled Ratio](162-record-per-machine-through-settled-ratio.md) |
| 163 | [Chains Have One Spelling, and a Machine of One Branch Is Offered at the Others](163-chains-one-spelling-and-shared-machines.md) |
| 164 | [An Admin Puts a Gym on the Map With a Pin and a Link](164-gym-on-the-map-with-pin-and-link.md) |
| 165 | ["Moje maszyny": Each Machine Has a Name, a Photo and Its Exercises](165-my-machines.md) (partly supersedes 105, 146) |
| 166 | [A New Machine Opens No Window; the First Set Tells How Heavy It Is](166-first-set-tells-the-machine.md) (partly supersedes 035) |
| 167 | [Ready Machines: an Admin Shares a User's Machine with Everybody](167-ready-machines-shared-by-an-admin.md) |
| 168 | [The Machine Sets Itself; the Admin Adds a Brand and a Photo](168-machine-sets-itself.md) (partly supersedes 167) |
| 169 | [A Machine Has a Brand; Nothing Opens by Itself](169-machine-brand-and-no-windows.md) (partly supersedes 168) |
| 170 | [Exercise Filters Behind One Button, With the Body to Tap](170-exercise-filters-behind-one-button.md) (partly supersedes 034) |
| 171 | [One Barbell Drawn Under the Choice](171-barbell-drawn-under-the-choice.md) (partly supersedes 153) |
| 172 | [Cards of the Day on Start](172-cards-of-the-day-on-start.md) (partly supersedes 152, 071, 112, 120) |
| 173 | [Training Settings Live on the Account, Key by Key](173-training-settings-on-the-account.md) (partly supersedes 149) |
| 174 | [A coach and an admin change another person's training settings](174-coach-and-admin-change-settings.md) (partly supersedes 149) |
| 175 | [A coach sees and changes weight and gym with the trainee's consent](175-consent-to-weight-and-gym.md) (partly supersedes 074) |
| 176 | [The admin handles reports in the panel and GitHub keeps them](176-reports-in-the-admin-panel.md) |
| 177 | [A coach's message at an exercise, for the next workout](177-coach-message-at-an-exercise.md) (extends 074, 174) |
| 178 | [A plan has one name; a workout is called after the day](178-a-plan-has-one-name.md) (supersedes 024) |
| 179 | [The privacy policy promises no notice of changes](179-policy-promises-no-notice.md) (partly supersedes 145) |
| 180 | [What a person typed is saved without asking](180-typed-data-is-never-lost.md) |
| 181 | [A change that waited offline does not beat a newer one](181-late-changes-do-not-win.md) |
| 182 | [Ask before overwriting a plan day changed meanwhile](182-ask-before-overwriting-a-changed-plan.md) |
| 183 | [The better set wins, and trends can go down](183-better-set-wins-and-honest-trends.md) |
| 184 | [A full dump every night, kept outside the server](184-nightly-dump-outside-the-server.md) |
| 185 | [The workout says the plan, the last time and a likely mistake](185-the-workout-says-what-it-knows.md) |

Next free number: 186

---

<!-- PL -->

# Architecture Decision Records — GymGate

Jeden plik na decyzję, którą trudno odwrócić albo łatwo zapomnieć. Agenci zapisują ADR-y jako `accepted` w chwili podjęcia decyzji i przedstawiają je w PR/MR; człowiek zgłasza sprzeciw w review.

- Nazwa pliku: `NNN-kebab-title.md` (trzy cyfry, jak w istniejących rekordach). Nigdy nie zmieniaj numeracji; zamiast tego zastąp decyzję nową (`status: superseded`).
- Decyzję zapisuj skillem `capture-decision`. Zacznij od `TEMPLATE.md`.
- Front matter: `paths` (globy, których dotyczy decyzja), `owner`, `status`, `date`.

## Indeks

| NNN | tytuł |
|-----|-------|
| 001 | [PostgreSQL as the Database](001-postgresql.md) |
| 002 | [JWT Bearer Instead of Session Cookies](002-jwt-bearer.md) |
| 003 | [Offline-first with IndexedDB](003-offline-indexeddb.md) |
| 004 | [Context API Instead of External State Manager](004-context-api-state.md) |
| 005 | [Full Stats Rebuild Instead of Incremental Updates](005-stats-rebuild.md) |
| 006 | [Two Production Clients on One Backend](006-two-clients-one-backend.md) |
| 007 | [Agent Layer Generated from a Blueprint (mc-groundkeeper)](007-agent-layer.md) (entity docs point superseded by 008) |
| 008 | [One Doc per Table, Checked Against the Schema](008-database-docs-per-table.md) |
| 009 | [Bilingual Docs: English First, Polish Below](009-bilingual-docs.md) |
| 010 | [Procesy biznesowe to BPMN plus kolekcja Postmana, pilnowane testem synchronizacji](010-business-processes-bpmn-and-postman.md) |
| 011 | [Sugestie progresu: podwójna progresja z ustawieniami na urządzeniu](011-progression-suggestions.md) (częściowo zastąpiony przez 020) |
| 012 | [Sugestie progresu są opcją do włączenia](012-progression-suggestions-opt-in.md) |
| 013 | [Tygodniowa seria liczy tygodnie, w których osiągnięto cel ustawiony na urządzeniu](013-weekly-streak-goal.md) (częściowo zastąpiony przez 021, 022, 026) |
| 014 | [Przesunięcie w prawo usuwa serie i ćwiczenia w treningu, z cofnięciem](014-swipe-delete-sets-and-exercises.md) (zastąpione przez 015) |
| 015 | [Przesunięcie odsłania przycisk usuwania; usuwa tapnięcie albo pełne przesunięcie](015-swipe-reveals-delete-button.md) (zastąpione przez 016) |
| 016 | [Przesuwa się tylko zwinięta karta ćwiczenia; przycisk usuwania ma delikatne tło](016-swipe-collapsed-cards-soft-button.md) |
| 017 | [Ćwiczenie wskazuje partie wiodące obok pełnej listy partii](017-primary-muscle-groups.md) |
| 018 | [Siłownie są w bazie, pochodzą z OpenStreetMap i pilnują zgodności z `gymName`](018-gyms-list-and-workout-link.md) |
| 019 | [Mapa siłowni używa MapLibre z kafelkami OpenFreeMap, a położenie zostaje na urządzeniu](019-gym-map-maplibre-openfreemap.md) |
| 020 | [Asystent progresu odzywa się tylko wtedy, gdy zaleca więcej](020-progression-assistant-only-when-more.md) (częściowo zastąpiony przez 027) |
| 021 | [Każdy tydzień ocenia cel, który wtedy obowiązywał](021-weekly-goal-per-week.md) |
| 022 | [Cel tygodniowy jest zapisany na koncie](022-weekly-goal-on-account.md) (zastąpiony przez 025) |
| 023 | [Usunięcie można cofnąć zamiast potwierdzać, poza całym treningiem](023-undo-instead-of-confirmation.md) |
| 024 | [Plan ma dwie nazwy: skrót na trening, pełną do wybierania](024-two-plan-names.md) (zastąpione przez 178) |
| 025 | [Cel tygodniowy jest na koncie, a serwer scala go po tygodniach](025-weekly-goal-merged-by-week.md) (zastąpiony przez 026) |
| 026 | [Serwer scala cel tygodniowy po tygodniach i zachowuje późniejsze tygodnie](026-weekly-goal-keeps-later-weeks.md) |
| 027 | [Bez progresji po 10 dniach bez treningu; dodatkową serię można wyłączyć](027-progression-rest-days-and-extra-set-switch.md) |
| 028 | [Każde ćwiczenie ma własny zakres powtórzeń, domyślnie według rodzaju](028-rep-range-per-exercise.md) (częściowo zastąpione przez 030) |
| 029 | [Ćwiczenie ma sprzęt, rodzinę i szczegółowe mięśnie; partia jest wyliczana](029-exercise-equipment-families-detailed-muscles.md) |
| 030 | [Domyślny zakres według sprzętu, potem według zapisanego rodzaju; alternatywy to podobne ćwiczenia](030-rep-range-by-equipment-and-similar-exercises.md) |
| 031 | [Planowane serie: domyślna liczba użytkownika i własna dla ćwiczenia, na urządzeniu](031-planned-sets-per-user-and-exercise.md) |
| 032 | [„Crazy themes”: motywy, które ustawiają też krój, kształt i kafelki, każdy ciemny i jasny](032-crazy-themes-shape-tokens.md) |
| 033 | [Motyw „Własny”: kolory liczone z wybranego akcentu](033-custom-theme-from-palette.md) |
| 034 | [Dokładniejsze mięśnie ramion i łydek; wybór mięśni otwiera jedną partię naraz](034-finer-arm-and-calf-muscles.md) |
| 035 | [Maszyny na siłowni: przełożenie liczone na urządzeniu, zapisywany tylko wybór maszyny](035-gym-machines-ratio-on-device.md) (częściowo zastąpiony przez 036, 037) |
| 036 | [Siłownia główna liczy zakończone treningi; progi przełożenia z tolerancją na liczby zmiennoprzecinkowe](036-home-gym-completed-workouts-ratio-float-tolerance.md) |
| 037 | [Trend pokazuje treningi na ustawieniu o nieznanym przełożeniu, bez przeliczenia i oznaczone](037-trend-shows-unknown-ratio-points-unconverted.md) |
| 038 | [Dziennik wagi ciała na koncie, zmieniany po jednym dniu](038-body-weight-log-on-account.md) |
| 039 | [Ćwiczenia z masą ciała liczą wpisaną wagę ciała](039-bodyweight-exercises-use-body-weight.md) |
| 040 | [Wyniki per siłownia: filtr siłowni, nie osobne serie na wykresie](040-results-per-gym-filter.md) |
| 041 | [Karta ćwiczenia: gotowa seria zamiast chipów i wbudowanej podpowiedzi maszyny](041-ready-set-replaces-chips-and-hint.md) |
| 042 | [Wycofanie pięciu motywów crazy i uspokojenie trzech](042-retire-five-crazy-themes.md) |
| 043 | [Superseria to oznaczenie dwóch ćwiczeń, definiowane w planie](043-supersets-mark-only.md) |
| 044 | [Filtr siłowni na ekranie ćwiczenia to rozwijana lista, nie chipy](044-gym-filter-dropdown.md) |
| 045 | [Waga ciała to kafelek karty podsumowania na Treningach](045-weight-is-a-summary-tile.md) |
| 046 | [Wersje planu zakłada się ręcznie, każda ma własną historię](046-plan-versions-manual.md) |
| 047 | [Karta ćwiczenia: trzy równe wybory przed serią, bez domyślnego](047-three-set-choices-no-default.md) |
| 051 | [Superserię w planie robi się z menu ćwiczenia i przesuwa jako jeden blok](051-plan-superset-from-row-menu.md) |
| 052 | [Wersje planu i historia zmian to osobne widoki, każda wersja ma szczegóły](052-plan-versions-browser.md) (częściowo zastępuje 046) |
| 053 | [Ustawienia w sekcjach, śledzenie wagi jako jeden przełącznik do włączenia](053-settings-sections-and-weight-tracking.md) (częściowo zastępuje 038, 045) |
| 054 | [Ustawienia pogrupowane według tego, co robi użytkownik](054-settings-grouping-by-task.md) (częściowo zastępuje 053) |
| 055 | [Bez planów społeczności: klienci pokazują tylko plany własne i wbudowane](055-no-community-plans.md) |
| 056 | [Zakładka Start otwiera aplikację: podsumowanie, szybki start i ciche podpowiedzi](056-start-tab-home-screen.md) |
| 057 | [Treningi mają Historię i Statystyki za jednym przełącznikiem](057-trainings-holds-history-and-stats.md) |
| 058 | [Plany wbudowane to szablony z odbiorcą; użytkownik zawsze trenuje na własnej kopii](058-built-in-plans-are-templates.md) (start jednym dotknięciem zmienia 100) |
| 059 | [Szybki start na Start pokazuje tylko ulubione plany](059-quick-start-favourites-only.md) (częściowo zastępuje 056) |
| 060 | [Każdy plan ma opcję „Dla kogo” w formularzu planu](060-plan-audience-in-form.md) (rozstrzyga OQ-5, częściowo zastępuje 058) |

| 061 | [Kafelek „Waga” prosi o dzisiejszą wagę; bez śledzenia to opcjonalny wybór](061-weight-tile-highlight-and-optional-pick.md) (częściowo zastępuje 053 i 056) |
| 062 | [„Twoje osiągnięcia” na Start: statystyki osiągnięć i łagodna notka przy spadku](062-start-achievements.md) |
| 063 | [Druga zakładka to „Historia” z „Treningi | Statystyki”, a lista treningów ma filtry](063-historia-tab-and-filters.md) (częściowo zastępuje 057) |
| 064 | [„Ostatnie sesje” ćwiczenia to oś czasu z miesiącami](064-exercise-session-timeline.md) |
| 065 | [Plany z dniami](065-plans-with-days.md) (przycisk kopii z 058 brzmi „Dodaj do moich planów” od 113) |
| 066 | [Lista treningów nie ma widocznego tytułu „Historia”](066-history-list-without-title.md) (częściowo zastępuje 063) |
| 067 | [Aktywny plan, zalecany dzień i ulubione całe plany](067-active-plan.md) |
| 068 | [Plan z dniami edytuje się na osobnym ekranie](068-plan-edit-screen.md) (karta z 065/067 traci akcje dni) |
| 069 | [Plan z dniami ma jedną wersję; historia dnia zostaje w obrębie wersji](069-plan-level-versions.md) (wersje z 046/052 dla planów z dniami) |
| 070 | [Dni tworzy się tylko w planie; dni dodatkowe](070-days-only-inside-a-plan.md) (część formularza z 065) |
| 071 | [Podpowiedzi na Starcie dotyczą zalecanego planu](071-start-hints-follow-the-plan.md) (częściowo zastępuje 056) |
| 072 | [Jeden wspólny zakres powtórzeń może zastąpić domyślne zakresy ćwiczeń](072-common-rep-range.md) (częściowo zastępuje 028, 030) |
| 073 | [Jeden jasny sposób na start: najpierw aktywny plan, jeden główny przycisk](073-one-clear-start.md) |
| 074 | [Trener zmienia własne plany podopiecznego, jedna wiadomość na zmianę](074-coach-and-trainees.md) |
| 075 | [Powiadomienia o zmianie trenera to puste sygnały Web Push](075-coach-notifications-web-push.md) |
| 076 | [Plan prowadzi do treningu, mniej stuknięć](076-plan-leads-into-the-workout.md) (częściowo zastępuje 073, 067, 058 i 047) |
| 077 | [„Wstecz” przeglądarki zamyka w PWA jeden krok](077-browser-back-in-the-pwa.md) |
| 078 | [Ćwiczenia i Historia to zwarte listy, filtry to jedno okno](078-compact-lists-and-filter-window.md) (częściowo zastępuje 063) |
| 079 | [Zmiana trenera to karta na Starcie, bez powiadomień na telefon](079-coach-change-is-a-card-on-start.md) (zastępuje 075 i część 074) |
| 080 | [W treningu bieżące ćwiczenie się wyróżnia, pozostałe to wiersze](080-current-exercise-stands-out.md) (częściowo zastępuje 076) |
| 081 | [W Planach aktywny plan jest pierwszy i otwarty, pozostałe to wiersze](081-active-plan-first-others-are-rows.md) (częściowo zastępuje 067, 070, 073, 076) |
| 082 | [Cztery spokojne motywy, każdy ciemny i jasny](082-calm-themes.md) (uzupełnia 032 i 042) |
| 083 | [Trening z planu zaczyna się od wyboru: wszystko naraz albo po kolei](083-plan-workout-starts-with-a-choice.md) (częściowo zastępuje 076) |
| 084 | [Siłownia jest zawsze widoczna w historii](084-gym-visible-in-history.md) (częściowo zastępuje 078 i 064) |
| 085 | [Funty na wybranych maszynach, zapis w kg](085-pounds-per-machine.md) |
| 086 | [Statystyki w jednej jednostce, kg albo lb, i lista maszyn w lb](086-one-unit-for-statistics.md) (częściowo zastępuje 085) |
| 087 | [„Wpisz sam” zaczyna od ostatnich wartości, wiersze liczą zrobione serie](087-own-set-starts-from-last-values.md) (częściowo zastępuje 076, 047 i 080) |
| 088 | [Notatka o spadku jest spokojna i podaje ciężar, do którego wrócić](088-drop-note-is-calm.md) (częściowo zastępuje 062) |
| 089 | [Zakończenie pyta, gdy z planu coś zostało, i da się je cofnąć](089-finish-question-and-reopen.md) |
| 090 | [Następne ćwiczenie z planu stoi pod tym, które się robi](090-next-plan-exercise-under-the-current-one.md) (częściowo zastępuje 083) |
| 091 | [Pusty ciężar trzeba wpisać, nie zapisuje się jako 0 kg](091-empty-weight-is-asked-for.md) (częściowo zastępuje 087) |
| 092 | [Każdy motyw to para ciemny i jasny, wybierana na jednym ekranie z podglądem](092-theme-pairs-and-live-picker.md) (częściowo zastępuje 033) |
| 093 | [Historia pokazuje tygodnie z wynikiem celu i rekordy](093-history-by-weeks-with-goal-and-records.md) (częściowo zastępuje 078) |
| 094 | [Serię wpisuje się w jednym panelu na dole ekranu](094-set-entry-in-one-bottom-panel.md) (częściowo zastępuje 080) |
| 095 | [Na komputerze PWA ma własny układ, z planerem w trzech kolumnach](095-computer-layout-of-the-pwa.md) |
| 096 | [Notatka o spadku jest widoczna, a druga seria mówi „Poprzednia seria”](096-weaker-note-is-visible-and-second-set-is-named.md) (częściowo zastępuje 088 i 047) |
| 097 | [Karta ćwiczenia mówi, co dziś dołożyć, a potem mówi krótko](097-progress-tip-on-the-exercise-card.md) (częściowo zastępuje 047, 041 i 096) |
| 098 | [Po dzisiejszym treningu nic nie jest proponowane](098-nothing-offered-after-todays-workout.md) (częściowo zastępuje 076) |
| 099 | [Gotowe treści trafiają do wspólnej bazy skryptem; seedy działają tylko lokalnie](099-built-in-content-by-script-seeds-local-only.md) |
| 100 | [Krótka ankieta dobiera plan, a przewodnik pokazuje przyciski aż do pierwszego treningu](100-plan-survey-and-first-steps.md) |
| 101 | [Przed serią: „Powtórz” albo „Spróbuj”, a wpisywanie jest cichym trzecim wyborem](101-repeat-or-try-before-a-set.md) |
| 102 | [Start porównuje wyniki w obrębie jednej siłowni](102-start-hints-within-one-gym.md) |
| 103 | [Pierwsze ustawienia zaraz po pierwszym planie](103-first-settings-after-the-plan.md) |
| 104 | [Zakończony trening udostępnia się jako obrazek zrobiony na urządzeniu](104-share-a-workout-as-a-picture.md) (częściowo zastąpione przez 160) |
| 105 | [Własne zdjęcie maszyny, osobno dla ćwiczenia i siłowni](105-own-photo-of-a-machine.md) |
| 106 | [Ustawienia mówią prostymi słowami, co robią](106-settings-in-plain-words.md) (częściowo zastępuje 054) |
| 107 | [Panel admina jest w PWA i na początek tylko pokazuje](107-admin-panel-inside-the-pwa.md) |
| 108 | [Admin zmienia plany innych edytorem trenera](108-admin-changes-plans.md) (częściowo zastępuje 107) |
| 109 | [Trening w toku pokazuje jedno ćwiczenie, pozostałe są zakładkami](109-one-exercise-on-the-screen.md) (częściowo zastępuje 080 i 090) |
| 110 | [Admin widzi aplikację jak dana osoba i opiekuje się kontami](110-admin-accounts-and-view.md) (częściowo zastępuje 107) |
| 111 | [Samouczek planów mówi, co zrobić po każdym dotknięciu](111-plans-tutorial-every-tap.md) (rozszerza 100) |
| 112 | [Start pokazuje tylko to, co pomaga dziś; osiągnięcia są w Statystykach, a na Start wchodzą artykuły](112-start-shows-only-what-helps.md) (częściowo zastępuje 056, 061, 062, 100) |
| 113 | [Gotowy plan ma warianty według liczby dni](113-ready-plans-in-variants.md) (rozszerza 099 i 100) |
| 114 | [Sugestie odzywają się tylko przy jasnych danych, a resztę ustalają same](114-suggestions-only-when-clear.md) (częściowo zastępuje 020, 030, 035, 072 i 101) |
| 115 | [Każdy gotowy plan ma warianty, a ankieta dopasowuje plan do osoby](115-plan-fitted-to-the-survey.md) (częściowo zastępuje 099, 100 i 113) |
| 116 | [„Samouczek” to przycisk w bocznym menu i obejmuje więcej aplikacji](116-tutorials-in-the-side-menu.md) (częściowo zastępuje 100, rozszerza 111) |
| 117 | [Jedna karta na gotowy plan, osoba i dni przełączane w środku](117-one-card-per-ready-plan.md) (częściowo zastępuje 058 i 113) |
| 118 | [Teksty bez długich myślników, a gotowy plan mówi „Kilka wariantów”](118-no-long-dashes.md) (częściowo zastępuje 117) |
| 119 | [Podniesione kilogramy za dyskretnym przyciskiem](119-lifted-kilograms.md) (częściowo zastępuje 062) |
| 120 | [Ciekawostka z podniesionymi kilogramami na Starcie](120-lifted-fun-fact.md) (częściowo zastępuje 119) |
| 121 | [Rzeczy to kreskówki w jednej palecie](121-cartoon-things.md) (częściowo zastępuje 120) |
| 122 | [Admin opiekuje się wszystkimi ćwiczeniami i zmienia ćwiczenie osoby na wspólne](122-admin-exercises.md) |
| 123 | [Admin scala duplikat z właściwym ćwiczeniem](123-merge-exercises.md) |
| 124 | [PWA zapisuje zmianę, zanim ją wyśle](124-pwa-change-saved-before-sent.md) |
| 125 | [Trening może być poza celem tygodnia, a decyduje o tym użytkownik](125-workouts-outside-the-weekly-goal.md) (częściowo zastępuje 013, 058, 076, 093 i 112) |
| 126 | [Start i ćwiczenie mówią, ile mniej więcej zajmą](126-estimated-time.md) |
| 127 | [Czas treningu otwiera timer ustawiany ręcznie](127-timer-set-by-hand-in-a-workout.md) |
| 128 | [Ćwiczenie można mierzyć czasem, a każda seria mówi, czym jest](128-timed-exercises.md) (doprecyzowuje 101, 114 i 126) |
| 129 | [Treningi dodatkowe mają własną kartę na Starcie: „Luźny trening”](129-loose-workouts-card-on-start.md) (częściowo zastępuje 098 i 125) |
| 130 | [Każdy ukończony trening liczy się do tygodnia](130-every-workout-counts.md) (zastępuje 125, częściowo 129) |
| 131 | [Ćwiczenia wbudowane mają polskie nazwy, a każda dawna nazwa dalej je znajduje](131-polish-names-of-exercises.md) (doprecyzowuje 099 i 128) |
| 132 | [Admin zawsze widzi, gdzie jest i czy coś edytuje](132-admin-always-knows-where.md) (częściowo zastępuje 110) |
| 133 | [Statystyki nie mają kafelków do wyboru](133-no-picked-tiles-in-statistics.md) (częściowo zastępuje 045, 053, 061, 062, 112) |
| 134 | [Trzy pełne serie od razu dają większy ciężar](134-three-full-sets-earn-more-weight.md) (częściowo zastępuje 020, 114) |
| 135 | [Kg albo funty wybiera się w ustawieniach przy każdym ćwiczeniu](135-kg-or-lb-picked-in-settings.md) (zastąpiony przez 137) |
| 136 | [Zdjęcia ćwiczeń wychodzą jako WebP pod adresem JPEG](136-webp-photos-under-the-same-address.md) |
| 137 | [Kg albo funty przełącza się tylko w treningu, a aplikacja pamięta je z historii](137-machine-units-from-history.md) (zastępuje 135, częściowo 086) |
| 138 | [Ruch mówi, co się zmieniło](138-motion-says-what-changed.md) |
| 139 | [Ustawienia w trzech krótkich ekranach, wibracja tylko po włączeniu](139-settings-in-short-screens.md) |
| 140 | [Serwer prowadzi dziennik tego, co robią ludzie, dla admina](140-journal-of-what-people-do.md) |
| 141 | [Puste miejsce zachęca, zamiast mówić, czego brakuje](141-empty-places-invite.md) (częściowo zastępuje 067, 070, 076, 100, 112) |
| 142 | [O dzienniku ludzie czytają tydzień przed jego startem](142-journal-announced-first.md) (uzupełnia 140) |
| 143 | [Notatka o słabszych treningach czeka na drugi, a podniesione kilogramy od razu mają rysunek](143-weaker-note-waits.md) (częściowo zastępuje 062, 088, 119) |
| 144 | [Ćwiczenie z planu się pomija, a jego historia jest o jedno dotknięcie](144-skip-and-history-in-the-exercise-menu.md) (uzupełnia 023, 076) |
| 145 | [Start nie mówi o dzienniku](145-no-journal-card-on-start.md) (częściowo zastępuje 142) |
| 146 | [Zdjęcie ćwiczenia jest wszędzie takie samo, własne jest w menu](146-own-photo-in-the-exercise-menu.md) (częściowo zastępuje 105) |
| 147 | [Zły ciężar na nowej maszynie poprawiamy w następnej serii](147-a-wrong-weight-on-a-new-machine.md) (uzupełnia 114) |
| 148 | [Nazwy siłowni wpisane ręcznie łączy osoba, która je wpisała](148-typed-gym-names-are-linked-by-their-owner.md) (uzupełnia 018) |
| 149 | [Ustawienia podpowiedzi są na koncie](149-hint-settings-on-the-account.md) (zastępuje zapis z 011, uzupełnia 114) |
| 150 | [PWA pobiera tylko treningi, które się zmieniły](150-the-pwa-downloads-only-changed-workouts.md) |
| 151 | [Rzadkie akcje ćwiczenia czekają pod „Więcej”](151-rare-exercise-actions-behind-more.md) (częściowo zastępuje 146) |
| 152 | [Start to dzisiejszy trening i kafelki](152-start-tiles.md) (częściowo zastępuje 071, 076, 112) |
| 153 | [Talerze na sztangę, wyłączone do czasu włączenia](153-plates-for-a-barbell.md) |
| 154 | [Serie rozgrzewkowe widać, ale się nie liczą](154-warm-up-sets.md) |
| 155 | [W innym oddziale sieci aplikacja pyta „Ta sama maszyna?”](155-same-machine-at-another-branch.md) |
| 156 | [Trening można udostępnić linkiem](156-link-to-a-workout.md) |
| 157 | [Zapas powtórzeń, pytanie po serii, domyślnie wyłączone](157-reps-in-reserve.md) (częściowo zastąpione przez 158, 159) |
| 158 | [Zapas zaczyna od 2, a zmienia się go przy serii](158-reserve-starts-at-two.md) |
| 159 | [Przy wyłączonej opcji zapasu nie widać nigdzie](159-reserve-hidden-when-off.md) |
| 160 | [Udostępniane zdjęcie pokazuje każdą serię](160-shared-picture-with-every-set.md) |
| 161 | [Lekki ruch, a przy oszczędzaniu energii żaden](161-light-motion-and-none-when-saving-energy.md) |
| 162 | [Rekord na maszynie liczy się osobno dla maszyny i przez ustalony przelicznik](162-record-per-machine-through-settled-ratio.md) |
| 163 | [Sieci mają jedną pisownię, a maszyna z jednego oddziału jest proponowana w innych](163-chains-one-spelling-and-shared-machines.md) |
| 164 | [Administrator stawia siłownię na mapie pinezką i dodaje link](164-gym-on-the-map-with-pin-and-link.md) |
| 165 | [„Moje maszyny”: każda maszyna ma nazwę, zdjęcie i swoje ćwiczenia](165-my-machines.md) (częściowo zastępuje 105, 146) |
| 166 | [Nowa maszyna nie otwiera okna; pierwsza seria mówi, jak jest na niej ciężko](166-first-set-tells-the-machine.md) (częściowo zastępuje 035) |
| 167 | [Gotowe maszyny: administrator udostępnia maszynę użytkownika wszystkim](167-ready-machines-shared-by-an-admin.md) |
| 168 | [Maszyna ustawia się sama; administrator dodaje markę i zdjęcie](168-machine-sets-itself.md) (częściowo zastępuje 167) |
| 169 | [Maszyna ma markę; nic nie otwiera się samo](169-machine-brand-and-no-windows.md) (częściowo zastępuje 168) |
| 170 | [Filtry ćwiczeń pod jednym przyciskiem, z ciałem do dotykania](170-exercise-filters-behind-one-button.md) (częściowo zastępuje 034) |
| 171 | [Jedna sztanga narysowana pod wyborem](171-barbell-drawn-under-the-choice.md) (częściowo zastępuje 153) |
| 172 | [Karty dnia na Starcie](172-cards-of-the-day-on-start.md) (częściowo zastępuje 152, 071, 112, 120) |
| 173 | [Ustawienia treningu są na koncie, klucz po kluczu](173-training-settings-on-the-account.md) (częściowo zastępuje 149) |
| 174 | [Trener i admin zmieniają ustawienia treningu innej osoby](174-coach-and-admin-change-settings.md) (częściowo zastępuje 149) |
| 175 | [Trener widzi i zmienia wagę i siłownię za zgodą podopiecznego](175-consent-to-weight-and-gym.md) (częściowo zastępuje 074) |
| 176 | [Admin obsługuje zgłoszenia w panelu, a trzyma je GitHub](176-reports-in-the-admin-panel.md) |
| 177 | [Wiadomość trenera przy ćwiczeniu, na następny trening](177-coach-message-at-an-exercise.md) (rozszerza 074, 174) |
| 178 | [Plan ma jedną nazwę, a trening nazywa się jak dzień](178-a-plan-has-one-name.md) (zastępuje 024) |
| 179 | [Polityka prywatności nie obiecuje powiadomień o zmianach](179-policy-promises-no-notice.md) (częściowo zastępuje 145) |
| 180 | [To, co ktoś wpisał, zapisuje się bez pytania](180-typed-data-is-never-lost.md) |
| 181 | [Zmiana, która czekała offline, nie wygrywa z nowszą](181-late-changes-do-not-win.md) |
| 182 | [Pytanie przed nadpisaniem dnia planu zmienionego w międzyczasie](182-ask-before-overwriting-a-changed-plan.md) |
| 183 | [Wygrywa lepsza seria, a trend może spaść](183-better-set-wins-and-honest-trends.md) |
| 184 | [Pełny zrzut co noc, trzymany poza serwerem](184-nightly-dump-outside-the-server.md) |
| 185 | [Trening mówi, jaki jest plan, jak było ostatnio i gdzie jest pewnie pomyłka](185-the-workout-says-what-it-knows.md) |

Następny wolny numer: 186
