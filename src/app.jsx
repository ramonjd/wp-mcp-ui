import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useApp } from '@modelcontextprotocol/ext-apps/react';
import { Button, ColorPalette, ColorPicker, TextControl } from '@wordpress/components';
import '@wordpress/components/build-style/style.css';

const UPDATE_TOOL = 'design-update-color-palette';
const EDITABLE_ORIGINS = [ 'theme', 'custom' ];

function describe( palette ) {
	return EDITABLE_ORIGINS.flatMap( ( origin ) =>
		( palette[ origin ] || [] ).map( ( c ) => `${ c.name } (${ origin }, slug ${ c.slug }): ${ c.color }` )
	).join( '; ' );
}

function App() {
	const [ palette, setPalette ] = useState( null );
	const [ selected, setSelected ] = useState( null );
	const [ status, setStatus ] = useState( { kind: 'idle' } );
	const [ dirty, setDirty ] = useState( false );

	const { app, isConnected, error } = useApp( {
		appInfo: { name: 'wordpress-color-palette', version: '0.1.0' },
		capabilities: {},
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
		return <p className="wpmcp-status is-error">Could not connect to the host: { error.message }</p>;
	}
	if ( ! isConnected || ! palette ) {
		return <p className="wpmcp-status">Loading palette…</p>;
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

	const tellClaude = async () => {
		const res = await app.sendMessage( {
			role: 'user',
			content: [ { type: 'text', text: `I updated the site colours. They are now: ${ describe( palette ) }. Use these when you talk about the design.` } ],
		} );
		setStatus( res?.isError ? { kind: 'error', message: 'The host declined the message.' } : { kind: 'sent' } );
	};

	return (
		<div className="wpmcp-app">
			{ EDITABLE_ORIGINS.map( ( origin ) => (
				<section className="wpmcp-origin" key={ origin }>
					<h2>{ origin === 'theme' ? 'Theme colours' : 'Custom colours' }</h2>
					<ColorPalette
						colors={ palette[ origin ] || [] }
						value={ selected?.origin === origin ? current?.color : undefined }
						selectedSlug={ selected?.origin === origin ? selected.slug : undefined }
						onChange={ ( color, index, slug ) => slug && setSelected( { origin, slug } ) }
						disableCustomColors
						clearable={ false }
						presentation="toggle-buttons"
						aria-label={ `${ origin } colours` }
					/>
				</section>
			) ) }

			{ current && (
				<section className="wpmcp-editor">
					<TextControl label="Name" value={ current.name } onChange={ ( name ) => updateCurrent( { name } ) } __nextHasNoMarginBottom __next40pxDefaultSize />
					<ColorPicker color={ current.color } onChange={ ( color ) => updateCurrent( { color } ) } enableAlpha />
				</section>
			) }

			<div className="wpmcp-actions">
				<Button variant="primary" onClick={ save } disabled={ ! dirty || status.kind === 'saving' } isBusy={ status.kind === 'saving' } __next40pxDefaultSize>
					Save to WordPress
				</Button>
				<Button variant="secondary" onClick={ addCustom } __next40pxDefaultSize>Add custom colour</Button>
				<Button variant="tertiary" onClick={ tellClaude } disabled={ dirty } __next40pxDefaultSize>Tell the assistant</Button>
				<span className={ `wpmcp-status${ status.kind === 'error' ? ' is-error' : '' }` }>
					{ status.kind === 'saving' && 'Saving…' }
					{ status.kind === 'saved' && 'Saved. A Global Styles revision was created.' }
					{ status.kind === 'sent' && 'Message sent.' }
					{ status.kind === 'error' && status.message }
				</span>
			</div>
		</div>
	);
}

createRoot( document.getElementById( 'root' ) ).render( <App /> );
