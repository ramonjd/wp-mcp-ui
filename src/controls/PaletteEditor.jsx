// Edits the theme and custom colour palettes: pick a swatch, rename it, change
// its colour, add a custom one. Reports the whole palette on every change.
import { useState } from 'react';
import { Button, ColorPalette, ColorPicker } from '@wordpress/components';
import { InputControl, Stack, Text } from '@wordpress/ui';

const ORIGINS = [
	{ key: 'theme', label: 'Theme colours' },
	{ key: 'custom', label: 'Custom colours' },
];

export function describePalette( palette ) {
	return ORIGINS.flatMap( ( { key } ) =>
		( palette[ key ] || [] ).map( ( c ) => `${ c.name } (${ key }, slug ${ c.slug }): ${ c.color }` )
	).join( '; ' );
}

export default function PaletteEditor( { palette, onChange } ) {
	const [ selected, setSelected ] = useState( null );
	const current = selected ? ( palette[ selected.origin ] || [] ).find( ( c ) => c.slug === selected.slug ) : null;

	const updateCurrent = ( changes ) =>
		onChange( {
			...palette,
			[ selected.origin ]: palette[ selected.origin ].map( ( c ) => ( c.slug === selected.slug ? { ...c, ...changes } : c ) ),
		} );

	const addCustom = () => {
		const custom = palette.custom || [];
		const n = custom.length + 1;
		const entry = { slug: `custom-${ n }`, name: `Custom ${ n }`, color: '#888888' };
		onChange( { ...palette, custom: [ ...custom, entry ] } );
		setSelected( { origin: 'custom', slug: entry.slug } );
	};

	return (
		<Stack direction="column" gap="lg">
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
			<div>
				<Button variant="secondary" onClick={ addCustom } __next40pxDefaultSize>Add custom colour</Button>
			</div>
		</Stack>
	);
}
