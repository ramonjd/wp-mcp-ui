// The thin layer between the controls and the MCP host: connect, receive the
// tool result that opened the view, call tools, tell the model what changed.
import { useApp } from '@modelcontextprotocol/ext-apps/react';
import { Notice, Spinner, Stack, Text } from '@wordpress/ui';
import '@wordpress/theme/design-tokens.css';
import '@wordpress/components/build-style/style.css';

export const TOOLS = {
	getDesign: 'design-get-design',
	updateDesign: 'design-update-design',
	revertDesign: 'design-revert-design',
	updatePalette: 'design-update-color-palette',
	listMedia: 'design-list-media',
	uploadMedia: 'design-upload-media',
};

export function useHost( name, onToolResult ) {
	return useApp( {
		appInfo: { name, version: '0.2.0' },
		capabilities: { availableDisplayModes: [ 'inline' ] },
		onAppCreated: ( app ) => {
			app.ontoolresult = ( result ) => {
				if ( result?.structuredContent ) {
					onToolResult( result.structuredContent );
				}
			};
		},
	} );
}

// Calls a tool and turns an isError result into a thrown Error with the server's text.
export async function callTool( app, name, args ) {
	const result = await app.callServerTool( { name, arguments: args } );
	if ( result.isError ) {
		throw new Error( result.content?.map( ( c ) => c.text ).join( ' ' ) || `${ name } failed` );
	}
	return result.structuredContent;
}

export function tellModel( app, text, structuredContent ) {
	return app.updateModelContext( { content: [ { type: 'text', text } ], structuredContent } );
}

export function Frame( { children, maxWidth = 640 } ) {
	return (
		<Stack direction="column" gap="lg" style={ { padding: 'var(--wpds-dimension-padding-lg)', maxWidth } }>
			{ children }
		</Stack>
	);
}

export function Loading( { error, text } ) {
	if ( error ) {
		return (
			<Notice.Root intent="error">
				<Notice.Description>Could not connect to the host: { error.message }</Notice.Description>
			</Notice.Root>
		);
	}
	return (
		<Stack direction="row" gap="sm" align="center" style={ { padding: 'var(--wpds-dimension-padding-lg)' } }>
			<Spinner />
			<Text variant="body-sm">{ text }</Text>
		</Stack>
	);
}

export function Status( { status } ) {
	if ( status.kind === 'saving' ) {
		return (
			<Stack direction="row" gap="sm" align="center">
				<Spinner />
				<Text variant="body-sm">Saving…</Text>
			</Stack>
		);
	}
	if ( status.kind === 'idle' ) {
		return null;
	}
	return (
		<Notice.Root intent={ status.kind === 'error' ? 'error' : 'success' }>
			<Notice.Description>{ status.message }</Notice.Description>
		</Notice.Root>
	);
}
