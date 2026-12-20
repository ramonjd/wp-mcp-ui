// The property editor: opened by design/edit-design with a section or a list of
// paths, it shows only those controls and saves through design/update-design.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '@wordpress/components';
import { Stack, Text } from '@wordpress/ui';
import { PROPERTIES, PropertyRow, SECTIONS, describePatch, getAt, isEmptyPatch, setAt } from '../controls';
import { Frame, Loading, Status, TOOLS, callTool, tellModel, useHost } from './host';

const inSection = ( property, section ) => property.section === section || !! property.alsoIn?.includes( section );
const inScope = ( property, { section, paths = [] } ) => inSection( property, section ) || paths.includes( property.path );

function App() {
	const [ design, setDesign ] = useState( null );
	const [ patch, setPatch ] = useState( {} );
	const [ status, setStatus ] = useState( { kind: 'idle' } );
	const [ media, setMedia ] = useState( [] );
	const { app, isConnected, error } = useHost( 'wordpress-edit-design', ( next ) => {
		setDesign( next );
		setPatch( {} );
	} );

	const wantsMedia = !! design && PROPERTIES.some( ( p ) => p.kind === 'image' && inScope( p, design.scope ) );
	useEffect( () => {
		if ( isConnected && wantsMedia ) {
			callTool( app, TOOLS.listMedia, {} )
				.then( ( result ) => setMedia( result.images ) )
				.catch( ( e ) => setStatus( { kind: 'error', message: `Could not load the media library: ${ e.message }` } ) );
		}
	}, [ app, isConnected, wantsMedia ] );

	// The view cannot reach the REST API, so the file goes to WordPress as a tool call.
	const upload = async ( file ) => {
		setStatus( { kind: 'saving' } );
		try {
			const data = await new Promise( ( resolve, reject ) => {
				const reader = new FileReader();
				reader.onload = () => resolve( reader.result.split( ',' )[ 1 ] );
				reader.onerror = () => reject( reader.error );
				reader.readAsDataURL( file );
			} );
			const image = await callTool( app, TOOLS.uploadMedia, { filename: file.name, data } );
			setMedia( ( current ) => [ image, ...current ] );
			setStatus( { kind: 'saved', message: `Uploaded ${ file.name }. Save to use it.` } );
			return image;
		} catch ( e ) {
			setStatus( { kind: 'error', message: `Could not upload ${ file.name }: ${ e.message }` } );
			throw e;
		}
	};

	if ( error || ! isConnected || ! design ) {
		return <Loading error={ error } text="Loading the design…" />;
	}

	// A property shown outside its own section is named after it: "Buttons: background colour".
	const { section } = design.scope;
	const groupOf = ( p ) => ( section && inSection( p, section ) ? section : p.section );
	const groups = SECTIONS.map( ( s ) => ( {
		...s,
		properties: PROPERTIES.filter( ( p ) => inScope( p, design.scope ) && groupOf( p ) === s.key ).map( ( p ) =>
			p.section === s.key ? p : { ...p, label: `${ SECTIONS.find( ( h ) => h.key === p.section ).label }: ${ p.label.toLowerCase() }` }
		),
	} ) ).filter( ( g ) => g.properties.length );

	// together: one control whose value is written to every path, saved as one patch.
	// Only when every path takes the same kind of value; otherwise each gets its own.
	const linked = PROPERTIES.filter( ( p ) => design.scope.paths?.includes( p.path ) );
	const shared = design.scope.together && linked.length > 1 && linked.every( ( p ) => p.kind === linked[ 0 ].kind );
	const owner = ( p ) => ( [ 'colors', 'typography' ].includes( p.section ) ? 'Site' : SECTIONS.find( ( h ) => h.key === p.section ).label );
	const sharedProperty = shared && {
		...linked[ 0 ],
		label: linked.map( ( p ) => `${ owner( p ) } ${ p.label.toLowerCase() }` ).join( ', ' ),
	};
	const setShared = ( next ) => {
		const value = getAt( next, linked[ 0 ].path.split( '.' ) );
		setPatch( linked.slice( 1 ).reduce( ( out, p ) => setAt( out, p.path.split( '.' ), value ), next ) );
	};

	const save = async () => {
		setStatus( { kind: 'saving' } );
		try {
			const lines = describePatch( patch );
			const next = await callTool( app, TOOLS.updateDesign, patch );
			setDesign( { ...next, scope: design.scope } );
			setPatch( {} );
			setStatus( { kind: 'saved', message: 'Saved. A Global Styles revision was created.' } );
			await tellModel( app, `The user saved these design changes in the editor view:\n${ lines.join( '\n' ) }`, { changes: lines } );
		} catch ( e ) {
			setStatus( { kind: 'error', message: e.message } );
		}
	};

	const dirty = ! isEmptyPatch( patch );
	return (
		<Frame>
			{ shared && (
				<PropertyRow property={ sharedProperty } design={ design } patch={ patch } onChange={ setShared } media={ media } onUpload={ upload } />
			) }
			{ ! shared && groups.map( ( g ) => (
				<Stack key={ g.key } direction="column" gap="lg" render={ <section /> }>
					<Text variant="heading-sm" render={ <h2 /> }>{ g.label }</Text>
					{ g.properties.map( ( property ) => (
						<PropertyRow key={ property.path } property={ property } design={ design } patch={ patch } onChange={ setPatch } media={ media } onUpload={ upload } />
					) ) }
				</Stack>
			) ) }
			<Stack direction="row" gap="sm" align="center" wrap="wrap">
				<Button variant="primary" onClick={ save } disabled={ ! dirty || status.kind === 'saving' } isBusy={ status.kind === 'saving' } accessibleWhenDisabled __next40pxDefaultSize>
					Save to WordPress
				</Button>
				<Button variant="secondary" onClick={ () => setPatch( {} ) } disabled={ ! dirty } accessibleWhenDisabled __next40pxDefaultSize>
					Discard changes
				</Button>
			</Stack>
			<Status status={ status } />
		</Frame>
	);
}

createRoot( document.getElementById( 'root' ) ).render( <App /> );
