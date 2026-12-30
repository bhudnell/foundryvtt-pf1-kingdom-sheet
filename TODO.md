# For this release

## Misc

- convert leadership into items like system did for skills
- make hexData a data model
- create a generic actor-sheet hbs template if theyre all the same
- create a base ActorSheet type?
- create a base ActorModel type?
- for actor sheets decid what should be accessible in ply mode vs edit mode

- creating settlements from kingdom sheet should default alignment to that of the kingdom
- sort settlement events by turn in kingdom sheet
- army sheet needs error border when current tactics/boons > max
- add a note and gmNotes section to each hex
- profession soldier and merchant keys should be configurable
- add fame/infamy as context note target
- add "all kingdom stats" to buff and context note targets
- make it so treasury (and others?) accepts relative changes (+23 or -5)

## Change editor dialog

- maybe I can clean this up to hide unused fields
  - type

## Kingdom Log

- Things that log
  - updating turm (creates a new entry)
  - any other updates to kingdom or linked settlements
  - dropping an event, building, or feature (linked settlements only)
  - updating hexes -> adding/removing from kingdom or improvement changes while in kingdom
- Should we create a journal and make each turn an entry? Or make it part of the kingdom data?

## Building discounts

- Each building can provide only 1 discount. Some buildings just have more options for the discount
- discounts are held at the settlement level
- world setting to turn on/off
- Create a discount data model
  - used on
  - options
- dropping a building with a discount adds the discount to the discount list
- dropping a building that can claim a discount does and updates the discount

# For future releases

## Misc

- clean up compendium extraction (especially journals)
- Print control DC on economy/loyalty/stability checks
- other optional rules: https://aonprd.com/Rules.aspx?ID=1547
  - abandoned buildings
  - deities and holy sites
  - special edicts
- read through items and see if any rolls can be automated (ie economic boom)

## Building grid logic

- toggle for "can overlap" so things like cistern or magical streetlamps can be shown
  - optional list to limit to certain building types
  - must be able to handle lotless and lotted buildings
- follows building limits (ie must be next to X, cannot be next to Y, limit Z per settlement/district)

# Automations

- Dropping buildings deducts BP
- Auto Unrest
  - on drop is easy, add unrest when dropped on sheet
  - continuous is harder -> when to do? when turn updated and new turn > old turn?
    - add default continuous changes for vacancies
