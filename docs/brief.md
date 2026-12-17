# Brief: WordPress MCP Design Tools (proof of concept)

Status as of 2026-12-17. Feasibility discovery is done. Nothing has been built. This brief replaces the original "Interactive WordPress interfaces for AI agents using MCP Apps" document for the implementation phase and records what was verified, what was decided and what is still unknown.

## Goal

A standalone WordPress plugin, working name `wordpress-mcp-design-tools`, that lets an external agent (Claude first, ChatGPT later) show a Gutenberg colour-palette editor inside the chat using the MCP Apps standard. The user picks colours with real controls, previews them, saves to WordPress, and the agent continues with the updated palette. WordPress stays the only store of state. The MCP server is WordPress itself through the official MCP Adapter.

Success for the POC: connect Claude Desktop to a local WordPress, ask to edit the site colours, get an interactive colour editor in the conversation, change a colour, save it to WordPress without typing a hex value, and have the agent aware of the new palette afterwards.

## Decisions taken

- **Separate plugin in its own repository.** Not a Gutenberg branch, not wordpress-develop. Gutenberg's build renames PHP and ships its own zip, and the POC needs no core change. If the POC shows WordPress should own a UI-resource concept, that becomes a Trac ticket later.
- **Published `@wordpress/*` packages from npm,** not the monorepo. The UI is a single self-contained HTML string, so the bundle is one file.
- **wp-env as the local site.** It ships WP-CLI in the container, can mount the adapter from `WordPress/mcp-adapter#trunk` or a zip URL alongside the plugin directory, and travels with the repo. Pick a non-default port.
- **MCP Adapter 0.7.4 is required.** It is the MCP server, the protocol handler and both transports. Core ships the Abilities API but no MCP endpoint. Writing our own server is the separate backend the original brief says to avoid.
- **No custom server class and no new registration layer for the POC.** The default server accepts extra abilities as individual tools through a filter. The UI association lives in ability meta, which the adapter already passes through.
- **Claude Desktop over stdio is the first host.** ChatGPT is read-only until the adapter has OAuth.

## What is verified

Sources: MCP Adapter 0.7.4 source (commit c1eff3f, 2026-12-16), core `WP_Ability` in WordPress 7.2, the MCP Apps specification 2026-01-26, Claude's connector documentation, OpenAI's Apps SDK documentation, and the WordPress abilities tracking issue.

**MCP Adapter 0.7.4**

- Requires WordPress 6.9 and PHP 7.4, tested up to 7.2.
- The default server exposes three generic tools (`mcp-adapter-discover-abilities`, `mcp-adapter-get-ability-info`, `mcp-adapter-execute-ability`). Any ability added to its `tools` array through the `mcp_adapter_default_server_config` filter becomes its own MCP tool. A custom server is created with `McpAdapter::create_server()` on the `mcp_adapter_init` action and takes arrays of ability names for tools, resources and prompts.
- Tool `_meta` is copied verbatim from the ability's `meta.mcp._meta` (`includes/Domain/Tools/RegisterAbilityAsMcpTool.php:160`). So `meta.mcp._meta.ui.resourceUri` produces the spec's exact `_meta.ui.resourceUri` with no upstream change.
- Resources are ability-backed only. An ability with `meta.mcp.type = 'resource'`, `meta.mcp.uri` and `meta.mcp.mimeType` is listed as a resource, and the values are carried as given. The v0.6.0 release note says `text/html;profile=mcp-app` is emitted exactly as declared.
- `resources/read` calls the ability's `execute()` with no input (`includes/Domain/Resources/McpResource.php`). Core's `WP_Ability::validate_input()` accepts a null input only when the ability declares no `input_schema`. The UI resource ability must therefore have no input schema.
- The read handler keeps per-item `_meta` on resource contents, and its comment says MCP Apps relies on this for CSP hints under `_meta.ui` (`includes/Handlers/Resources/ResourcesHandler.php`).
- Tool results include `structuredContent` for array results (`includes/Handlers/Tools/ToolsHandler.php`).
- The `initialize` response declares only prompts, resources and tools, never the `io.modelcontextprotocol/ui` extension. The `mcp_adapter_initialize_response` filter can add it if a host turns out to need it.
- Transports: `wp mcp-adapter serve [--server=<id>] [--user=<id|login|email>]` over stdio, and Streamable HTTP at `/wp-json/mcp/mcp-adapter-default-server` (POST only, no SSE). HTTP auth is any logged-in user with the `read` capability, Application Passwords documented. OAuth 2.1 is open PR #437, not shipped.
- Protocol versions `2025-11-25` and `2026-07-28`; older clients are served through the `2025-11-25` schema.
- Ability meta the adapter reads: `public`, `mcp.public`, `mcp.type`, `mcp.uri`, `mcp.mimeType`, `mcp.size`, `mcp.icons`, `mcp._meta`, `annotations` (readonly, destructive, idempotent, open_world), `show_in_rest` on 6.9 and 7.0.
- Known open issue #261 reports `resources/read` failing on ability-backed resources. Its current state was not checked. Step 3 tests this directly.

