import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const kb = ( s ) => `${ ( Buffer.byteLength( s ) / 1024 ).toFixed( 0 ) } KB`;

async function bundleIntoHtml( entry, template, out ) {
	const result = await build( {
		entryPoints: [ entry ],
		bundle: true,
		write: false,
		minify: true,
		format: 'iife',
		target: [ 'es2020' ],
		jsx: 'automatic',
		define: { 'process.env.NODE_ENV': '"production"' },
		outdir: 'build',
		logLevel: 'warning',
	} );

	const js = result.outputFiles.filter( ( f ) => f.path.endsWith( '.js' ) ).map( ( f ) => f.text ).join( '\n' );
	const css = result.outputFiles.filter( ( f ) => f.path.endsWith( '.css' ) ).map( ( f ) => f.text ).join( '\n' );

	// Replacement callbacks, because a string replacement expands `$'` and friends found in minified code.
	const html = ( await readFile( template, 'utf8' ) )
		.replace( '<!-- CSS -->', () => `<style>${ css }</style>` )
		.replace( '<!-- JS -->', () => `<script>${ js.replace( /<\/script/gi, '<\\/script' ) }</script>` );

	await mkdir( 'build', { recursive: true } );
	await writeFile( out, html );
	console.log( `${ out } ${ kb( html ) } (js ${ kb( js ) }, css ${ kb( css ) })` );
}

await bundleIntoHtml( 'src/app.jsx', 'src/index.html', 'build/color-palette.html' );
await bundleIntoHtml( 'src/dev-host.js', 'src/dev-host.html', 'build/dev-host.html' );
