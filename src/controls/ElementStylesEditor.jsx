// Edits root and element styles from a merged theme.json tree. It never saves:
// every change becomes a patch handed to onChange, and the caller decides what to
// do with it. The same component can sit in an MCP App or in the Style Book.
import { useState } from 'react';
import { Button } from '@wordpress/components';
import { Badge, SelectControl, Stack, Tabs, Text } from '@wordpress/ui';
import ValueControl from './ValueControl';
import { getAt, mergePatch, setAt } from './theme-json';

const COLOR_PROPS = [
	{ path: [ 'color', 'text' ], label: 'Text colour', kind: 'color' },
	{ path: [ 'color', 'background' ], label: 'Background colour', kind: 'color' },
];
const TYPE_PROPS = [
	{ path: [ 'typography', 'fontFamily' ], label: 'Font family', kind: 'fontFamily' },
	{ path: [ 'typography', 'fontSize' ], label: 'Font size', kind: 'fontSize' },
	{ path: [ 'typography', 'fontWeight' ], label: 'Font weight', kind: 'fontWeight' },
	{ path: [ 'typography', 'lineHeight' ], label: 'Line height', kind: 'number' },
	{ path: [ 'typography', 'letterSpacing' ], label: 'Letter spacing', kind: 'length' },
	{ path: [ 'typography', 'textTransform' ], label: 'Letter case', kind: 'textTransform' },
];
const LEVELS = [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ];

export const TARGETS = [
	{ key: 'root', label: 'Site', base: [], props: [ ...COLOR_PROPS, ...TYPE_PROPS ] },
	{ key: 'heading', label: 'Headings', base: [ 'elements', 'heading' ], props: [ COLOR_PROPS[ 0 ], ...TYPE_PROPS ] },
	{
		key: 'button',
		label: 'Buttons',
		base: [ 'elements', 'button' ],
		props: [ ...COLOR_PROPS, ...TYPE_PROPS.filter( ( p ) => p.kind !== 'number' ), { path: [ 'border', 'radius' ], label: 'Corner radius', kind: 'length' } ],
	},
	{
		key: 'link',
		label: 'Links',
		base: [ 'elements', 'link' ],
		props: [ COLOR_PROPS[ 0 ], { path: [ 'typography', 'textDecoration' ], label: 'Underline', kind: 'textDecoration' } ],
	},
];

const LEVEL_PROPS = [ TYPE_PROPS[ 1 ], TYPE_PROPS[ 4 ] ];

function PropertyRow( { prop, base, design, patch, onChange } ) {
	const full = [ ...base, ...prop.path ];
	const merged = mergePatch( design.styles, patch );
	const value = getAt( merged, full );
	const pendingValue = getAt( patch, full );
	const overridden = getAt( design.user?.styles, full ) !== undefined;
	return (
		<Stack direction="column" gap="xs">
			<Stack direction="row" gap="sm" align="center" justify="space-between">
				<Text variant="body-sm" style={ { fontWeight: 500 } }>{ prop.label }</Text>
				<Stack direction="row" gap="xs" align="center">
					{ pendingValue !== undefined && <Badge intent="informational">Unsaved</Badge> }
					{ overridden && pendingValue === undefined && <Badge>Changed from theme</Badge> }
					{ ( overridden || pendingValue !== undefined ) && (
						<Button variant="tertiary" size="small" onClick={ () => onChange( setAt( patch, full, overridden ? null : undefined ) ) }>
							Reset
						</Button>
					) }
				</Stack>
			</Stack>
			<ValueControl kind={ prop.kind } label={ prop.label } value={ value } settings={ design.settings } onChange={ ( v ) => onChange( setAt( patch, full, v ?? null ) ) } />
		</Stack>
	);
}

export default function ElementStylesEditor( { design, patch, onChange } ) {
	const [ level, setLevel ] = useState( 'all' );
	const styles = patch?.styles || {};
	const emit = ( next ) => onChange( { ...patch, styles: next } );
	return (
		<Tabs.Root defaultValue="root">
			<Tabs.List variant="minimal">
				{ TARGETS.map( ( t ) => <Tabs.Tab key={ t.key } value={ t.key }>{ t.label }</Tabs.Tab> ) }
			</Tabs.List>
			{ TARGETS.map( ( t ) => (
				<Tabs.Panel key={ t.key } value={ t.key }>
					<Stack direction="column" gap="lg" style={ { paddingTop: 'var(--wpds-dimension-padding-md)' } }>
						{ t.key === 'heading' && (
							<SelectControl
								label="Heading level"
								items={ [ { value: 'all', label: 'All headings' }, ...LEVELS.map( ( l ) => ( { value: l, label: l.toUpperCase() } ) ) ] }
								value={ { value: level, label: level === 'all' ? 'All headings' : level.toUpperCase() } }
								onValueChange={ ( item ) => setLevel( item?.value || 'all' ) }
							/>
						) }
						{ ( t.key === 'heading' && level !== 'all' ? LEVEL_PROPS : t.props ).map( ( prop ) => (
							<PropertyRow
								key={ prop.path.join( '.' ) }
								prop={ prop }
								base={ t.key === 'heading' && level !== 'all' ? [ 'elements', level ] : t.base }
								design={ design }
								patch={ styles }
								onChange={ emit }
							/>
						) ) }
					</Stack>
				</Tabs.Panel>
			) ) }
		</Tabs.Root>
	);
}
