// Helpers for theme.json values: preset references, merged settings and patches.
// No React, no MCP. Everything here works on plain objects in theme.json shape.

export const ORIGINS = [ 'default', 'theme', 'custom' ];

// Preset kind → [ settings group, list key, key holding the CSS value ].
const PRESET_LISTS = {
	color: [ 'color', 'palette', 'color' ],
	'font-family': [ 'typography', 'fontFamilies', 'fontFamily' ],
	'font-size': [ 'typography', 'fontSizes', 'size' ],
	spacing: [ 'spacing', 'spacingSizes', 'size' ],
};

export function presetRef( kind, slug ) {
	return `var:preset|${ kind }|${ slug }`;
}

// Accepts both forms WordPress uses: var:preset|color|slug and var(--wp--preset--color--slug).
export function parsePreset( value ) {
	if ( typeof value !== 'string' ) {
		return null;
	}
	const m = value.match( /^var:preset\|([a-z-]+)\|([^|]+)$/ ) || value.match( /^var\(--wp--preset--([a-z-]+)--([a-z0-9-]+)\)$/ );
	return m ? { kind: m[ 1 ], slug: m[ 2 ] } : null;
}

// One flat list for a preset kind. A later origin wins when two share a slug, as the CSS does.
export function presetList( settings, kind ) {
	const [ group, list, valueKey ] = PRESET_LISTS[ kind ];
	const bySlug = new Map();
	for ( const origin of ORIGINS ) {
		for ( const item of settings?.[ group ]?.[ list ]?.[ origin ] || [] ) {
			bySlug.set( item.slug, { slug: item.slug, name: item.name || item.slug, value: item[ valueKey ], origin } );
		}
	}
	return [ ...bySlug.values() ];
}

export function resolvePreset( value, settings ) {
	const ref = parsePreset( value );
	if ( ! ref || ! PRESET_LISTS[ ref.kind ] ) {
		return value;
	}
	return presetList( settings, ref.kind ).find( ( p ) => p.slug === ref.slug )?.value ?? value;
}

// Replaces every preset reference inside a CSS value, including ones nested in calc().
export function resolveCss( value, settings ) {
	if ( typeof value !== 'string' ) {
		return value;
	}
	return value
		.replace( /var:preset\|([a-z-]+)\|([^|\s)]+)/g, ( whole ) => resolvePreset( whole, settings ) )
		.replace( /var\(--wp--preset--([a-z-]+)--([a-z0-9-]+)\)/g, ( whole ) => resolvePreset( whole, settings ) );
}

export function presetLabel( value, settings ) {
	const ref = parsePreset( value );
	if ( ! ref || ! PRESET_LISTS[ ref.kind ] ) {
		return value;
	}
	const found = presetList( settings, ref.kind ).find( ( p ) => p.slug === ref.slug );
	return found ? `${ found.name } (${ found.value })` : value;
}

export function getAt( obj, path ) {
	return path.reduce( ( node, key ) => ( node && typeof node === 'object' ? node[ key ] : undefined ), obj );
}

// Returns a copy of obj with value set at path; intermediate objects are created.
export function setAt( obj, path, value ) {
	if ( path.length === 0 ) {
		return value;
	}
	const [ head, ...rest ] = path;
	const base = obj && typeof obj === 'object' && ! Array.isArray( obj ) ? obj : {};
	return { ...base, [ head ]: setAt( base[ head ], rest, value ) };
}

// Same rules as the plugin's PHP merge: maps merge, lists replace, null removes the key.
export function mergePatch( base, patch ) {
	if ( ! isMap( patch ) ) {
		return patch;
	}
	const out = isMap( base ) ? { ...base } : {};
	for ( const [ key, value ] of Object.entries( patch ) ) {
		if ( value === undefined ) {
			continue;
		}
		if ( value === null ) {
			delete out[ key ];
		} else if ( isMap( value ) && isMap( out[ key ] ) ) {
			out[ key ] = mergePatch( out[ key ], value );
		} else {
			out[ key ] = value;
		}
	}
	return out;
}

export function pathToPatch( dotPath, value ) {
	return setAt( {}, dotPath.split( '.' ), value );
}

// Leaf entries of a patch as "dot.path = value" lines, for telling the model what changed.
export function describePatch( patch, prefix = [] ) {
	if ( patch === undefined ) {
		return [];
	}
	if ( ! isMap( patch ) ) {
		return [ `${ prefix.join( '.' ) } = ${ patch === null ? 'removed (theme default)' : JSON.stringify( patch ) }` ];
	}
	return Object.entries( patch ).flatMap( ( [ key, value ] ) => describePatch( value, [ ...prefix, key ] ) );
}

export function isEmptyPatch( patch ) {
	return describePatch( patch || {} ).length === 0;
}

function isMap( v ) {
	return v !== null && typeof v === 'object' && ! Array.isArray( v );
}

// theme.json style node → React inline style, with presets resolved to CSS values.
export function styleFromNode( node, settings ) {
	if ( ! node ) {
		return {};
	}
	const r = ( v ) => resolveCss( v, settings );
	const css = {};
	if ( node.color?.text ) css.color = r( node.color.text );
	if ( node.color?.background ) css.backgroundColor = r( node.color.background );
	if ( node.color?.gradient ) css.background = r( node.color.gradient );
	const t = node.typography || {};
	if ( t.fontFamily ) css.fontFamily = r( t.fontFamily );
	if ( t.fontSize ) css.fontSize = r( t.fontSize );
	if ( t.fontWeight ) css.fontWeight = r( t.fontWeight );
	if ( t.fontStyle ) css.fontStyle = t.fontStyle;
	if ( t.lineHeight ) css.lineHeight = r( t.lineHeight );
	if ( t.letterSpacing ) css.letterSpacing = r( t.letterSpacing );
	if ( t.textTransform ) css.textTransform = t.textTransform;
	if ( t.textDecoration ) css.textDecoration = t.textDecoration;
	const p = node.spacing?.padding;
	if ( p ) {
		if ( typeof p === 'string' ) {
			css.padding = r( p );
		} else {
			css.padding = [ p.top, p.right, p.bottom, p.left ].map( ( v ) => r( v || '0' ) ).join( ' ' );
		}
	}
	if ( node.border?.radius ) css.borderRadius = typeof node.border.radius === 'string' ? r( node.border.radius ) : undefined;
	if ( node.border?.width ) css.borderWidth = r( node.border.width );
	if ( node.border?.color ) css.borderColor = r( node.border.color );
	if ( node.border?.style ) css.borderStyle = node.border.style;
	return css;
}
