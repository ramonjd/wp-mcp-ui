# WordPress MCP Design Tools

Proof of concept. A WordPress plugin that lets an MCP host such as Claude Desktop read and change a site's design (Global Styles, in theme.json shape) through tools, and show Gutenberg design controls inside the chat using the [MCP Apps](https://modelcontextprotocol.io/docs/extensions/apps) standard. WordPress stays the only store of state. The MCP server is WordPress itself, through the official [MCP Adapter](https://github.com/WordPress/mcp-adapter).

Two questions drive it:

1. Can the same design controls serve a chat host and WordPress itself (the Style Book, a settings screen)? The controls in `src/controls/` take theme.json data as props and know nothing about MCP.
2. When should an agent act on its own, when should it show the user options, and when should it hand the user the one control for the job? The plugin offers a tool for each and leaves the choice to the tool descriptions. [docs/routing.md](docs/routing.md) is the log for that experiment.

The original plan and the first findings are in [docs/brief.md](docs/brief.md).

## Requirements

- Docker, for [wp-env](https://www.npmjs.com/package/@wordpress/env)
- Node 24.18 or newer (`.nvmrc` pins it)
- MCP Adapter 0.7.4. wp-env installs it for you from the release zip.

## Set up the local site

```sh
nvm use
npm install
npm run build
npm run env:start
```

`npm run build` bundles each view into one HTML file under `build/`, holding React, the WordPress Design System packages and the MCP Apps client. Run it again after changing anything under `src/`. The site runs at http://localhost:8898 (user `admin`, password `password`). Both the adapter and this plugin are activated on start. wp-env names the plugin folder after the checkout directory, so `wp plugin list` shows that name rather than `wordpress-mcp-design-tools`.

Run WP-CLI inside the site with `npm run wp -- <command>`, for example:

```sh
npm run wp -- plugin list
```

`npm run env:stop` stops the containers. `npm run env:destroy` removes them and the database.

## Connect Claude Desktop

Claude Desktop launches a local MCP server as a subprocess and talks JSON-RPC over stdin and stdout. The adapter provides that with `wp mcp-adapter serve`. Find the CLI container name, then add the server to Claude Desktop's config file (`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS):

```sh
docker ps --format '{{.Names}}' | grep cli
```

```json
{
  "mcpServers": {
    "wordpress": {
      "command": "docker",
      "args": ["exec", "-i", "<cli-container-name>", "wp", "mcp-adapter", "serve", "--user=admin"]
    }
  }
}
```

Only JSON-RPC goes to stdout; the adapter's log lines and wp-env's progress lines go to stderr. After changing an ability, use Developer > Reload MCP Configuration in Claude Desktop, or quit and reopen it.

The adapter also serves Streamable HTTP at `http://localhost:8898/wp-json/mcp/mcp-adapter-default-server`. It accepts an Application Password as HTTP Basic auth, returns 401 without one, issues an `Mcp-Session-Id` on `initialize` and rejects later requests that do not send it back. Claude Desktop cannot reach a localhost HTTP server, so the stdio route above is the one that works.

## What the plugin adds

Nine tools and four UI resources in a `design` category, all on the adapter's default server. Ability names use `/`; the adapter turns that into `-` for MCP names.

| Ability | What it does |
|---|---|
| `design/get-design` | Returns the merged design: presets by origin (colour palette, font families, font sizes, spacing sizes), root and element styles, and the user's own overrides. Opens the design view. |
| `design/update-design` | Applies a theme.json patch to the user Global Styles. Maps merge, lists replace, `null` removes an override. Its description says when to act directly and when to propose instead. |
| `design/propose-design-options` | Takes a theme.json path and two to four candidate values. Opens the picker view; saves nothing until the user applies one. |
| `design/edit-design` | Takes a scope: a `section` (colours, typography, headings, buttons, links, background), a list of theme.json `paths`, or `paths` with `together: true`. Opens the edit view with only those controls. Saves nothing itself. |
| `design/revert-design` | Restores the previous Global Styles revision. The restore is a revision too, so a second call redoes the change. |
| `design/list-media` | Returns the 20 most recent images in the media library. Read only. Needs `upload_files`. |
| `design/upload-media` | Takes a file name and base64 data and hands them to core's `/wp/v2/media` endpoint through `rest_do_request()`, so core checks the file type and size. Needs `upload_files`. The edit view calls it; the agent does not need to. |
| `design/get-color-palette` | Returns the palette by origin plus the user's saved entries. Opens the palette view. |
| `design/update-color-palette` | Replaces the theme and custom palette entries. Hex colours only. |
| `design/design-ui`, `design/design-picker-ui`, `design/color-palette-ui`, `design/edit-design-ui` | Serve the built views as `ui://wordpress/*.html` resources with MIME type `text/html;profile=mcp-app`, inline display, with a border. Each lists the site's uploads address in `csp.resourceDomains`, because the host blocks images from any address not listed. |

Writes go through core's `WP_Theme_JSON::remove_insecure_properties`, the sanitiser core's `wp_filter_global_styles_post` applies when a Global Styles post is saved, and need `edit_theme_options`. Every save creates a Global Styles revision.

## The views

Four MCP App views, built from WordPress Design System packages only: controls from `@wordpress/components`, layout, text, tabs, notices, radio and select from `@wordpress/ui`, and the `--wpds-*` tokens from `@wordpress/theme`.

- **Design** (`build/design.html`). Overview tab: a sample heading, paragraph, link and button rendered from the merged styles, then the palette, fonts, font sizes and spacing scale. Styles tab: site, headings (with a per-level selector), buttons and links, each property shown with its merged value, a "Changed from theme" badge and a Reset when the user has overridden it. Palette tab: the palette editor. Changes collect into one patch; "Save to WordPress" sends it to `design-update-design` and tells the model what changed. "Undo last save" calls `design-revert-design`.
- **Design options** (`build/design-picker.html`). The candidates as swatches and a radio list with rationale, the current value, and the sample rendered with the selected candidate applied. "Apply" saves through `design-update-design`; "Undo" reverts.
- **Colour palette** (`build/color-palette.html`). The precision editor: swatches, rename, colour picker, add custom colour. Saves through `design-update-color-palette`.
- **Edit** (`build/edit-design.html`). Only the controls in the scope `design-edit-design` was called with, grouped by section. The colours section gathers every colour, so a button colour shows there as "Buttons: background colour". With `together`, paths of the same kind share one control and one save writes the value to each. The background image control lists media library images and has an Upload button. Saves through `design-update-design`.

Fonts the theme loads from files do not load inside the iframe, so the sample and font list fall back to system fonts of the same class.

### Code layout

- `includes/abilities.php`: the abilities, the theme.json read and write helpers, the resource serving.
- `src/controls/`: React controls with no MCP knowledge. They take theme.json data and report changes as a patch; they never save.
  - `properties.json` lists every editable style: its theme.json path, label, kind of value and section. The PHP builds `edit-design`'s allowed sections and paths from the same file. Adding a style that uses an existing kind is one line here.
  - `ValueControl` picks a component by kind (colour, font family, font size, weight, length, number, letter case, underline, image).
  - `PropertyControls` shows the controls for a scope. Whatever hosts it passes the media list and an `onUpload` function, so a screen inside WordPress could use it with its own upload.
  - `theme-json.js` handles preset references (`var:preset|color|slug` and `var(--wp--preset--color--slug)`), the patch merge and inline styles from a theme.json node. `ElementStylesEditor`, `DesignSnapshot`, `OptionPicker` and `PaletteEditor` build on `ValueControl`.
- `src/mcp/`: the four views. `host.jsx` is the only file that talks to the MCP host.
- `scripts/build.mjs`: esbuild, one HTML file per view plus the dev host.

## Try it without a chat host

`scripts/probe.sh` sends one JSON-RPC request to the stdio server inside this checkout's wp-env container and prints the reply:

```sh
scripts/probe.sh '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
scripts/probe.sh '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"design-get-design","arguments":{}}}'
scripts/probe.sh '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"design-update-design","arguments":{"styles":{"elements":{"button":{"color":{"background":"#112233"}}}}}}}'
scripts/probe.sh '{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"design-revert-design","arguments":{}}}'
```

## Try it in a browser

`npm run build` also produces `build/dev-host.html`, a bare MCP Apps host for a browser tab. It talks to the adapter's HTTP endpoint with your WordPress login, reads the UI resource, renders it in an iframe, and logs every message the view sends. Log in at http://localhost:8898/wp-login.php, then open:

```
http://localhost:8898/wp-content/plugins/<plugin-folder>/build/dev-host.html?view=design
```

`view` is `design`, `picker`, `palette` or `edit`. The edit view opens with `{"section":"colors"}`; pass another scope as `&args=<JSON>`, for example `{"paths":["styles.color.background","styles.elements.button.color.background"],"together":true}`. The picker opens with sample options for the button background; pass your own as `&args=<JSON>` with the same shape as the tool's input. The plugin folder is the name of the checkout directory under wp-env. This is for development only. It uses the logged-in cookie and a REST nonce, which a real host cannot do.

## Try it in Claude Desktop

With the server configured as above, ask Claude to show the site's design. It should call `design-get-design` and render the design view in the conversation. Change something, save, reload the front end at http://localhost:8898 and the new value is in the page CSS. Then work through [docs/routing.md](docs/routing.md) and record what Claude does with each prompt.

## Status, 2026-12-22

- Checked over stdio: all six tools list with their `_meta` and annotations, the three resources list with the inline display meta, and `resources/read` returns the built HTML.
- Checked over stdio: `design-update-design` writes a button background and heading weight, the front-end CSS follows, a `null` removes the override, a wholly insecure value such as `url(javascript:alert(1))` is dropped, and `design-revert-design` restores the previous revision. A value with an injected second declaration (`red; background:url(...)`) passes, because core's sanitiser accepts a value when any part of it is safe. That is core behaviour, not the plugin's.
- Checked in headless Chrome through the dev host against the real adapter over HTTP: the design view renders all three tabs, the picker applies a candidate and undoes it, the palette view renders. No console errors.
- Checked over stdio: `design-edit-design` accepts a section, paths and `together`, and rejects an unknown path. `design-upload-media` adds a PNG, core refuses a `.php` file, and invalid base64 is refused.
- Checked in headless Chrome through the dev host: the edit view renders every section, a list of paths, `together`, and `together` with mixed kinds (which falls back to a control each). Saving the shared control writes both paths in one call. Upload adds the image, lists it first and selects it.
- Checked in Claude Desktop: the palette view renders inline and its save reaches WordPress through the local stdio server. The design view renders inline.
- Not yet checked in Claude Desktop: the edit view, media thumbnails after the `csp` change, and whether the view's file picker opens.
- Bundle sizes, minified and uncompressed: design 1,277 KB, picker 821 KB, palette 1,189 KB, edit 1,242 KB.
- Not yet done: the routing prompts in Claude Desktop.

## Licence

GPL-2.0-or-later. See [LICENSE](LICENSE).
