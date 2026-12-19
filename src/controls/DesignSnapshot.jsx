// Read-only overview of a design: palettes, type, spacing and a sample rendered
// with the merged styles. Props in, nothing out.
import { ColorIndicator } from '@wordpress/components';
import { Stack, Text } from '@wordpress/ui';
import { presetList, resolveCss, styleFromNode } from './theme-json';

function Section( { title, children } ) {
	return (
		<Stack direction="column" gap="sm" render={ <section /> }>
			<Text variant="heading-sm" render={ <h2 /> }>{ title }</Text>
			{ children }
		</Stack>
	);
}

// A few typical pieces of a page, styled from theme.json the way the front end would be.
export function Sample( { styles, settings } ) {
	const el = ( name ) => styleFromNode( styles?.elements?.[ name ], settings );
	const root = styleFromNode( styles, settings );
	const heading = { ...el( 'heading' ), ...el( 'h2' ) };
	return (
		<div style={ { ...root, padding: 'var(--wpds-dimension-padding-lg)', borderRadius: 'var(--wpds-dimension-radius-md)', border: '1px solid var(--wpds-color-border-neutral)' } }>
			<div style={ { ...heading, margin: '0 0 0.5em' } }>Welcome to the site</div>
			<p style={ { margin: '0 0 1em' } }>
				Body text set in the site font, with <span style={ el( 'link' ) }>a link</span> in the middle of the sentence.
			</p>
			<span style={ { display: 'inline-block', border: 'none', ...el( 'button' ) } }>Read more</span>
		</div>
	);
}

export default function DesignSnapshot( { design } ) {
	const { settings, styles } = design;
	const colours = presetList( settings, 'color' ).filter( ( p ) => p.origin !== 'default' );
	const families = presetList( settings, 'font-family' );
	const sizes = presetList( settings, 'font-size' ).filter( ( p ) => p.origin !== 'default' );
	const spacing = presetList( settings, 'spacing' ).filter( ( p ) => p.origin !== 'default' );
	return (
		<Stack direction="column" gap="xl">
			<Section title="Preview">
				<Sample styles={ styles } settings={ settings } />
			</Section>
			<Section title="Colours">
				<Stack direction="row" gap="md" wrap="wrap">
					{ colours.map( ( c ) => (
						<Stack key={ `${ c.origin }-${ c.slug }` } direction="row" gap="xs" align="center">
							<ColorIndicator colorValue={ c.value } />
							<Text variant="body-sm">{ c.name }</Text>
							<Text variant="body-sm" style={ { color: 'var(--wpds-color-foreground-content-neutral-weak)' } }>{ c.value }</Text>
						</Stack>
					) ) }
				</Stack>
			</Section>
			<Section title="Fonts">
				<Stack direction="column" gap="xs">
					{ families.map( ( f ) => (
						<Stack key={ f.slug } direction="row" gap="md" align="baseline">
							<span style={ { fontFamily: f.value, fontSize: 20 } }>The quick brown fox</span>
							<Text variant="body-sm" style={ { color: 'var(--wpds-color-foreground-content-neutral-weak)' } }>{ f.name }</Text>
						</Stack>
					) ) }
				</Stack>
			</Section>
			<Section title="Font sizes">
				<Stack direction="row" gap="lg" align="baseline" wrap="wrap">
					{ sizes.map( ( s ) => (
						<Stack key={ s.slug } direction="column" gap="xs" align="center">
							<span style={ { fontSize: resolveCss( s.value, settings ), lineHeight: 1 } }>Aa</span>
							<Text variant="body-sm">{ s.name }</Text>
						</Stack>
					) ) }
				</Stack>
			</Section>
			<Section title="Spacing">
				<Stack direction="column" gap="xs">
					{ spacing.map( ( s ) => (
						<Stack key={ s.slug } direction="row" gap="sm" align="center">
							<span style={ { display: 'inline-block', width: s.value, height: 8, background: 'var(--wpds-color-background-brand)', borderRadius: 2 } } />
							<Text variant="body-sm">{ s.name } ({ s.value })</Text>
						</Stack>
					) ) }
				</Stack>
			</Section>
		</Stack>
	);
}
