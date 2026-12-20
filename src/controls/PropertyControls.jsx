// The controls for one scope ({ section?, paths?, together? }), grouped by section.
// Like every control here it never saves: changes go to onChange as a patch. The
// host passes the media list and onUpload when the scope has an image.
import { Stack, Text } from '@wordpress/ui';
import PropertyRow from './PropertyRow';
import { PROPERTIES, SECTIONS, inScope, inSection } from './properties';
import { getAt, setAt } from './theme-json';

const sectionLabel = ( key ) => SECTIONS.find( ( s ) => s.key === key ).label;

// Several paths of one kind share a control; its value is written to each path.
function sharedProperty( scope ) {
	const linked = PROPERTIES.filter( ( p ) => scope.paths?.includes( p.path ) );
	if ( ! scope.together || linked.length < 2 || linked.some( ( p ) => p.kind !== linked[ 0 ].kind ) ) {
		return null;
	}
	const owner = ( p ) => ( [ 'colors', 'typography' ].includes( p.section ) ? 'Site' : sectionLabel( p.section ) );
	return {
		property: { ...linked[ 0 ], label: linked.map( ( p ) => `${ owner( p ) } ${ p.label.toLowerCase() }` ).join( ', ' ) },
		paths: linked.map( ( p ) => p.path.split( '.' ) ),
	};
}

// A property shown outside its own section is named after it: "Buttons: background colour".
function groups( scope ) {
	const groupOf = ( p ) => ( scope.section && inSection( p, scope.section ) ? scope.section : p.section );
	return SECTIONS.map( ( s ) => ( {
		...s,
		properties: PROPERTIES.filter( ( p ) => inScope( p, scope ) && groupOf( p ) === s.key ).map( ( p ) =>
			p.section === s.key ? p : { ...p, label: `${ sectionLabel( p.section ) }: ${ p.label.toLowerCase() }` }
		),
	} ) ).filter( ( g ) => g.properties.length );
}

export default function PropertyControls( { scope, design, patch, onChange, media, onUpload } ) {
	const row = { design, patch, media, onUpload };
	const shared = sharedProperty( scope );
	if ( shared ) {
		const [ first, ...rest ] = shared.paths;
		const onSharedChange = ( next ) => onChange( rest.reduce( ( out, path ) => setAt( out, path, getAt( next, first ) ), next ) );
		return <PropertyRow { ...row } property={ shared.property } onChange={ onSharedChange } />;
	}
	return groups( scope ).map( ( g ) => (
		<Stack key={ g.key } direction="column" gap="lg" render={ <section /> }>
			<Text variant="heading-sm" render={ <h2 /> }>{ g.label }</Text>
			{ g.properties.map( ( property ) => (
				<PropertyRow { ...row } key={ property.path } property={ property } onChange={ onChange } />
			) ) }
		</Stack>
	) );
}
