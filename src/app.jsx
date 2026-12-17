import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useApp } from '@modelcontextprotocol/ext-apps/react';
import { Button, ColorPalette, ColorPicker } from '@wordpress/components';
import { InputControl, Notice, Spinner, Stack, Text } from '@wordpress/ui';
import '@wordpress/theme/design-tokens.css';
import '@wordpress/components/build-style/style.css';

const UPDATE_TOOL = 'design-update-color-palette';
const ORIGINS = [
	{ key: 'theme', label: 'Theme colours' },
	{ key: 'custom', label: 'Custom colours' },
];

function describe( palette ) {
	return ORIGINS.flatMap( ( { key } ) =>
		( palette[ key ] || [] ).map( ( c ) => `${ c.name } (${ key }, slug ${ c.slug }): ${ c.color }` )
	).join( '; ' );
}

function Status( { status } ) {
	if ( status.kind === 'saving' ) {
		return (
			<Stack direction="row" gap="sm" align="center">
				<Spinner />
				<Text variant="body-sm">Saving…</Text>
			</Stack>
		);
	}
	const text = {
		saved: 'Saved. A Global Styles revision was created.',
		sent: 'Message sent.',
		error: status.message,
	}[ status.kind ];
	if ( ! text ) {
		return null;
	}
	return (
		<Notice.Root intent={ status.kind === 'error' ? 'error' : 'success' }>
			<Notice.Description>{ text }</Notice.Description>
		</Notice.Root>
	);
}

function App() {
	const [ palette, setPalette ] = useState( null );
	const [ selected, setSelected ] = useState( null );
	const [ status, setStatus ] = useState( { kind: 'idle' } );
	const [ dirty, setDirty ] = useState( false );

	const { app, isConnected, error } = useApp( {
		appInfo: { name: 'wordpress-color-palette', version: '0.1.0' },
		capabilities: { availableDisplayModes: [ 'inline' ] },
		onAppCreated: ( created ) => {
			created.ontoolresult = ( result ) => {
				const next = result?.structuredContent?.palette;
				if ( next ) {
					setPalette( next );
					setDirty( false );
				}
			};
		},
	} );

	if ( error ) {
		return (
			<Notice.Root intent="error">
				<Notice.Description>Could not connect to the host: { error.message }</Notice.Description>
			</Notice.Root>
		);
	}
	if ( ! isConnected || ! palette ) {
		return (
			<Stack direction="row" gap="sm" align="center" style={ { padding: 'var(--wpds-dimension-padding-lg)' } }>
				<Spinner />
				<Text variant="body-sm">Loading palette…</Text>
			</Stack>
		);
	}

	const current = selected ? ( palette[ selected.origin ] || [] ).find( ( c ) => c.slug === selected.slug ) : null;

	const updateCurrent = ( changes ) => {
		setPalette( {
			...palette,
			[ selected.origin ]: palette[ selected.origin ].map( ( c ) => ( c.slug === selected.slug ? { ...c, ...changes } : c ) ),
		} );
		setDirty( true );
	};

	const addCustom = () => {
		const custom = palette.custom || [];
		const n = custom.length + 1;
		const entry = { slug: `custom-${ n }`, name: `Custom ${ n }`, color: '#888888' };
		setPalette( { ...palette, custom: [ ...custom, entry ] } );
		setSelected( { origin: 'custom', slug: entry.slug } );
		setDirty( true );
	};

	const save = async () => {
		setStatus( { kind: 'saving' } );
		try {
			const result = await app.callServerTool( {
				name: UPDATE_TOOL,
				arguments: { theme: palette.theme || [], custom: palette.custom || [] },
			} );
			if ( result.isError ) {
				throw new Error( result.content?.map( ( c ) => c.text ).join( ' ' ) || 'Save failed' );
			}
			const saved = result.structuredContent?.palette || palette;
			setPalette( saved );
			setDirty( false );
			setStatus( { kind: 'saved' } );
			await app.updateModelContext( {
				content: [ { type: 'text', text: `The user saved the colour palette. Current colours: ${ describe( saved ) }` } ],
				structuredContent: { palette: saved },
			} );
		} catch ( e ) {
			setStatus( { kind: 'error', message: e.message } );
		}
	};

	const tellAssistant = async () => {
		const res = await app.sendMessage( {
			role: 'user',
			content: [ { type: 'text', text: `I updated the site colours. They are now: ${ describe( palette ) }. Use these when you talk about the design.` } ],
		} );
		setStatus( res?.isError ? { kind: 'error', message: 'The host declined the message.' } : { kind: 'sent' } );
	};

	return (
		<Stack direction="column" gap="lg" style={ { padding: 'var(--wpds-dimension-padding-lg)', maxWidth: 560 } }>
			{ ORIGINS.map( ( { key, label } ) => (
				<Stack direction="column" gap="sm" key={ key } render={ <section /> }>
					<Text variant="heading-sm" render={ <h2 /> }>{ label }</Text>
					<ColorPalette
						colors={ palette[ key ] || [] }
						value={ selected?.origin === key ? current?.color : undefined }
						selectedSlug={ selected?.origin === key ? selected.slug : undefined }
						onChange={ ( color, index, slug ) => slug && setSelected( { origin: key, slug } ) }
						disableCustomColors
						clearable={ false }
						presentation="toggle-buttons"
						aria-label={ label }
					/>
				</Stack>
			) ) }

			{ current && (
				<Stack direction="column" gap="sm" render={ <section /> }>
					<InputControl label="Name" value={ current.name } onValueChange={ ( name ) => updateCurrent( { name } ) } />
					<ColorPicker color={ current.color } onChange={ ( color ) => updateCurrent( { color } ) } enableAlpha />
				</Stack>
			) }

			<Stack direction="row" gap="sm" align="center" wrap="wrap">
				<Button variant="primary" onClick={ save } disabled={ ! dirty || status.kind === 'saving' } isBusy={ status.kind === 'saving' } accessibleWhenDisabled __next40pxDefaultSize>
					Save to WordPress
				</Button>
				<Button variant="secondary" onClick={ addCustom } __next40pxDefaultSize>Add custom colour</Button>
				<Button variant="tertiary" onClick={ tellAssistant } disabled={ dirty } accessibleWhenDisabled __next40pxDefaultSize>Tell the assistant</Button>
			</Stack>

			<Status status={ status } />
		</Stack>
	);
}

createRoot( document.getElementById( 'root' ) ).render( <App /> );
