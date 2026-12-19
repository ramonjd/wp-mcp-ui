// Edits root and element styles from a merged theme.json tree. It never saves:
// every change becomes a patch handed to onChange, and the caller decides what to
// do with it. The same component can sit in an MCP App or in the Style Book.
import { useState } from 'react';
import { SelectControl, Stack, Tabs } from '@wordpress/ui';
import PropertyRow from './PropertyRow';
import { PROPERTIES } from './properties';

const TABS = [
	{ key: 'root', label: 'Site', sections: [ 'colors', 'typography' ] },
	{ key: 'heading', label: 'Headings', sections: [ 'headings' ] },
	{ key: 'button', label: 'Buttons', sections: [ 'buttons' ] },
	{ key: 'link', label: 'Links', sections: [ 'links' ] },
];
const LEVELS = [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ];
const LEVEL_PATHS = [ 'styles.elements.heading.typography.fontSize', 'styles.elements.heading.typography.letterSpacing' ];

function rowsFor( tab, level ) {
	if ( tab.key === 'heading' && level !== 'all' ) {
		return PROPERTIES.filter( ( p ) => LEVEL_PATHS.includes( p.path ) ).map( ( p ) => ( { ...p, path: p.path.replace( '.heading.', `.${ level }.` ) } ) );
	}
	return PROPERTIES.filter( ( p ) => tab.sections.includes( p.section ) );
}

export default function ElementStylesEditor( { design, patch, onChange } ) {
	const [ level, setLevel ] = useState( 'all' );
	return (
		<Tabs.Root defaultValue="root">
			<Tabs.List variant="minimal">
				{ TABS.map( ( t ) => <Tabs.Tab key={ t.key } value={ t.key }>{ t.label }</Tabs.Tab> ) }
			</Tabs.List>
			{ TABS.map( ( t ) => (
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
						{ rowsFor( t, level ).map( ( property ) => (
							<PropertyRow key={ property.path } property={ property } design={ design } patch={ patch } onChange={ onChange } />
						) ) }
					</Stack>
				</Tabs.Panel>
			) ) }
		</Tabs.Root>
	);
}
