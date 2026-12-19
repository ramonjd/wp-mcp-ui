// The property editor: opened by design/edit-design with a section or a list of
// paths, it shows only those controls and saves through design/update-design.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '@wordpress/components';
import { Stack, Text } from '@wordpress/ui';
import { PROPERTIES, PropertyRow, SECTIONS, describePatch, isEmptyPatch } from '../controls';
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
			{ groups.map( ( g ) => (
				<Stack key={ g.key } direction="column" gap="lg" render={ <section /> }>
					<Text variant="heading-sm" render={ <h2 /> }>{ g.label }</Text>
					{ g.properties.map( ( property ) => (
						<PropertyRow key={ property.path } property={ property } design={ design } patch={ patch } onChange={ setPatch } media={ media } />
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
