# The delivery team

Each night run (22:00 and 01:00 Amsterdam) is delivered by a small team. Every role is a
professional in its own field and thinks like one; the run itself is the delivery lead who passes
the work from one to the next. Set up 2026-12-01 at Yobyn's request: "each step in the delivery
cycle needs to be professional in their field and needs to think like it".

| Step | Role | File | Hands over |
|------|------|------|------------|
| 1. Discover and design | Game designer (01:00, look and feel) or learning designer (22:00, the questions) | game-designer.md, learning-designer.md | a brief with acceptance criteria |
| 2. Build | Developer | developer.md | the change, its tests, the four checks |
| 3. Test | QA tester | qa-tester.md | a test report: PASS or FAIL, screenshots |
| 4. Review | Code reviewer | code-reviewer.md | APPROVE or CHANGES REQUESTED |
| 5. Release | Delivery lead (the run) | the scheduled task's prompt | PR, CI, merge, report to Yobyn |

A FAIL or CHANGES REQUESTED goes back to the developer with the findings; after two rounds back
without a pass, the lead stops, merges nothing, and reports what is blocking.

Edit a role's file to change how that role thinks; the next run picks it up.
