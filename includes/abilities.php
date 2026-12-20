<?php
/**
 * Registers the design abilities and adds them to the MCP Adapter's default server.
 *
 * The data model is theme.json. Tools read and write the merged global styles
 * through WP_Theme_JSON_Resolver, and patches are theme.json fragments, so any
 * setting or style the editor can change is reachable without a new tool.
 *
 * @package wordpress-mcp-design-tools
 */

namespace WP_MCP_Design_Tools;

defined( 'ABSPATH' ) || exit;

const UI_MIME = 'text/html;profile=mcp-app';

const UI_RESOURCES = array(
	'design/design-ui'        => array(
		'uri'   => 'ui://wordpress/design.html',
		'file'  => 'design.html',
		'label' => 'Design editor',
	),
	'design/design-picker-ui' => array(
		'uri'   => 'ui://wordpress/design-picker.html',
		'file'  => 'design-picker.html',
		'label' => 'Design option picker',
	),
	'design/color-palette-ui' => array(
		'uri'   => 'ui://wordpress/color-palette.html',
		'file'  => 'color-palette.html',
		'label' => 'Colour palette editor',
	),
	'design/edit-design-ui'   => array(
		'uri'   => 'ui://wordpress/edit-design.html',
		'file'  => 'edit-design.html',
		'label' => 'Design property editor',
	),
);

/**
 * The paths design/edit-design can open, each with its section.
 * src/controls/properties.js holds the same list with labels and control kinds; change both together.
 */
const PROPERTIES = array(
	'styles.color.text'                                  => 'colors',
	'styles.color.background'                            => 'colors',
	'styles.typography.fontFamily'                       => 'typography',
	'styles.typography.fontSize'                         => 'typography',
	'styles.typography.fontWeight'                       => 'typography',
	'styles.typography.lineHeight'                       => 'typography',
	'styles.typography.letterSpacing'                    => 'typography',
	'styles.typography.textTransform'                    => 'typography',
	'styles.elements.heading.color.text'                 => 'headings',
	'styles.elements.heading.typography.fontFamily'      => 'headings',
	'styles.elements.heading.typography.fontSize'        => 'headings',
	'styles.elements.heading.typography.fontWeight'      => 'headings',
	'styles.elements.heading.typography.lineHeight'      => 'headings',
	'styles.elements.heading.typography.letterSpacing'   => 'headings',
	'styles.elements.heading.typography.textTransform'   => 'headings',
	'styles.elements.button.color.text'                  => 'buttons',
	'styles.elements.button.color.background'            => 'buttons',
	'styles.elements.button.typography.fontFamily'       => 'buttons',
	'styles.elements.button.typography.fontSize'         => 'buttons',
	'styles.elements.button.typography.fontWeight'       => 'buttons',
	'styles.elements.button.typography.letterSpacing'    => 'buttons',
	'styles.elements.button.typography.textTransform'    => 'buttons',
	'styles.elements.button.border.radius'               => 'buttons',
	'styles.elements.link.color.text'                    => 'links',
	'styles.elements.link.typography.textDecoration'     => 'links',
	'styles.background.backgroundImage'                  => 'background',
);

/**
 * MCP Apps hints shared by every UI resource. Inline only keeps the view in
 * the conversation instead of a side panel. Hosts block images from any origin
 * not listed in resourceDomains, so the uploads origin is listed for media thumbnails.
 */
function ui_meta(): array {
	$uploads = wp_parse_url( wp_get_upload_dir()['baseurl'] );
	$origin  = $uploads['scheme'] . '://' . $uploads['host'] . ( isset( $uploads['port'] ) ? ':' . $uploads['port'] : '' );
	return array(
		'ui' => array(
			'availableDisplayModes' => array( 'inline' ),
			'prefersBorder'         => true,
			'csp'                   => array( 'resourceDomains' => array( $origin ) ),
		),
	);
}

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

/**
 * Output shape shared by get-design, update-design and revert-design.
 */
