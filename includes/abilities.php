<?php
/**
 * Registers the design abilities and adds them to the MCP Adapter's default server.
 *
 * @package wordpress-mcp-design-tools
 */

namespace WP_MCP_Design_Tools;

defined( 'ABSPATH' ) || exit;

const UI_RESOURCE_URI  = 'ui://wordpress/color-palette.html';
const UI_RESOURCE_MIME = 'text/html;profile=mcp-app';

/**
 * MCP Apps hints for the UI resource. Inline only, so the host keeps the editor
 * inside the conversation instead of moving it to a side panel or full screen.
 */
function ui_resource_meta(): array {
	return array(
		'ui' => array(
			'availableDisplayModes' => array( 'inline' ),
			'prefersBorder'         => true,
		),
	);
}

/**
 * JSON Schema for one palette entry, shared by every ability.
 */
function color_schema(): array {
	return array(
		'type'                 => 'object',
		'properties'           => array(
			'slug'  => array(
				'type'      => 'string',
				'minLength' => 1,
				'maxLength' => 100,
			),
			'name'  => array(
				'type'      => 'string',
				'minLength' => 1,
				'maxLength' => 100,
			),
			'color' => array(
				'type'        => 'string',
				'description' => 'Hex colour, 3, 4, 6 or 8 digits.',
				'pattern'     => '^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$',
			),
		),
		'required'             => array( 'slug', 'name', 'color' ),
		'additionalProperties' => false,
	);
}

/**
 * JSON Schema for the palette grouped by origin, as wp_get_global_settings() returns it.
 */
function palette_schema(): array {
	$list = array(
		'type'  => 'array',
		'items' => color_schema(),
	);

	return array(
		'type'                 => 'object',
		'properties'           => array(
			'default' => $list,
			'theme'   => $list,
			'custom'  => $list,
		),
		'additionalProperties' => false,
	);
}

function register_category(): void {
	wp_register_ability_category(
		'design',
		array(
			'label'       => __( 'Design', 'wordpress-mcp-design-tools' ),
			'description' => __( 'Read and change the site design: colours, typography and spacing.', 'wordpress-mcp-design-tools' ),
		)
	);
}
add_action( 'wp_abilities_api_categories_init', __NAMESPACE__ . '\register_category' );

function register_abilities(): void {
	wp_register_ability(
		'design/get-color-palette',
		array(
			'label'                 => __( 'Get colour palette', 'wordpress-mcp-design-tools' ),
			'description'           => __( 'Returns the site colour palette grouped by origin (default, theme, custom), and the palette entries the user has saved in Global Styles. Shows an interactive colour editor when the host supports MCP Apps.', 'wordpress-mcp-design-tools' ),
			'category'              => 'design',
			'output_schema'         => array(
				'type'                 => 'object',
				'properties'           => array(
					'palette'        => palette_schema(),
					'user_overrides' => palette_schema(),
				),
				'required'             => array( 'palette', 'user_overrides' ),
				'additionalProperties' => false,
			),
			'execute_callback'      => __NAMESPACE__ . '\get_color_palette',
			'required_capabilities' => array( 'read' ),
			'meta'                  => array(
				'annotations' => array(
					'readonly'    => true,
					'destructive' => false,
					'idempotent'  => true,
				),
				'mcp'         => array(
					'_meta' => array(
						'ui' => array(
							'resourceUri' => UI_RESOURCE_URI,
						),
					),
				),
			),
		)
	);

	wp_register_ability(
		'design/update-color-palette',
		array(
			'label'                 => __( 'Update colour palette', 'wordpress-mcp-design-tools' ),
			'description'           => __( 'Saves theme and custom palette entries to the user Global Styles. Pass the full list for each origin you want to change; origins you leave out are untouched. Returns the merged palette after saving.', 'wordpress-mcp-design-tools' ),
			'category'              => 'design',
			'input_schema'          => array(
				'type'                 => 'object',
				'properties'           => array(
					'theme'  => array(
						'type'        => 'array',
						'description' => 'Theme palette with your changes applied. Keep every slug the theme defines.',
						'items'       => color_schema(),
					),
					'custom' => array(
						'type'        => 'array',
						'description' => 'User-defined palette entries. Pass an empty array to remove them all.',
						'items'       => color_schema(),
					),
				),
				'additionalProperties' => false,
			),
			'output_schema'         => array(
				'type'                 => 'object',
				'properties'           => array(
					'palette'        => palette_schema(),
					'user_overrides' => palette_schema(),
					'post_id'        => array( 'type' => 'integer' ),
				),
				'required'             => array( 'palette', 'user_overrides', 'post_id' ),
				'additionalProperties' => false,
			),
			'execute_callback'      => __NAMESPACE__ . '\update_color_palette',
			'required_capabilities' => array( 'edit_theme_options' ),
			'meta'                  => array(
				'annotations' => array(
					'readonly'    => false,
					'destructive' => false,
					'idempotent'  => true,
				),
			),
		)
	);

	wp_register_ability(
		'design/color-palette-ui',
		array(
			'label'                 => __( 'Colour palette editor', 'wordpress-mcp-design-tools' ),
			'description'           => __( 'The MCP Apps HTML page for the colour palette editor.', 'wordpress-mcp-design-tools' ),
			'category'              => 'design',
			'execute_callback'      => __NAMESPACE__ . '\color_palette_ui',
			'required_capabilities' => array( 'read' ),
			'meta'                  => array(
				'mcp' => array(
					'type'     => 'resource',
					'uri'      => UI_RESOURCE_URI,
					'mimeType' => UI_RESOURCE_MIME,
					'_meta'    => ui_resource_meta(),
				),
			),
		)
	);
}
add_action( 'wp_abilities_api_init', __NAMESPACE__ . '\register_abilities' );