**WordPress core (7.2)**

- `wp_register_ability()` on `wp_abilities_api_init`, category registered first on `wp_abilities_api_categories_init`. Args: `label`, `description`, `category`, `input_schema`, `output_schema`, `execute_callback`, `permission_callback` or `required_capabilities` (7.2), `meta`.
- Merged palette: `wp_get_global_settings( array( 'color', 'palette' ) )`. User-level Global Styles post: `WP_Theme_JSON_Resolver::get_user_data_from_wp_global_styles( $theme, true )`, which carries revisions. REST controllers exist for global styles and their revisions.
- No shipped, slated or proposed core ability touches global styles, theme.json or colours. The 7.3 slate is content, settings, users, terms, media and comments. The `design/*` abilities are new ground.

**MCP Apps standard (stable 2026-01-26)**

- Tool declares `_meta.ui.resourceUri`. Resource URI must use `ui://`. MIME type must be `text/html;profile=mcp-app`. Served through `resources/list` and `resources/read`.
- Client SDK `@modelcontextprotocol/ext-apps` (latest 2.2.0), class `App`, with `ontoolinput`, `ontoolresult`, `callServerTool()`, `updateModelContext()`, `sendMessage()`.
- `_meta.ui.visibility: ["app"]` hides a tool from the model and lets only the embedded UI call it.
- Default CSP when none is declared: `default-src 'none'`, `connect-src 'none'`. The iframe cannot call the WordPress REST API. All network goes through the MCP bridge, which is what the original brief wanted for credentials.
- ChatGPT implements the same standard and adds `openai/*` aliases.

**Claude hosts**

- MCP Apps render on claude.ai, Claude Desktop, mobile and Cowork. Claude Desktop runs local stdio servers from its config file and renders inline apps from them. Its docs say "Claude doesn't call the tools of a view from a local server" and that app tools, entry points and embedded sites need a remote connector. Whether the iframe's own `callServerTool()` reaches a local stdio server is undocumented.
- Custom connectors accept OAuth, a static header credential (API key or bearer token), or no auth. Machine-to-machine OAuth is not supported.
- `sendMessage` requires the user's agreement and is capped at 8,000 characters. `updateModelContext` is not mentioned anywhere in Claude's MCP Apps docs.
- `_meta.ui.domain` is optional and only needed if the app runs its own OAuth flow.

**ChatGPT**

- Remote servers only, through a public HTTPS endpoint or its Secure MCP Tunnel for development. Per-tool auth is `noauth` or `oauth2`. API keys and client-credentials grants are rejected. Writes are blocked until the adapter ships OAuth.

**Gutenberg reuse**

- `@wordpress/components` publicly exports `ColorPalette`, `ColorPicker`, `ColorIndicator`, `RangeControl`, `FontSizePicker`, `SelectControl`. `UnitControl` is still `__experimentalUnitControl`.
- `@wordpress/global-styles-ui` is unusable in the iframe. Thirteen of its source files unlock private APIs and it needs `core-data` talking to REST, which the sandbox forbids.

## Compatibility matrix

| Host | Renders MCP Apps | Local stdio | Remote auth | POC role |
|---|---|---|---|---|
| Claude Desktop | Yes | Renders inline; view-to-server calls undocumented | OAuth, static header, none | First target |
| claude.ai web | Yes | No, tunnel needed | Same | Second |
| ChatGPT | Yes, plus `openai/*` aliases | Dev only via Secure MCP Tunnel | `noauth` or `oauth2` only | Read-only until adapter OAuth |
| Codex | Tools yes, UI unconfirmed | Yes | n/a | Tools only |
| VS Code Insiders, Goose | Yes | Yes | n/a | Cheap UI testing without a tunnel |

## Architecture

One plugin, one ability category, three abilities, all added to the default server through `mcp_adapter_default_server_config`.

- `design/get-color-palette`: read-only tool returning the merged palette and the user-level overrides.
- `design/update-color-palette`: writes only `settings.color.palette.custom` into the user Global Styles post, leaving every other setting untouched. Capability `edit_theme_options`.
- `design/color-palette-ui`: resource with URI `ui://wordpress/color-palette.html`, MIME type `text/html;profile=mcp-app`, no input schema, returning one text content item holding the single-file bundle. Carries `_meta.ui` for CSP if needed.
- The edit tool carries `meta.mcp._meta.ui.resourceUri` pointing at the resource.
- The bundle is React, `ColorPalette` and `ColorPicker` from `@wordpress/components`, and the ext-apps `App` class. It reads the palette from `ontoolresult`, previews locally, and saves with `callServerTool('design/update-color-palette')`.

