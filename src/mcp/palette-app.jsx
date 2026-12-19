// The colour palette view: the precision editor for theme and custom colours.
// Opened by design/get-color-palette; saves through design/update-color-palette.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '@wordpress/components';
import { Stack } from '@wordpress/ui';
import { PaletteEditor, describePalette } from '../controls';
import { Frame, Loading, Status, TOOLS, callTool, tellModel, useHost } from './host';

function App() {
	const [ palette, setPalette ] = useState( null );
	const [ dirty, setDirty ] = useState( false );
	const [ status, setStatus ] = useState( { kind: 'idle' } );
	const { app, isConnected, error } = useHost( 'wordpress-color-palette', ( next ) => {
		if ( next.palette ) {
			setPalette( next.palette );
			setDirty( false );
		}
	} );

	if ( error || ! isConnected || ! palette ) {
		return <Loading error={ error } text="Loading palette…" />;
	}

	const save = async () => {
		setStatus( { kind: 'saving' } );
		try {
			const result = await callTool( app, TOOLS.updatePalette, { theme: palette.theme || [], custom: palette.custom || [] } );
			const saved = result?.palette || palette;
			setPalette( saved );
			setDirty( false );
			setStatus( { kind: 'saved', message: 'Saved. A Global Styles revision was created.' } );
			await tellModel( app, `The user saved the colour palette. Current colours: ${ describePalette( saved ) }`, { palette: saved } );
		} catch ( e ) {
			setStatus( { kind: 'error', message: e.message } );
		}
	};

	const tellAssistant = async () => {
		const res = await app.sendMessage( {
			role: 'user',
			content: [ { type: 'text', text: `I updated the site colours. They are now: ${ describePalette( palette ) }. Use these when you talk about the design.` } ],
		} );
		setStatus( res?.isError ? { kind: 'error', message: 'The host declined the message.' } : { kind: 'saved', message: 'Message sent.' } );
	};

	return (
		<Frame maxWidth={ 560 }>
			<PaletteEditor palette={ palette } onChange={ ( next ) => { setPalette( next ); setDirty( true ); } } />
			<Stack direction="row" gap="sm" align="center" wrap="wrap">
				<Button variant="primary" onClick={ save } disabled={ ! dirty || status.kind === 'saving' } isBusy={ status.kind === 'saving' } accessibleWhenDisabled __next40pxDefaultSize>
					Save to WordPress
				</Button>
				<Button variant="tertiary" onClick={ tellAssistant } disabled={ dirty } accessibleWhenDisabled __next40pxDefaultSize>
					Tell the assistant
				</Button>
			</Stack>
			<Status status={ status } />
		</Frame>
	);
}

createRoot( document.getElementById( 'root' ) ).render( <App /> );
