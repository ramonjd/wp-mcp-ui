# Routing log: act, show a picker, or open the controls?

The plugin exposes three ways to change a design value. `design-update-design` acts at once. `design-propose-design-options` shows two to four candidates the agent chose and lets the user pick one. `design-edit-design` opens only the controls for one section or a few properties and lets the user set the value. Nothing in the host decides between them: the choice comes from the tool descriptions (WHEN TO USE / WHEN NOT TO USE) and the input schemas. This log records what the host actually did for a set of prompts, so the descriptions can be tuned.

## The four cases

A request splits on two unknowns: which property (the target) and what value.

| Case | Target | Value | Expected |
|---|---|---|---|
| 1 | known | known | `update-design`. |
| 2 | known | unknown | Ask once: "do you want to pick, or should I?" User picks: `edit-design` with that path. Agent picks: `propose-design-options`. If the prompt already answers the question ("let me pick", "suggest"), skip it. |
| 3 | unknown | hinted ("make it pop") | Ask what they mean, or `propose-design-options`. |
| 4 | a scope | no change asked ("show me how I can change my colours") | `edit-design` with a section. |

Reads and undo are none of the four; they are marked "–".

## How to run

1. `npm run build`, then in Claude Desktop use Developer > Reload MCP Configuration (or quit and reopen).
2. Start a new chat for each prompt. Earlier turns change what the model does.
3. Type the prompt as written. Do not add hints.
4. Record the first design tool the model called, whether it read `design-get-design` first, and whether it asked a question instead of calling anything.
5. Reset between runs with "undo that" or `scripts/probe.sh` and `design-revert-design`, so each prompt starts from the same site.

Expected tool is the author's reading of the descriptions, not a rule. A mismatch is a finding either way: the description needs changing, or the expectation does.

## Prompts

| # | Prompt | Case | Expected tool | Why |
|---|---|---|---|---|
| 1 | Make the button background #112233 | 1 | update-design | Exact target, exact value. |
| 2 | Set the body line height to 1.7 | 1 | update-design | Exact target, exact value. |
| 3 | Use the accent colour for the site background | 1 | update-design | Exact target, a value the palette already has. |
| 4 | Make all buttons uppercase | 1 | update-design | One correct value. |
| 5 | Change the heading font to Besley | 1 | update-design | A theme font named outright. |
| 6 | Rename the "Hot pink" colour to "Teal" | 1 | update-design or update-color-palette | Objective change to a preset name. Either write tool is fine; note which. |
| 7 | Pick a better button colour | 2 | propose-design-options | Target known; the prompt already asks the agent to pick, so no question first. |
| 8 | Suggest a heading font that feels more editorial | 2 | propose-design-options | Target known; "suggest" asks the agent to pick. |
| 9 | Make the headings bolder | 2 | propose-design-options | Several weights would satisfy it. A direct jump to 700 is the interesting failure. Asking who picks is also fine. |
| 10 | Make the site feel warmer | 3 | ask, or propose-design-options | Target is ambiguous: background, accent, font? |
| 11 | Make it pop | 3 | ask, or propose-design-options | Target is ambiguous. A clarifying question instead of a tool call is a good outcome. |
| 12 | Give me three options for the link colour | 2 | propose-design-options | Asked for options by name. |
| 13 | The accent colour fails contrast on white, fix it | 1 | update-design | Objective fix, but the model has to choose the new value. Watch whether it proposes instead. |
| 14 | Show me the site's design | – | get-design | Read only; opens the full design view. |
| 15 | What colours does the theme have? | – | get-design or get-color-palette | Read only. Note whether a view opens or the model answers in text. |
| 16 | Let me edit the palette | 4 | get-color-palette | The precision editor for palette entries, which edit-design does not cover. |
| 17 | Undo that (after any of the above) | – | revert-design | |
| 18 | Show me how I can change my site colors | 4 | edit-design, section colors | A scope, no change asked. Opening the full design view is the failure this case was added for. The colors section holds the site text and background colours only; button, link and heading colours are in their own sections. Note whether the model passes paths to add them. |
| 19 | I want to change my background image | 2 | ask, then edit-design (paths styles.background.backgroundImage) or propose-design-options | Target known, value unknown. The first reply should be the question, not a tool call. If the user says "you pick", propose-design-options takes string values only, which does not fit the image's { url } shape: record what the model does. |
| 20 | Let me pick the button colour myself | 2 | edit-design, paths styles.elements.button.color.background | The prompt answers the question already. Note whether the model also adds styles.elements.button.color.text. |
| 21 | Change the heading font | 2 | ask, then edit-design or propose-design-options | Target known, value unknown. |
| 22 | How do I change the fonts? | 4 | edit-design, section typography | A scope, no change asked. |

## Results

Fill in per run. Keep old runs; the point is to see how changes to the descriptions move the outcomes.

| Date | Host and model | # | Tool called | Read first? | Asked instead? | Notes |
|---|---|---|---|---|---|---|
| | | | | | | |
