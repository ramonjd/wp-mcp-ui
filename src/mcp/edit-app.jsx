// The MCP view for PropertyControls: opened by design/edit-design with a scope,
// it saves through design/update-design and uploads through design/upload-media.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '@wordpress/components';
import { Stack } from '@wordpress/ui';
import { PROPERTIES, PropertyControls, describePatch, inScope, isEmptyPatch } from '../controls';
import { Frame, Loading, Status, TOOLS, callTool, tellModel, useHost } from './host';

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
			<PropertyControls scope={ design.scope } design={ design } patch={ patch } onChange={ setPatch } media={ media } onUpload={ upload } />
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
