// Shows two to four candidate values for one theme.json path, previews the
// selected one in place, and reports the choice. Saving is the caller's job.
import { ColorIndicator } from '@wordpress/components';
import { RadioGroupControl, Stack, Text } from '@wordpress/ui';
import { Sample } from './DesignSnapshot';
import { mergePatch, pathToPatch, presetLabel, resolveCss } from './theme-json';

function kindOf( path ) {
	const parts = path.split( '.' );
	const last = parts[ parts.length - 1 ];
	if ( parts.includes( 'color' ) ) return 'color';
	if ( last === 'fontFamily' ) return 'fontFamily';
	if ( last === 'fontSize' ) return 'fontSize';
	return 'text';
}

function Swatch( { kind, value, settings } ) {
	const css = resolveCss( value, settings );
	if ( kind === 'color' ) return <ColorIndicator colorValue={ css } />;
	if ( kind === 'fontFamily' ) return <span style={ { fontFamily: css, fontSize: 18, lineHeight: 1 } }>Aa</span>;
	if ( kind === 'fontSize' ) return <span style={ { fontSize: css, lineHeight: 1 } }>Aa</span>;
	return null;
}

export default function OptionPicker( { label, path, options, current, settings, styles, value, onChange, disabled } ) {
	const kind = kindOf( path );
	const previewStyles = value ? mergePatch( styles, pathToPatch( path, value ).styles || {} ) : styles;
	return (
		<Stack direction="column" gap="lg">
			<Stack direction="row" gap="lg" wrap="wrap">
				{ options.map( ( o ) => (
					<Stack key={ o.value } direction="row" gap="xs" align="center">
						<Swatch kind={ kind } value={ o.value } settings={ settings } />
						<Text variant="body-sm">{ o.label }</Text>
					</Stack>
				) ) }
			</Stack>
			<RadioGroupControl
				label={ label }
				description={ current ? `Currently ${ presetLabel( current, settings ) }.` : undefined }
				items={ options.map( ( o ) => ( {
					value: o.value,
					label: `${ o.label } · ${ presetLabel( o.value, settings ) }`,
					description: o.rationale,
				} ) ) }
				value={ value ?? null }
				onValueChange={ onChange }
				disabled={ disabled }
			/>
			{ path.startsWith( 'styles.' ) && <Sample styles={ previewStyles } settings={ settings } /> }
		</Stack>
	);
}
