// A bare MCP Apps host for a browser tab, so the colour editor can be exercised
// against the real WordPress without a chat client. Tool calls go to the adapter's
// Streamable HTTP endpoint with the logged-in user's cookie and a REST nonce.
import { AppBridge, PostMessageTransport } from '@modelcontextprotocol/ext-apps/app-bridge';

const ENDPOINT = '/wp-json/mcp/mcp-adapter-default-server';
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
	nonce = await ( await fetch( '/wp-admin/admin-ajax.php?action=rest-nonce' ) ).text();
	log( 'nonce', nonce.slice( 0, 4 ) + '…' );
	log( 'initialize', await rpc( 'initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'dev-host', version: '0' } } ) );

	const read = await rpc( 'resources/read', { uri: 'ui://wordpress/color-palette.html' } );
	const html = read.contents[ 0 ].text;
	log( 'resources/read', { mimeType: read.contents[ 0 ].mimeType, bytes: html.length } );

	const iframe = document.getElementById( 'app' );
	const bridge = new AppBridge( null, { name: 'dev-host', version: '0' }, { serverTools: {} } );
	bridge.oncalltool = async ( params ) => {
		log( 'view -> tools/call', params );
		const result = await rpc( 'tools/call', params );
		log( 'tools/call result', { isError: result.isError, structuredContent: result.structuredContent } );
		return result;
	};
	bridge.onupdatemodelcontext = async ( params ) => {
		log( 'view -> ui/update-model-context', params );
		return {};
	};
	bridge.onmessage = async ( params ) => {
		log( 'view -> ui/message', params );
		return {};
	};
	bridge.oninitialized = async () => {
		const result = await rpc( 'tools/call', { name: 'design-get-color-palette', arguments: {} } );
		log( 'host -> tool-result', { isError: result.isError } );
		await bridge.sendToolResult( result );
	};

	iframe.srcdoc = html;
	await new Promise( ( resolve ) => iframe.addEventListener( 'load', resolve, { once: true } ) );
	await bridge.connect( new PostMessageTransport( iframe.contentWindow, iframe.contentWindow ) );
	log( 'bridge connected' );
}

main().catch( ( e ) => log( 'error', e.message ) );