function design_schema(): array {
	return array(
		'type'                 => 'object',
		'properties'           => array(
			'settings' => array(
				'type'        => 'object',
				'description' => 'Presets keyed by origin (default, theme, custom): color.palette, typography.fontFamilies, typography.fontSizes, spacing.spacingSizes.',
			),
			'styles'   => array(
				'type'        => 'object',
				'description' => 'Merged theme.json styles: root color, typography and spacing, plus styles.elements (button, link, heading, h1 to h6, caption).',
			),
			'user'     => array(
				'type'        => 'object',
				'description' => 'The raw user overrides saved in Global Styles, in theme.json shape. Empty when nothing has been changed from the theme.',
			),
		),
		'required'             => array( 'settings', 'styles', 'user' ),
		'additionalProperties' => false,
	);
}

function register_category(): void {
	wp_register_ability_category(
		'design',
		array(
			'label'       => __( 'Design', 'wordpress-mcp-design-tools' ),
			'description' => __( 'Read and change the site design through Global Styles: colours, typography, spacing and element styles.', 'wordpress-mcp-design-tools' ),
		)
	);
}
add_action( 'wp_abilities_api_categories_init', __NAMESPACE__ . '\register_category' );

function register_abilities(): void {
	wp_register_ability(
		'design/get-design',
		array(
			'label'                 => __( 'Get design', 'wordpress-mcp-design-tools' ),
			'description'           => __(
				'Returns the site design as theme.json data: colour, font family, font size and spacing presets, the root styles, and the element styles (button, link, heading, h1 to h6, caption). Also returns the user overrides saved in Global Styles. WHEN TO USE: the user wants to see the whole design ("show me the design of my site", "what does my site look like?"), or you need the current values before you change or propose something. In hosts that support MCP Apps it shows the full design view: an overview, every style and the palette. WHEN NOT TO USE: the user wants to change one area or property themselves, or asks how to change it ("show me how I can change my colours", "let me pick the button colour"). Call design/edit-design instead, so only those controls open.',
				'wordpress-mcp-design-tools'
			),
			'category'              => 'design',
			'output_schema'         => design_schema(),
			'execute_callback'      => __NAMESPACE__ . '\get_design',
			'required_capabilities' => array( 'read' ),
			'meta'                  => array(
				'annotations' => array(
					'readonly'    => true,
					'destructive' => false,
					'idempotent'  => true,
				),
				'mcp'         => array(
					'_meta' => array( 'ui' => array( 'resourceUri' => UI_RESOURCES['design/design-ui']['uri'] ) ),
				),
			),
		)
	);

	$edit_output                        = design_schema();
	$edit_output['properties']['scope'] = array(
		'type'        => 'object',
		'description' => 'The section, paths and together flag the editor was opened with.',
	);
	$edit_output['required'][]          = 'scope';

	wp_register_ability(
		'design/edit-design',
		array(
			'label'                 => __( 'Edit design', 'wordpress-mcp-design-tools' ),
			'description'           => __(
				'Shows the user an inline editor with only the design controls they asked about, so they can set the values themselves. Changes nothing on its own; the user saves from the editor. WHEN TO USE: the user wants to change something themselves ("let me pick the button colour", "I want to choose the background image"), or asks how to change an area without asking for a change ("show me how I can change my site colours"). Also when you asked whether they want to choose or have you choose, and they want to choose. Pass section for an area (colours, typography, headings, buttons, links, background; colours includes every colour on the site) and paths for the properties they named. When they want one value for several properties ("I want the background and the buttons in the same colour, and I will pick it"), pass those paths with together: true to show a single control. WHEN NOT TO USE: the user gave the exact value (call design/update-design), wants you to choose (call design/propose-design-options), or wants to see the whole design (call design/get-design). Returns the same design data as design/get-design plus the scope it was opened with.',
				'wordpress-mcp-design-tools'
			),
			'category'              => 'design',
			'input_schema'          => array(
				'type'                 => 'object',
				'properties'           => array(
					'section' => array(
						'type'        => 'string',
						'description' => 'Open every control in this section.',
						'enum'        => array_values( array_unique( PROPERTIES ) ),
					),
					'paths'   => array(
						'type'        => 'array',
						'description' => 'Open exactly these controls, as theme.json dot paths.',
						'minItems'    => 1,
						'uniqueItems' => true,
						'items'       => array(
							'type' => 'string',
							'enum' => array_keys( PROPERTIES ),
						),
					),
					'together' => array(
						'type'        => 'boolean',
						'description' => 'Show one control for all the paths and write its value to each of them, for example one colour for the site background and the button background. The paths must take the same kind of value.',
					),
				),
				'additionalProperties' => false,
			),
			'output_schema'         => $edit_output,
			'execute_callback'      => __NAMESPACE__ . '\edit_design',
			'required_capabilities' => array( 'edit_theme_options' ),
			'meta'                  => array(
				'annotations' => array(
					'readonly'    => true,
					'destructive' => false,
					'idempotent'  => true,
				),
				'mcp'         => array(
					'_meta' => array( 'ui' => array( 'resourceUri' => UI_RESOURCES['design/edit-design-ui']['uri'] ) ),
				),
			),
		)
	);

	wp_register_ability(
		'design/update-design',
		array(
			'label'                 => __( 'Update design', 'wordpress-mcp-design-tools' ),
			'description'           => __(
				'Applies a theme.json patch to the user Global Styles and returns the updated design. WHEN TO USE: the user named the exact target and the exact value ("make the button background #112233", "set body line height to 1.7"), or asked for an objective fix with one correct answer (a typo in a colour name, contrast below a stated ratio). WHEN NOT TO USE: the request is a matter of taste ("a nicer accent", "a friendlier font", "modernise the headings"), the target is ambiguous, or several values would satisfy it. For those call design/propose-design-options instead and let the user choose. If the user names a property but no value ("change my background image", "change the button colour"), call nothing yet: ask once whether they want to choose it themselves or have you choose. They choose: call design/edit-design with that path. You choose: call design/propose-design-options. Every save creates a Global Styles revision; design/revert-design undoes the last one. Patch shape: { "styles": { "elements": { "button": { "color": { "background": "#112233" } } } } }. Preset references are written as var:preset|color|slug, var:preset|font-family|slug, var:preset|font-size|slug or var:preset|spacing|slug. A null value removes the user override and falls back to the theme.',
				'wordpress-mcp-design-tools'
			),
			'category'              => 'design',
			'input_schema'          => array(
				'type'                 => 'object',
				'properties'           => array(
					'styles'   => array(
						'type'        => 'object',
						'description' => 'theme.json styles fragment. Top-level keys: color, typography, spacing, border, elements.',
					),
					'settings' => array(
						'type'        => 'object',
						'description' => 'theme.json settings fragment. Preset lists (color.palette.custom, typography.fontSizes.custom) replace the whole list.',
					),
				),
				'additionalProperties' => false,
			),
			'output_schema'         => design_schema(),
			'execute_callback'      => __NAMESPACE__ . '\update_design',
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
		'design/propose-design-options',
		array(
			'label'                 => __( 'Propose design options', 'wordpress-mcp-design-tools' ),
			'description'           => __(
				'Shows the user two to four candidate values for one design property as an inline picker with a live preview, and saves the one they choose. Changes nothing until the user picks. WHEN TO USE: the request is subjective or creative ("pick a better brand colour", "suggest a heading font", "warmer background"), the target is ambiguous ("make it pop"), or the change affects the whole site at once. Also when the user named a property but no value and, asked whether they want to choose or have you choose, said you choose. Ask that question before calling anything; if they want to choose, call design/edit-design instead. WHEN NOT TO USE: the user already gave the exact value, or the fix is objective. Then call design/update-design directly. The path is a dot path into theme.json, for example styles.color.background, styles.elements.button.color.background, styles.typography.fontFamily, styles.elements.heading.typography.fontSize. Values use the same forms as design/update-design.',
				'wordpress-mcp-design-tools'
			),
			'category'              => 'design',
			'input_schema'          => array(
				'type'                 => 'object',
				'properties'           => array(
					'path'    => array(
						'type'        => 'string',
						'description' => 'Dot path of the property, starting with styles. or settings.',
						'pattern'     => '^(styles|settings)(\\.[A-Za-z0-9_:-]+)+$',
					),
					'label'   => array(
						'type'        => 'string',
						'description' => 'What is being chosen, in plain words, for example "Button background".',
						'minLength'   => 1,
						'maxLength'   => 80,
					),
					'options' => array(
						'type'     => 'array',
						'minItems' => 2,
						'maxItems' => 4,
						'items'    => array(
							'type'                 => 'object',
							'properties'           => array(
								'label'     => array(
									'type'      => 'string',
									'minLength' => 1,
									'maxLength' => 60,
								),
								'value'     => array(
									'type'        => 'string',
									'description' => 'A theme.json value for the path: a hex colour, a preset reference, a CSS length, a font family name.',
									'minLength'   => 1,
									'maxLength'   => 200,
								),
								'rationale' => array(
									'type'        => 'string',
									'description' => 'One sentence on why this option fits.',
									'maxLength'   => 200,
								),
							),
							'required'             => array( 'label', 'value' ),
							'additionalProperties' => false,
						),
					),
				),
				'required'             => array( 'path', 'label', 'options' ),
				'additionalProperties' => false,
			),
			'output_schema'         => array(
				'type'                 => 'object',
				'properties'           => array(
					'path'     => array( 'type' => 'string' ),
					'label'    => array( 'type' => 'string' ),
					'options'  => array( 'type' => 'array' ),
					'current'  => array(
						'type'        => array( 'string', 'object', 'null' ),
						'description' => 'The current value at the path, if any.',
					),
					'settings' => array( 'type' => 'object' ),
					'styles'   => array(
						'type'        => 'object',
						'description' => 'Merged theme.json styles, so the picker can preview each option in place.',
					),
				),
				'required'             => array( 'path', 'label', 'options', 'settings', 'styles' ),
				'additionalProperties' => false,
			),
			'execute_callback'      => __NAMESPACE__ . '\propose_design_options',
			'required_capabilities' => array( 'edit_theme_options' ),
			'meta'                  => array(
				'annotations' => array(
					'readonly'    => true,
					'destructive' => false,
					'idempotent'  => true,
				),
				'mcp'         => array(
					'_meta' => array( 'ui' => array( 'resourceUri' => UI_RESOURCES['design/design-picker-ui']['uri'] ) ),
				),
			),
		)
	);

	wp_register_ability(
		'design/revert-design',
		array(
			'label'                 => __( 'Revert design', 'wordpress-mcp-design-tools' ),
			'description'           => __(
				'Restores the previous Global Styles revision, undoing the last saved design change, and returns the design after the restore. Use when the user wants the last change undone. The restore is saved as a revision itself, so calling it a second time redoes the change.',
				'wordpress-mcp-design-tools'
			),
			'category'              => 'design',
			'output_schema'         => design_schema(),
			'execute_callback'      => __NAMESPACE__ . '\revert_design',
			'required_capabilities' => array( 'edit_theme_options' ),
			'meta'                  => array(
				'annotations' => array(
					'readonly'    => false,
					'destructive' => false,
					'idempotent'  => false,
				),
			),
		)
	);

	wp_register_ability(
		'design/list-media',
		array(
			'label'                 => __( 'List media images', 'wordpress-mcp-design-tools' ),
			'description'           => __( 'Returns the 20 most recent images in the media library with their id, URL, alt text and title. Read only. Use it to find an image URL for a design value such as styles.background.backgroundImage.', 'wordpress-mcp-design-tools' ),
			'category'              => 'design',
			'output_schema'         => array(
				'type'                 => 'object',
				'properties'           => array(
					'images' => array(
						'type'  => 'array',
						'items' => array(
							'type'       => 'object',
							'properties' => array(
								'id'    => array( 'type' => 'integer' ),
								'url'   => array( 'type' => 'string' ),
								'alt'   => array( 'type' => 'string' ),
								'title' => array( 'type' => 'string' ),
							),
						),
					),
				),
				'required'             => array( 'images' ),
				'additionalProperties' => false,
			),
			'execute_callback'      => __NAMESPACE__ . '\list_media',
			'required_capabilities' => array( 'upload_files' ),
			'meta'                  => array(
				'annotations' => array(
					'readonly'    => true,
					'destructive' => false,
					'idempotent'  => true,
				),
			),
		)
	);

	wp_register_ability(
		'design/upload-media',
		array(
			'label'                 => __( 'Upload an image', 'wordpress-mcp-design-tools' ),
			'description'           => __( 'Adds an image file to the media library and returns it in the same shape as design/list-media. Called by the editor view when the user uploads a file; you do not need to call it yourself.', 'wordpress-mcp-design-tools' ),
			'category'              => 'design',
			'input_schema'          => array(
				'type'                 => 'object',
				'properties'           => array(
					'filename' => array(
						'type'      => 'string',
						'minLength' => 1,
					),
					'data'     => array(
						'type'        => 'string',
						'description' => 'The file contents, base64 encoded.',
						'minLength'   => 1,
					),
					'alt'      => array( 'type' => 'string' ),
				),
				'required'             => array( 'filename', 'data' ),
				'additionalProperties' => false,
			),
			'output_schema'         => array(
				'type'       => 'object',
				'properties' => array(
					'id'    => array( 'type' => 'integer' ),
					'url'   => array( 'type' => 'string' ),
					'alt'   => array( 'type' => 'string' ),
					'title' => array( 'type' => 'string' ),
				),
				'required'   => array( 'id', 'url' ),
			),
			'execute_callback'      => __NAMESPACE__ . '\upload_media',
			'required_capabilities' => array( 'upload_files' ),
			'meta'                  => array(
				'annotations' => array(
					'readonly'    => false,
					'destructive' => false,
					'idempotent'  => false,
				),
			),
		)
	);

	wp_register_ability(
		'design/get-color-palette',
		array(
			'label'                 => __( 'Get colour palette', 'wordpress-mcp-design-tools' ),
			'description'           => __( 'Returns the site colour palette grouped by origin (default, theme, custom), and the palette entries the user has saved in Global Styles. Use when the user wants to edit palette colours by hand: in hosts that support MCP Apps it shows an inline palette editor with a colour picker. For other design questions call design/get-design.', 'wordpress-mcp-design-tools' ),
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
					'_meta' => array( 'ui' => array( 'resourceUri' => UI_RESOURCES['design/color-palette-ui']['uri'] ) ),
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

	foreach ( UI_RESOURCES as $name => $resource ) {
		wp_register_ability(
			$name,
			array(
				'label'                 => $resource['label'],
				'description'           => sprintf( 'MCP Apps HTML page: %s.', $resource['label'] ),
				'category'              => 'design',
				'execute_callback'      => static fn() => ui_resource_contents( $resource ),
				'required_capabilities' => array( 'read' ),
				'meta'                  => array(
					'mcp' => array(
						'type'     => 'resource',
						'uri'      => $resource['uri'],
						'mimeType' => UI_MIME,
						'_meta'    => ui_meta(),
					),
				),
			)
		);
	}
}
add_action( 'wp_abilities_api_init', __NAMESPACE__ . '\register_abilities' );

function add_to_default_server( $config ) {
	if ( ! is_array( $config ) ) {
		return $config;
	}
	$config['tools']     = array_merge(
		$config['tools'] ?? array(),
		array(
			'design/get-design',
			'design/edit-design',
			'design/update-design',
			'design/propose-design-options',
			'design/revert-design',
			'design/list-media',
			'design/upload-media',
			'design/get-color-palette',
			'design/update-color-palette',
		)
	);
	$config['resources'] = array_merge( $config['resources'] ?? array(), array_keys( UI_RESOURCES ) );
	return $config;
}
add_filter( 'mcp_adapter_default_server_config', __NAMESPACE__ . '\add_to_default_server' );

function ui_resource_contents( array $resource ) {
	$file = WP_MCP_DESIGN_TOOLS_DIR . 'build/' . $resource['file'];
	if ( ! is_readable( $file ) ) {
		return new \WP_Error( 'ui_not_built', sprintf( 'The page %s has not been built. Run `npm run build` in the plugin directory.', $resource['file'] ) );
	}
	return array(
		array(
			'uri'      => $resource['uri'],
			'mimeType' => UI_MIME,
			'text'     => file_get_contents( $file ),
			'_meta'    => ui_meta(),
		),
	);
}

// -----------------------------------------------------------------------------
// Reading
// -----------------------------------------------------------------------------

const PRESET_PATHS = array(
	array( 'color', 'palette' ),
	array( 'typography', 'fontFamilies' ),
	array( 'typography', 'fontSizes' ),
	array( 'spacing', 'spacingSizes' ),
);

const ELEMENTS = array( 'button', 'link', 'heading', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'caption' );

function tree_get( $tree, array $path ) {
	foreach ( $path as $key ) {
		if ( ! is_array( $tree ) || ! array_key_exists( $key, $tree ) ) {
			return null;
		}
		$tree = $tree[ $key ];
	}
	return $tree;
}

function tree_set( array $tree, array $path, $value ): array {
	$key = array_shift( $path );
	if ( empty( $path ) ) {
		if ( null === $value ) {
			unset( $tree[ $key ] );
		} else {
			$tree[ $key ] = $value;
		}
		return $tree;
	}
	$child         = isset( $tree[ $key ] ) && is_array( $tree[ $key ] ) ? $tree[ $key ] : array();
	$tree[ $key ]  = tree_set( $child, $path, $value );
	if ( empty( $tree[ $key ] ) ) {
		unset( $tree[ $key ] );
	}
	return $tree;
}

/**
 * Presets keyed by origin. Font faces are dropped: they are large and the
 * controls only need slug, name and the CSS value.
 */
function read_presets( array $settings ): array {
	$out = array();
	foreach ( PRESET_PATHS as $path ) {
		$by_origin = tree_get( $settings, $path );
		if ( ! is_array( $by_origin ) ) {
			continue;
		}
		$clean = array();
		foreach ( array( 'default', 'theme', 'custom' ) as $origin ) {
			if ( empty( $by_origin[ $origin ] ) || ! is_array( $by_origin[ $origin ] ) ) {
				continue;
			}
			$clean[ $origin ] = array_values(
				array_map(
					static function ( $preset ) {
						unset( $preset['fontFace'] );
						return $preset;
					},
					$by_origin[ $origin ]
				)
			);
		}
		$out = tree_set( $out, $path, $clean );
	}
	return $out;
}

function get_design(): array {
	$merged = \WP_Theme_JSON_Resolver::get_merged_data()->get_raw_data();
	$styles = $merged['styles'] ?? array();
	unset( $styles['blocks'] );
	if ( isset( $styles['elements'] ) ) {
		$styles['elements'] = array_intersect_key( $styles['elements'], array_flip( ELEMENTS ) );
	}
	$user = \WP_Theme_JSON_Resolver::get_user_data()->get_raw_data();
	unset( $user['version'], $user['isGlobalStylesUserThemeJSON'] );
	return array(
		'settings' => read_presets( $merged['settings'] ?? array() ),
		'styles'   => (object) $styles,
		'user'     => (object) $user,
	);
}

// -----------------------------------------------------------------------------
// Writing
// -----------------------------------------------------------------------------

function user_global_styles_post() {
	$post_id = \WP_Theme_JSON_Resolver::get_user_global_styles_post_id();
	$post    = $post_id ? get_post( $post_id ) : null;
	if ( ! $post ) {
		return new \WP_Error( 'global_styles_post_missing', __( 'Could not find or create the Global Styles post for the active theme.', 'wordpress-mcp-design-tools' ) );
	}
	return $post;
}

function read_user_config( \WP_Post $post ): array {
	$config = json_decode( $post->post_content, true );
	return is_array( $config ) && ! empty( $config['isGlobalStylesUserThemeJSON'] ) ? $config : array();
}

/**
 * Writes a complete user config, sanitised the way core sanitises user data,
 * and clears the resolver caches so the next read sees it.
 */
function write_user_config( \WP_Post $post, array $config ) {
	// The sanitiser migrates a config with no version as a version 1 file and drops it all.
	$config['version']                     = \WP_Theme_JSON::LATEST_SCHEMA;
	$config                                = \WP_Theme_JSON::remove_insecure_properties( $config, 'custom' );
	$config['isGlobalStylesUserThemeJSON'] = true;
	$config['version']                     = \WP_Theme_JSON::LATEST_SCHEMA;

	$result = wp_update_post(
		wp_slash(
			array(
				'ID'           => $post->ID,
				'post_content' => wp_json_encode( $config, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP ),
			)
		),
		true
	);
	if ( is_wp_error( $result ) ) {
		return $result;
	}
	\WP_Theme_JSON_Resolver::clean_cached_data();
	return true;
}

/**
 * Deep-merges a theme.json patch. Associative arrays merge key by key, lists
 * (preset arrays) are replaced whole, and null removes the key.
 */
function merge_patch( array $base, array $patch ): array {
	foreach ( $patch as $key => $value ) {
		if ( null === $value ) {
			unset( $base[ $key ] );
			continue;
		}
		$both_maps = is_array( $value ) && ! array_is_list( $value ) && isset( $base[ $key ] ) && is_array( $base[ $key ] ) && ! array_is_list( $base[ $key ] );
		$base[ $key ] = $both_maps ? merge_patch( $base[ $key ], $value ) : $value;
	}
	return $base;
}

function update_design( $input ) {
	if ( empty( $input['styles'] ) && empty( $input['settings'] ) ) {
		return new \WP_Error( 'empty_patch', __( 'Pass a styles or settings fragment to apply.', 'wordpress-mcp-design-tools' ) );
	}
	$post = user_global_styles_post();
	if ( is_wp_error( $post ) ) {
		return $post;
	}
	$config = merge_patch( read_user_config( $post ), array_intersect_key( $input, array_flip( array( 'styles', 'settings' ) ) ) );
	$saved  = write_user_config( $post, $config );
	return is_wp_error( $saved ) ? $saved : get_design();
}

function edit_design( $input ) {
	$input = is_array( $input ) ? $input : array();
	if ( empty( $input['section'] ) && empty( $input['paths'] ) ) {
		return new \WP_Error( 'no_scope', __( 'Pass a section or a list of paths to edit.', 'wordpress-mcp-design-tools' ) );
	}
	return get_design() + array( 'scope' => (object) array_intersect_key( $input, array_flip( array( 'section', 'paths', 'together' ) ) ) );
}

function list_media(): array {
	$attachments = get_posts(
		array(
			'post_type'      => 'attachment',
			'post_mime_type' => 'image',
			'post_status'    => 'inherit',
			'numberposts'    => 20,
		)
	);
	return array(
		'images' => array_map(
			static fn( $attachment ) => array(
				'id'    => $attachment->ID,
				'url'   => (string) wp_get_attachment_url( $attachment->ID ),
				'alt'   => (string) get_post_meta( $attachment->ID, '_wp_attachment_image_alt', true ),
				'title' => $attachment->post_title,
			),
			$attachments
		),
	);
}

/**
 * Sends the file to core's attachments controller, which checks the type and
 * size, creates the attachment and generates the smaller image sizes.
 */
function upload_media( $input ) {
	$bytes = base64_decode( $input['data'], true );
	if ( false === $bytes ) {
		return new \WP_Error( 'invalid_data', __( 'The file data is not valid base64.', 'wordpress-mcp-design-tools' ) );
	}
	if ( strlen( $bytes ) > wp_max_upload_size() ) {
		return new \WP_Error( 'too_large', sprintf( __( 'The file is larger than the %s upload limit.', 'wordpress-mcp-design-tools' ), size_format( wp_max_upload_size() ) ) );
	}
	$filename = sanitize_file_name( $input['filename'] );
	$request  = new \WP_REST_Request( 'POST', '/wp/v2/media' );
	$request->set_header( 'Content-Type', wp_check_filetype( $filename )['type'] ?: 'application/octet-stream' );
	$request->set_header( 'Content-Disposition', 'attachment; filename="' . $filename . '"' );
	$request->set_body( $bytes );
	if ( isset( $input['alt'] ) ) {
		$request->set_param( 'alt_text', $input['alt'] );
	}
	$response = rest_do_request( $request );
	if ( $response->is_error() ) {
		return $response->as_error();
	}
	$attachment = $response->get_data();
	return array(
		'id'    => $attachment['id'],
		'url'   => $attachment['source_url'],
		'alt'   => $attachment['alt_text'],
		'title' => $attachment['title']['raw'] ?? $attachment['title']['rendered'],
	);
}

function propose_design_options( $input ) {
	$path   = explode( '.', $input['path'] );
	$merged = \WP_Theme_JSON_Resolver::get_merged_data()->get_raw_data();
	$design = get_design();
	return array(
		'path'     => $input['path'],
		'label'    => $input['label'],
		'options'  => $input['options'],
		'current'  => tree_get( $merged, $path ),
		'settings' => $design['settings'],
		'styles'   => $design['styles'],
	);
}

function revert_design() {
	$post = user_global_styles_post();
	if ( is_wp_error( $post ) ) {
		return $post;
	}
	// The newest revision mirrors the current content, so the one before it is the previous state.
	$revisions = wp_get_post_revisions( $post->ID, array( 'posts_per_page' => 2 ) );
	if ( count( $revisions ) < 2 ) {
		return new \WP_Error( 'nothing_to_revert', __( 'There is no earlier Global Styles revision to restore.', 'wordpress-mcp-design-tools' ) );
	}
	$previous = array_values( $revisions )[1];
	$restored = wp_restore_post_revision( $previous->ID );
	if ( ! $restored ) {
		return new \WP_Error( 'revert_failed', __( 'WordPress could not restore the previous revision.', 'wordpress-mcp-design-tools' ) );
	}
	\WP_Theme_JSON_Resolver::clean_cached_data();
	return get_design();
}

// -----------------------------------------------------------------------------
// Colour palette (precision editor)
// -----------------------------------------------------------------------------

function normalize_palette( $palette ): array {
	$out = array(
		'default' => array(),
		'theme'   => array(),
		'custom'  => array(),
	);
	foreach ( array_keys( $out ) as $origin ) {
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

function get_color_palette(): array {
	$user = \WP_Theme_JSON_Resolver::get_user_data()->get_raw_data();
	return array(
		'palette'        => normalize_palette( wp_get_global_settings( array( 'color', 'palette' ) ) ),
		'user_overrides' => normalize_palette( $user['settings']['color']['palette'] ?? array() ),
	);
}

function update_color_palette( $input ) {
	$post = user_global_styles_post();
	if ( is_wp_error( $post ) ) {
		return $post;
	}
	$config = read_user_config( $post );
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
	$saved = write_user_config( $post, $config );
	if ( is_wp_error( $saved ) ) {
		return $saved;
	}
	return get_color_palette() + array( 'post_id' => (int) $post->ID );
}
