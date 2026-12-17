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
npm run env:start
```

The site runs at http://localhost:8898 (user `admin`, password `password`). Both the adapter and this plugin are activated on start. wp-env names the plugin folder after the checkout directory, so `wp plugin list` shows that name rather than `wordpress-mcp-design-tools`.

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

## Licence

GPL-2.0-or-later. See [LICENSE](LICENSE).
