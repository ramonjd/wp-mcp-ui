// One registry entry as an editable row: label, override badges, Reset, and the
// control. Reads the merged value from design plus patch and reports a new patch.
import { Button } from '@wordpress/components';
import { Badge, Stack, Text } from '@wordpress/ui';
import ValueControl from './ValueControl';
import { getAt, mergePatch, setAt } from './theme-json';

export default function PropertyRow( { property, design, patch, onChange, media, onUpload } ) {
	const path = property.path.split( '.' );
	const value = getAt( mergePatch( design, patch ), path );
	const pendingValue = getAt( patch, path );
	const overridden = getAt( design.user, path ) !== undefined;
	return (
		<Stack direction="column" gap="xs">
			<Stack direction="row" gap="sm" align="center" justify="space-between">
				{ /* FontSizePicker always shows its own "Font size" label. */ }
				<Text variant="body-sm" style={ { fontWeight: 500 } }>{ property.kind === 'fontSize' ? '' : property.label }</Text>
				<Stack direction="row" gap="xs" align="center">
					{ pendingValue !== undefined && <Badge intent="informational">Unsaved</Badge> }
					{ overridden && pendingValue === undefined && <Badge>Changed from theme</Badge> }
					{ ( overridden || pendingValue !== undefined ) && (
						<Button variant="tertiary" size="small" onClick={ () => onChange( setAt( patch, path, overridden ? null : undefined ) ) }>
							Reset
						</Button>
					) }
				</Stack>
			</Stack>
			<ValueControl
				kind={ property.kind }
				label={ property.label }
				hideLabelFromVision
				value={ value }
				settings={ design.settings }
				media={ media }
				onUpload={ onUpload }
				onChange={ ( v ) => onChange( setAt( patch, path, v ?? null ) ) }
			/>
		</Stack>
	);
}
