// The picker view: opened by design/propose-design-options with two to four
// candidates for one theme.json path. Nothing is saved until the user applies.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '@wordpress/components';
import { Stack, Text } from '@wordpress/ui';
import { OptionPicker, pathToPatch, presetLabel } from '../controls';
import { Frame, Loading, Status, TOOLS, callTool, tellModel, useHost } from './host';

function App() {
	const [ proposal, setProposal ] = useState( null );
	const [ value, setValue ] = useState( null );
	const [ applied, setApplied ] = useState( null );
	const [ status, setStatus ] = useState( { kind: 'idle' } );
	const { app, isConnected, error } = useHost( 'wordpress-design-picker', setProposal );

	if ( error || ! isConnected || ! proposal ) {
		return <Loading error={ error } text="Loading the options…" />;
	}

	const chosen = proposal.options.find( ( o ) => o.value === value );

	const apply = async () => {
		setStatus( { kind: 'saving' } );
		try {
			await callTool( app, TOOLS.updateDesign, pathToPatch( proposal.path, value ) );
			setApplied( value );
			setStatus( { kind: 'saved', message: `Applied "${ chosen.label }". A Global Styles revision was created.` } );
			await tellModel(
				app,
				`For "${ proposal.label }" (${ proposal.path }) the user chose "${ chosen.label }": ${ presetLabel( value, proposal.settings ) }. It is saved.`,
				{ path: proposal.path, value }
			);
		} catch ( e ) {
			setStatus( { kind: 'error', message: e.message } );
		}
	};

	const undo = async () => {
		setStatus( { kind: 'saving' } );
		try {
			await callTool( app, TOOLS.revertDesign, {} );
			setApplied( null );
			setStatus( { kind: 'saved', message: 'Restored the previous value.' } );
			await tellModel( app, `The user undid the "${ proposal.label }" change; the previous value is back.` );
		} catch ( e ) {
			setStatus( { kind: 'error', message: e.message } );
		}
	};

	return (
		<Frame>
			<Text variant="heading-sm" render={ <h1 /> }>{ proposal.label }</Text>
			<OptionPicker
				label="Options"
				path={ proposal.path }
				options={ proposal.options }
				current={ proposal.current }
				settings={ proposal.settings }
				styles={ proposal.styles }
				value={ value }
				onChange={ setValue }
				disabled={ status.kind === 'saving' }
			/>
			<Stack direction="row" gap="sm" align="center" wrap="wrap">
				<Button variant="primary" onClick={ apply } disabled={ ! chosen || value === applied || status.kind === 'saving' } isBusy={ status.kind === 'saving' } accessibleWhenDisabled __next40pxDefaultSize>
					Apply
				</Button>
				{ applied && (
					<Button variant="tertiary" onClick={ undo } disabled={ status.kind === 'saving' } accessibleWhenDisabled __next40pxDefaultSize>
						Undo
					</Button>
				) }
			</Stack>
			<Status status={ status } />
		</Frame>
	);
}

createRoot( document.getElementById( 'root' ) ).render( <App /> );
