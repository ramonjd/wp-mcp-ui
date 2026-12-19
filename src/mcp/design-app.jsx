// The design view: an overview of the site's design, an editor for root and
// element styles, and the palette editor. Opened by design/get-design; saves
// through design/update-design as one theme.json patch.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '@wordpress/components';
import { Stack, Tabs } from '@wordpress/ui';
import { DesignSnapshot, ElementStylesEditor, PaletteEditor, describePatch, isEmptyPatch, mergePatch } from '../controls';
import { Frame, Loading, Status, TOOLS, callTool, tellModel, useHost } from './host';

function App() {
	const [ design, setDesign ] = useState( null );
	const [ patch, setPatch ] = useState( {} );
	const [ status, setStatus ] = useState( { kind: 'idle' } );
	const { app, isConnected, error } = useHost( 'wordpress-design', ( next ) => {
		setDesign( next );
		setPatch( {} );
	} );

	if ( error || ! isConnected || ! design ) {
		return <Loading error={ error } text="Loading the design…" />;
	}

	const dirty = ! isEmptyPatch( patch );
	const preview = {
		...design,
		styles: mergePatch( design.styles, patch.styles || {} ),
		settings: mergePatch( design.settings, patch.settings || {} ),
	};
	const palette = {
		theme: preview.settings.color?.palette?.theme || [],
		custom: preview.settings.color?.palette?.custom || [],
	};

	const run = async ( label, fn ) => {
		setStatus( { kind: 'saving' } );
		try {
			await fn();
			setStatus( { kind: 'saved', message: label } );
		} catch ( e ) {
			setStatus( { kind: 'error', message: e.message } );
		}
	};

	const save = () =>
		run( 'Saved. A Global Styles revision was created.', async () => {
			const lines = describePatch( patch );
			const next = await callTool( app, TOOLS.updateDesign, patch );
			setDesign( next );
			setPatch( {} );
			await tellModel( app, `The user saved these design changes in the editor view:\n${ lines.join( '\n' ) }`, { changes: lines } );
		} );

	const revert = () =>
		run( 'Restored the previous Global Styles revision.', async () => {
			const next = await callTool( app, TOOLS.revertDesign, {} );
			setDesign( next );
			setPatch( {} );
			await tellModel( app, 'The user restored the previous Global Styles revision from the editor view.' );
		} );

	return (
		<Frame>
			<Tabs.Root defaultValue="overview">
				<Tabs.List>
					<Tabs.Tab value="overview">Overview</Tabs.Tab>
					<Tabs.Tab value="styles">Styles</Tabs.Tab>
					<Tabs.Tab value="palette">Palette</Tabs.Tab>
				</Tabs.List>
				<Tabs.Panel value="overview">
					<div style={ { paddingTop: 'var(--wpds-dimension-padding-md)' } }>
						<DesignSnapshot design={ preview } />
					</div>
				</Tabs.Panel>
				<Tabs.Panel value="styles">
					<div style={ { paddingTop: 'var(--wpds-dimension-padding-md)' } }>
						<ElementStylesEditor design={ design } patch={ patch } onChange={ setPatch } />
					</div>
				</Tabs.Panel>
				<Tabs.Panel value="palette">
					<div style={ { paddingTop: 'var(--wpds-dimension-padding-md)' } }>
						<PaletteEditor
							palette={ palette }
							onChange={ ( next ) => setPatch( mergePatch( patch, { settings: { color: { palette: next } } } ) ) }
						/>
					</div>
				</Tabs.Panel>
			</Tabs.Root>

			<Stack direction="row" gap="sm" align="center" wrap="wrap">
				<Button variant="primary" onClick={ save } disabled={ ! dirty || status.kind === 'saving' } isBusy={ status.kind === 'saving' } accessibleWhenDisabled __next40pxDefaultSize>
					Save to WordPress
				</Button>
				<Button variant="secondary" onClick={ () => setPatch( {} ) } disabled={ ! dirty } accessibleWhenDisabled __next40pxDefaultSize>
					Discard changes
				</Button>
				<Button variant="tertiary" onClick={ revert } disabled={ status.kind === 'saving' } accessibleWhenDisabled __next40pxDefaultSize>
					Undo last save
				</Button>
			</Stack>
			<Status status={ status } />
		</Frame>
	);
}

createRoot( document.getElementById( 'root' ) ).render( <App /> );
