#!/usr/bin/env sh
# Sends one JSON-RPC request to the adapter's stdio server inside the wp-env CLI
# container, after the MCP handshake, and prints the response line.
# Usage: scripts/probe.sh '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
set -eu
CLI=$(docker ps --format '{{.Names}}' | grep -- "-cli-1" | grep -v tests | head -n 1)
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"probe","version":"0"}}}' \
  '{"jsonrpc":"2.0","method":"notifications/initialized"}' \
  "$1" \
  | docker exec -i "$CLI" wp mcp-adapter serve --user="${WP_USER:-admin}" 2>/dev/null | tail -n 1
