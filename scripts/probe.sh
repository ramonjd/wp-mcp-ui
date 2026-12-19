#!/usr/bin/env sh
# Sends one JSON-RPC request to the adapter's stdio server inside this checkout's
# wp-env CLI container, after the MCP handshake, and prints the response line.
# Usage: scripts/probe.sh '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
set -eu
cd "$(dirname "$0")/.."
# wp-env names containers wp-env-<dir>-<first 8 of md5 of the config path>-<service>-1.
CONFIG="$PWD/.wp-env.json"
HASH=$(printf '%s' "$CONFIG" | { md5 2>/dev/null || md5sum; } | cut -c1-8)
CLI="wp-env-$(basename "$PWD")-${HASH}-cli-1"
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"probe","version":"0"}}}' \
  '{"jsonrpc":"2.0","method":"notifications/initialized"}' \
  "$1" \
  | docker exec -i "$CLI" wp mcp-adapter serve --user="${WP_USER:-admin}" 2>/dev/null | tail -n 1
