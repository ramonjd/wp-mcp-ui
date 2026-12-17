<?php
/**
 * Plugin Name:       WordPress MCP Design Tools
 * Plugin URI:        https://github.com/ramonjd/wp-mcp-ui
 * Description:       Shows Gutenberg design controls, starting with the colour palette, inside an MCP chat host through MCP Apps. Proof of concept.
 * Version:           0.1.0
 * Requires at least: 6.9
 * Requires PHP:      7.4
 * Requires Plugins:  mcp-adapter
 * Author:            Ramon
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       wordpress-mcp-design-tools
 *
 * @package wordpress-mcp-design-tools
 */

defined( 'ABSPATH' ) || exit;

define( 'WP_MCP_DESIGN_TOOLS_VERSION', '0.1.0' );
define( 'WP_MCP_DESIGN_TOOLS_DIR', plugin_dir_path( __FILE__ ) );

require_once WP_MCP_DESIGN_TOOLS_DIR . 'includes/abilities.php';