## Open unknowns, and which step settles each

1. Does the adapter's `resources/read` serve a `ui://` text/html resource end to end, given issue #261? Step 3.
2. Does Claude Desktop need pure JSON-RPC on stdout, and does `wp-env run cli` pollute it? Likely answer is `docker exec -i <cli-container> wp mcp-adapter serve --user=admin`, or an HTTP bridge with an Application Password. Step 1.
3. Does the iframe's `callServerTool()` reach a local stdio server in Claude Desktop? Step 5. Fallback is a tunnel plus a custom connector.
4. Can Claude's static header credential carry an `Authorization: Basic` Application Password, or does the plugin need a bearer-to-application-password shim? Step 5b.
5. What does Claude do with `updateModelContext` and `sendMessage` after a save? Step 6.
6. Single-file bundle size of `ColorPalette` plus `ColorPicker`. Step 4.

## Step plan

Each step ends in something a real agent can be seen doing.

1. **Connect with no code.** wp-env up with the adapter mounted. Register the server in Claude Desktop. Demo: Claude names the site through a WordPress tool. Settles unknown 2.
2. **Read-only palette tool.** Plugin skeleton, ability category, `design/get-color-palette` added to the default server. Demo: Claude lists the site's colours. This is the original brief's Phase 1.
3. **Static HTML app.** Resource ability plus a tool with `_meta.ui.resourceUri`. A few swatches drawn from the tool result, no React. Demo: an iframe with the palette inside the chat. Settles unknown 1.
4. **Real Gutenberg controls.** Single-file bundle of `ColorPalette`, `ColorPicker` and the `App` class. Measure it. Demo: pick a colour, swatches update locally. Settles unknown 6.
5. **Save to WordPress.** `design/update-color-palette`, called from the iframe. Demo: save, reload the front end, a Global Styles revision exists. Settles unknowns 3 and 4. 5b is the tunnel path if stdio cannot carry the call.
6. **Agent awareness.** Try `sendMessage` and `updateModelContext`, record what Claude does. Demo: ask Claude to use the new accent without naming a hex value. Settles unknown 5.
7. **Second host.** ChatGPT read-only through its Secure MCP Tunnel. Optional.

## Local environment facts

- Node for the Gutenberg repo is now 24.18 or newer; the shell default is 22.12. The plugin repo should pin its own `.nvmrc`.
- Other wp-env instances on this Mac use the default ports and 8892 to 8893. Choose a different port.
- Studio site `~/Studio/jam-hot` is WordPress 7.2 with no adapter. Not needed if wp-env is the site.
- Claude Desktop installation on this Mac is unconfirmed.

## Deliverables carried over from the original brief

Feasibility assessment (this document), compatibility matrix (above), recommended architecture with trade-offs (above), the working plugin, install and connection instructions in the repo README, a recorded demo of colour selection and persistence, a list of upstream limitations and contributions, and recommendations for extending to other controls.

Upstream items already identified: the adapter does not declare the MCP Apps extension in `initialize`; resources cannot take input; OAuth is PR #437; no core design abilities exist; `@wordpress/global-styles-ui` depends on private APIs and REST.

## References read

- https://github.com/WordPress/mcp-adapter (docs/guides/default-server.md, cli-usage.md, creating-abilities.md, releases, PRs #132, #263, #437, #493, issue #261)
- https://github.com/modelcontextprotocol/ext-apps and specification/2026-01-26/apps.mdx
- https://blog.modelcontextprotocol.io/posts/2026-01-26-mcp-apps/
- https://modelcontextprotocol.io/docs/extensions/apps and /extensions/client-matrix
- https://claude.com/docs/connectors/building/mcp-apps/getting-started, app-tools, send-messages, troubleshooting, testing, authentication
- https://support.claude.com/en/articles/13454812-use-interactive-connectors-in-claude
- https://developers.openai.com/apps-sdk/mcp-apps-in-chatgpt/, /plugins/build/auth, /plugins/deploy/connect-chatgpt
- https://github.com/WordPress/abilities/issues/17 (core abilities tracking)
- https://make.wordpress.org/ai/2026/12/11/ai-contributor-weekly-summary-9-december-2026/
- https://make.wordpress.org/ai/2026/10/28/wordpress-for-the-agentic-web/
