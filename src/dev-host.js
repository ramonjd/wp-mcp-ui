// A bare MCP Apps host for a browser tab, so the views can be exercised against
// the real WordPress without a chat client. Tool calls go to the adapter's
// Streamable HTTP endpoint with the logged-in user's cookie and a REST nonce.
//
// Query parameters choose what to open:
//   ?view=design            resource ui://wordpress/design.html, opened by design-get-design (default)
//   ?view=palette           resource ui://wordpress/color-palette.html, opened by design-get-color-palette
//   ?view=picker&args=JSON  resource ui://wordpress/design-picker.html, opened by design-propose-design-options with args
//   ?view=edit&args=JSON    resource ui://wordpress/edit-design.html, opened by design-edit-design with args
import { AppBridge, PostMessageTransport } from '@modelcontextprotocol/ext-apps/app-bridge';

const ENDPOINT = '/wp-json/mcp/mcp-adapter-default-server';
const VIEWS = {
	design: { uri: 'ui://wordpress/design.html', tool: 'design-get-design' },
	palette: { uri: 'ui://wordpress/color-palette.html', tool: 'design-get-color-palette' },
	picker: { uri: 'ui://wordpress/design-picker.html', tool: 'design-propose-design-options' },
	edit: { uri: 'ui://wordpress/edit-design.html', tool: 'design-edit-design' },
};
const SAMPLE_PICKER_ARGS = {
	path: 'styles.elements.button.color.background',
	label: 'Button background',
	options: [
		{ label: 'Accent', value: 'var:preset|color|accent-1', rationale: 'Matches the accent colour already in the palette.' },
		{ label: 'Contrast', value: 'var:preset|color|contrast', rationale: 'The theme default.' },
		{ label: 'Deep navy', value: '#112233', rationale: 'A calmer, darker option.' },
	],
};

const log = ( label, data ) => {
	document.getElementById( 'log' ).textContent += `${ new Date().toLocaleTimeString() } ${ label } ${ data === undefined ? '' : JSON.stringify( data, null, 1 ) }\n\n`;
};

let nonce;
let sessionId;
let nextId = 1;

async function rpc( method, params ) {
	const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'X-WP-Nonce': nonce };
	if ( sessionId ) {
		headers[ 'Mcp-Session-Id' ] = sessionId;
	}
	const res = await fetch( ENDPOINT, { method: 'POST', headers, body: JSON.stringify( { jsonrpc: '2.0', id: nextId++, method, params } ) } );
	sessionId = res.headers.get( 'mcp-session-id' ) || sessionId;
	const body = await res.json();
	if ( body.error ) {
		throw new Error( `${ method }: ${ body.error.message }` );
	}
	return body.result;
}

async function main() {
	const params = new URLSearchParams( location.search );
	const view = VIEWS[ params.get( 'view' ) ] || VIEWS.design;
	let args = {};
	if ( view === VIEWS.picker ) {
		args = params.get( 'args' ) ? JSON.parse( params.get( 'args' ) ) : SAMPLE_PICKER_ARGS;
	}
	if ( view === VIEWS.edit ) {
		args = params.get( 'args' ) ? JSON.parse( params.get( 'args' ) ) : { section: 'colors' };
	}
	document.title = `Dev host: ${ view.tool }`;

	nonce = await ( await fetch( '/wp-admin/admin-ajax.php?action=rest-nonce' ) ).text();
	log( 'nonce', nonce.slice( 0, 4 ) + '…' );
	log( 'initialize', await rpc( 'initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'dev-host', version: '0' } } ) );

	const read = await rpc( 'resources/read', { uri: view.uri } );
	const html = read.contents[ 0 ].text;
	log( 'resources/read', { uri: view.uri, mimeType: read.contents[ 0 ].mimeType, bytes: html.length } );

	const iframe = document.getElementById( 'app' );
	const bridge = new AppBridge( null, { name: 'dev-host', version: '0' }, { serverTools: {} } );
	bridge.oncalltool = async ( p ) => {
		log( 'view -> tools/call', p );
		const result = await rpc( 'tools/call', p );
		log( 'tools/call result', { isError: result.isError, structuredContent: result.structuredContent } );
		return result;
	};
	bridge.onupdatemodelcontext = async ( p ) => {
		log( 'view -> ui/update-model-context', p );
		return {};
	};
	bridge.onmessage = async ( p ) => {
		log( 'view -> ui/message', p );
		return {};
	};
	bridge.oninitialized = async () => {
		log( 'host -> tools/call', { name: view.tool, arguments: args } );
		const result = await rpc( 'tools/call', { name: view.tool, arguments: args } );
		log( 'host -> tool-result', { isError: result.isError, content: result.isError ? result.content : undefined } );
		await bridge.sendToolResult( result );
	};

	iframe.srcdoc = html;
	await new Promise( ( resolve ) => iframe.addEventListener( 'load', resolve, { once: true } ) );
	await bridge.connect( new PostMessageTransport( iframe.contentWindow, iframe.contentWindow ) );
	log( 'bridge connected' );
}

main().catch( ( e ) => log( 'error', e.message ) );