function add_to_default_server( $config ) {
	if ( ! is_array( $config ) ) {
		return $config;
	}
	$config['tools']       = array_merge( $config['tools'] ?? array(), array( 'design/get-color-palette', 'design/update-color-palette' ) );
	$config['resources']   = array_merge( $config['resources'] ?? array(), array( 'design/color-palette-ui' ) );
	return $config;
}
add_filter( 'mcp_adapter_default_server_config', __NAMESPACE__ . '\add_to_default_server' );

/**
 * Keeps only slug, name and color, in that order, so output matches the schema.
 */
function normalize_palette( $palette ): array {
	$out = array(
		'default' => array(),
		'theme'   => array(),
		'custom'  => array(),
	);
	foreach ( array( 'default', 'theme', 'custom' ) as $origin ) {
		if ( ! isset( $palette[ $origin ] ) || ! is_array( $palette[ $origin ] ) ) {
			continue;
		}
		$out[ $origin ] = array_values(
			array_map(
				static fn( $c ) => array(
					'slug'  => (string) ( $c['slug'] ?? '' ),
					'name'  => (string) ( $c['name'] ?? '' ),
					'color' => (string) ( $c['color'] ?? '' ),
				),
				$palette[ $origin ]
			)
		);
	}
	return $out;
}

function user_palette_overrides(): array {
	$user = \WP_Theme_JSON_Resolver::get_user_data()->get_raw_data();
	return normalize_palette( $user['settings']['color']['palette'] ?? array() );
}

function get_color_palette(): array {
	return array(
		'palette'        => normalize_palette( wp_get_global_settings( array( 'color', 'palette' ) ) ),
		'user_overrides' => user_palette_overrides(),
	);
}

function update_color_palette( $input ) {
	$post_id = \WP_Theme_JSON_Resolver::get_user_global_styles_post_id();
	$post    = $post_id ? get_post( $post_id ) : null;
	if ( ! $post ) {
		return new \WP_Error( 'global_styles_post_missing', __( 'Could not find or create the Global Styles post for the active theme.', 'wordpress-mcp-design-tools' ) );
	}

	$config = json_decode( $post->post_content, true );
	if ( ! is_array( $config ) || empty( $config['isGlobalStylesUserThemeJSON'] ) ) {
		$config = array();
	}

	foreach ( array( 'theme', 'custom' ) as $origin ) {
		if ( ! array_key_exists( $origin, $input ) ) {
			continue;
		}
		$config['settings']['color']['palette'][ $origin ] = array_values(
			array_map(
				static fn( $c ) => array(
					'slug'  => sanitize_title( $c['slug'] ),
					'name'  => sanitize_text_field( $c['name'] ),
					'color' => strtolower( $c['color'] ),
				),
				$input[ $origin ]
			)
		);
	}

	$config['isGlobalStylesUserThemeJSON'] = true;
	$config['version']                     = \WP_Theme_JSON::LATEST_SCHEMA;

	$result = wp_update_post(
		wp_slash(
			array(
				'ID'           => $post_id,
				'post_content' => wp_json_encode( $config, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP ),
			)
		),
		true
	);
	if ( is_wp_error( $result ) ) {
		return $result;
	}

	\WP_Theme_JSON_Resolver::clean_cached_data();

	return get_color_palette() + array( 'post_id' => (int) $post_id );
}

function color_palette_ui() {
	$file = WP_MCP_DESIGN_TOOLS_DIR . 'build/color-palette.html';
	if ( ! is_readable( $file ) ) {
		return new \WP_Error( 'ui_not_built', __( 'The colour palette editor has not been built. Run `npm run build` in the plugin directory.', 'wordpress-mcp-design-tools' ) );
	}
	return array(
		array(
			'uri'      => UI_RESOURCE_URI,
			'mimeType' => UI_RESOURCE_MIME,
			'text'     => file_get_contents( $file ),
			'_meta'    => ui_resource_meta(),
		),
	);
}
