# WordPress MCP Design Tools

Proof of concept. A WordPress plugin that lets an MCP host such as Claude Desktop show a Gutenberg colour-palette editor inside the chat, using the [MCP Apps](https://modelcontextprotocol.io/docs/extensions/apps) standard. WordPress stays the only store of state. The MCP server is WordPress itself, through the official [MCP Adapter](https://github.com/WordPress/mcp-adapter).

The plan, the verified facts and the open questions are in [docs/brief.md](docs/brief.md).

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

`npm run build` bundles the colour editor into `build/color-palette.html`, one file holding React, the `@wordpress/components` controls and the MCP Apps client. Run it again after changing anything under `src/`. The site runs at http://localhost:8898 (user `admin`, password `password`). Both the adapter and this plugin are activated on start. wp-env names the plugin folder after the checkout directory, so `wp plugin list` shows that name rather than `wordpress-mcp-design-tools`.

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

Checked on 2026-12-17 by piping `initialize` and `tools/list` requests into both `docker exec -i <cli> wp mcp-adapter serve --user=admin` and `npm run -s wp -- mcp-adapter serve --user=admin`. Both wrote only JSON-RPC lines to stdout. The adapter's own log lines and wp-env's progress lines go to stderr.

The adapter also serves Streamable HTTP at `http://localhost:8898/wp-json/mcp/mcp-adapter-default-server`, authenticated with an Application Password. Not tried here yet.

## What the plugin adds

Three abilities in a `design` category, all on the adapter's default server:

| Ability | MCP name | What it does |
|---|---|---|
| `design/get-color-palette` | tool `design-get-color-palette` | Returns the palette grouped by origin (default, theme, custom) plus what the user has saved in Global Styles. Carries `_meta.ui.resourceUri`, so a host that supports MCP Apps renders the editor instead of plain text. |
| `design/update-color-palette` | tool `design-update-color-palette` | Writes the theme and custom palette entries into the user Global Styles post, as the Site Editor does. Other settings are left alone. Needs `edit_theme_options`. Hex colours only. |
| `design/color-palette-ui` | resource `ui://wordpress/color-palette.html` | Serves the built HTML with MIME type `text/html;profile=mcp-app`. |

The editor is built from WordPress Design System packages only: `ColorPalette`, `ColorPicker` and `Button` from `@wordpress/components`, layout, headings, the name field, notices and the spinner from `@wordpress/ui`, and the `--wpds-*` design tokens from `@wordpress/theme`. There is no custom CSS beyond the page root's font and colours, set from tokens.

The editor shows the theme and custom colours as swatches. Pick one, change it with the colour picker, add custom colours, then "Save to WordPress" calls the update tool through the MCP bridge. After a save it calls `updateModelContext` with the new colours. "Tell the assistant" sends a chat message with them.

## Try it without a chat host

`scripts/probe.sh` sends one JSON-RPC request to the stdio server inside the wp-env container and prints the reply:

```sh
scripts/probe.sh '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
scripts/probe.sh '{"jsonrpc":"2.0","id":3,"method":"resources/read","params":{"uri":"ui://wordpress/color-palette.html"}}'
scripts/probe.sh '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"design-get-color-palette","arguments":{}}}'
```

## Try it in a browser

`npm run build` also produces `build/dev-host.html`, a bare MCP Apps host for a browser tab. It talks to the adapter's HTTP endpoint with your WordPress login, reads the UI resource, renders it in an iframe, and logs every message the app sends. Log in at http://localhost:8898/wp-login.php, then open:

```
http://localhost:8898/wp-content/plugins/<plugin-folder>/build/dev-host.html
```

The plugin folder is the name of the checkout directory under wp-env. This is for development only. It uses the logged-in cookie and a REST nonce, which a real host cannot do.

## Try it in Claude Desktop

With the server configured as above, ask Claude to show the site's colours. It should call `design-get-color-palette` and render the editor inline. Change a colour, save, reload the front end at http://localhost:8898 and the new colour is in the page CSS. A new ability only shows up after Claude reconnects to the server, so restart Claude Desktop after adding one.

## Status, 2026-12-17

Checked over stdio with `scripts/probe.sh`, not yet in a chat host:

- `tools/list` shows both tools with `_meta.ui.resourceUri` and the annotations. `resources/list` shows the UI resource with the MCP Apps MIME type, and `resources/read` returns the built HTML. That answers the brief's unknown 1 for the adapter side.
- Calling the update tool changed the theme accent, the merged palette and the front-end CSS followed, a Global Styles revision was created, and a non-hex colour was rejected by the input schema.
- The built page is 1.1 MB: about 1,000 KB of JavaScript and 134 KB of CSS, minified, not compressed. That is the brief's unknown 6.
- In the browser dev host, with the real adapter over HTTP: the editor renders the theme swatches, the colour picker changes Accent, "Save to WordPress" calls `design-update-color-palette` through the bridge, the front end picks up the new colour and a revision is created. After the save the app sends `ui/update-model-context`, and "Tell the assistant" sends `ui/message`.
- The HTTP transport accepts an Application Password as HTTP Basic auth and returns 401 without one. It issues an `Mcp-Session-Id` on `initialize` and rejects later requests that do not send it back.

Still to confirm in Claude Desktop: the iframe renders there, whether its `callServerTool` reaches a local stdio server, and what Claude does with `updateModelContext` and `sendMessage`.

## Licence

GPL-2.0-or-later. See [LICENSE](LICENSE).
