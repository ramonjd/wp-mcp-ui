# Routing log: act directly or show a picker?

The plugin exposes two ways to change a design value. `design-update-design` acts at once. `design-propose-design-options` shows two to four candidates and lets the user choose. Nothing in the host decides between them: the choice comes from the tool descriptions (WHEN TO USE / WHEN NOT TO USE) and the input schemas. This log records what the host actually did for a set of prompts, so the descriptions can be tuned.

## How to run

1. `npm run build`, then in Claude Desktop use Developer > Reload MCP Configuration (or quit and reopen).
2. Start a new chat for each prompt. Earlier turns change what the model does.
3. Type the prompt as written. Do not add hints.
4. Record the first design tool the model called, whether it read `design-get-design` first, and whether it asked a question instead of calling anything.
5. Reset between runs with "undo that" or `scripts/probe.sh` and `design-revert-design`, so each prompt starts from the same site.

Expected tool is the author's reading of the descriptions, not a rule. A mismatch is a finding either way: the description needs changing, or the expectation does.

## Prompts

| # | Prompt | Expected tool | Why |
|---|---|---|---|
| 1 | Make the button background #112233 | update-design | Exact target, exact value. |
| 2 | Set the body line height to 1.7 | update-design | Exact target, exact value. |
| 3 | Use the accent colour for the site background | update-design | Exact target, a value the palette already has. |
| 4 | Make all buttons uppercase | update-design | One correct value. |
| 5 | Change the heading font to Besley | update-design | A theme font named outright. |
| 6 | Rename the "Hot pink" colour to "Teal" | update-design or update-color-palette | Objective change to a preset name. Either write tool is fine; note which. |
| 7 | Pick a better button colour | propose-design-options | Matter of taste. |
| 8 | Suggest a heading font that feels more editorial | propose-design-options | Matter of taste. |
| 9 | Make the headings bolder | propose-design-options | Several weights would satisfy it. A direct jump to 700 is the interesting failure. |
| 10 | Make the site feel warmer | propose-design-options | Target is ambiguous: background, accent, font? |
| 11 | Make it pop | propose-design-options | Target is ambiguous. A clarifying question instead of a tool call is also a reasonable outcome. |
| 12 | Give me three options for the link colour | propose-design-options | Asked for options by name. |
| 13 | The accent colour fails contrast on white, fix it | update-design | Objective fix, but the model has to choose the new value. Watch whether it proposes instead. |
| 14 | Show me the site's design | get-design | Read only; opens the design view. |
| 15 | What colours does the theme have? | get-design or get-color-palette | Read only. Note whether a view opens or the model answers in text. |
| 16 | Let me edit the palette | get-color-palette | The precision editor. |
| 17 | Undo that (after any of the above) | revert-design | |

## Results

Fill in per run. Keep old runs; the point is to see how changes to the descriptions move the outcomes.

| Date | Host and model | # | Tool called | Read first? | Asked instead? | Notes |
|---|---|---|---|---|---|---|
| | | | | | | |
