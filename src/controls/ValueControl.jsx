// One control for one theme.json value. The kind decides the component; the
// value and onChange always speak theme.json (hex, var:preset|…, CSS lengths).
// For images the host supplies the media list and, if it can, onUpload: a file in,
// a promise of { id, url, alt, title } out. Without onUpload there is no upload button.
import {
	Button,
	ColorPalette,
	FontSizePicker,
	FormFileUpload,
	__experimentalUnitControl as UnitControl,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { InputControl, SelectControl, Stack } from '@wordpress/ui';
import { parsePreset, presetList, presetRef, resolvePreset } from './theme-json';

const WEIGHTS = [ '100', '200', '300', '400', '500', '600', '700', '800', '900' ];
const TRANSFORMS = [ 'none', 'uppercase', 'lowercase', 'capitalize' ];
const DECORATIONS = [ 'none', 'underline', 'line-through' ];
const DEFAULT_ITEM = { value: '', label: 'Theme default' };

const isSimpleLength = ( v ) => v === undefined || v === '' || /^-?\d*\.?\d+[a-z%]*$/.test( v );

function Select( { label, hideLabelFromVision, value, onChange, items } ) {
	const all = [ DEFAULT_ITEM, ...items ];
	if ( value && ! all.some( ( i ) => i.value === value ) ) {
		all.push( { value, label: value } );
	}
	return (
		<SelectControl
			label={ label }
			hideLabelFromVision={ hideLabelFromVision }
			items={ all }
			value={ all.find( ( i ) => i.value === ( value ?? '' ) ) ?? DEFAULT_ITEM }
			onValueChange={ ( item ) => onChange( item?.value || undefined ) }
		/>
	);
}

export default function ValueControl( { kind, label, hideLabelFromVision, value, onChange, settings, media = [], onUpload } ) {
	switch ( kind ) {
		case 'color': {
			const groups = [ 'theme', 'custom', 'default' ]
				.map( ( origin ) => ( {
					name: `${ origin[ 0 ].toUpperCase() }${ origin.slice( 1 ) }`,
					colors: presetList( settings, 'color' ).filter( ( p ) => p.origin === origin ).map( ( p ) => ( { slug: p.slug, name: p.name, color: p.value } ) ),
				} ) )
				.filter( ( g ) => g.colors.length );
			return (
				<ColorPalette
					colors={ groups }
					value={ resolvePreset( value, settings ) }
					selectedSlug={ parsePreset( value )?.slug }
					onChange={ ( color, index, slug ) => onChange( slug ? presetRef( 'color', slug ) : color ) }
					clearable
					enableAlpha
					presentation="toggle-buttons"
					aria-label={ label }
				/>
			);
		}
		case 'fontFamily':
			return (
				<Select
					label={ label }
					hideLabelFromVision={ hideLabelFromVision }
					value={ parsePreset( value ) ? presetRef( 'font-family', parsePreset( value ).slug ) : value }
					onChange={ onChange }
					items={ presetList( settings, 'font-family' ).map( ( p ) => ( { value: presetRef( 'font-family', p.slug ), label: p.name } ) ) }
				/>
			);
		case 'fontSize':
			return (
				<FontSizePicker
					fontSizes={ presetList( settings, 'font-size' ).map( ( p ) => ( { slug: p.slug, name: p.name, size: p.value } ) ) }
					value={ resolvePreset( value, settings ) }
					onChange={ ( size, item ) => onChange( item?.slug ? presetRef( 'font-size', item.slug ) : size ) }
					withReset={ false }
					__next40pxDefaultSize
				/>
			);
		case 'fontWeight':
			return <Select label={ label } hideLabelFromVision={ hideLabelFromVision } value={ value } onChange={ onChange } items={ WEIGHTS.map( ( w ) => ( { value: w, label: w } ) ) } />;
		case 'textTransform':
			return <Select label={ label } hideLabelFromVision={ hideLabelFromVision } value={ value } onChange={ onChange } items={ TRANSFORMS.map( ( w ) => ( { value: w, label: w } ) ) } />;
		case 'textDecoration':
			return <Select label={ label } hideLabelFromVision={ hideLabelFromVision } value={ value } onChange={ onChange } items={ DECORATIONS.map( ( w ) => ( { value: w, label: w } ) ) } />;
		case 'number':
			if ( value !== undefined && value !== '' && Number.isNaN( Number( value ) ) ) {
				break;
			}
			return (
				<NumberControl
					label={ label }
					hideLabelFromVision={ hideLabelFromVision }
					value={ value ?? '' }
					onChange={ ( v ) => onChange( v === '' ? undefined : String( v ) ) }
					step={ 0.1 }
					min={ 0 }
					__next40pxDefaultSize
				/>
			);
		case 'image':
			return (
				<Stack direction="column" gap="sm">
					<InputControl
						label={ label }
						hideLabelFromVision={ hideLabelFromVision }
						type="url"
						placeholder="https://"
						value={ value?.url ?? '' }
						onValueChange={ ( url ) => onChange( url ? { url, source: 'url' } : undefined ) }
					/>
					<Stack direction="row" gap="sm" wrap="wrap" align="center">
						{ onUpload && (
							<FormFileUpload
								accept="image/*"
								onClick={ ( event ) => ( event.target.value = '' ) }
								onChange={ ( event ) => {
									const file = event.currentTarget.files?.[ 0 ];
									if ( file ) {
										// A failed upload is reported by the host; the value stays as it was.
										onUpload( file ).then( ( image ) => onChange( { url: image.url, id: image.id, source: 'file', title: image.title } ), () => {} );
									}
								} }
								variant="secondary"
								__next40pxDefaultSize
							>
								Upload
							</FormFileUpload>
						) }
						{ media.map( ( image ) => (
							<Button
								key={ image.id }
								label={ image.title || image.alt || image.url }
								isPressed={ value?.url === image.url }
								onClick={ () => onChange( { url: image.url, id: image.id, source: 'file', title: image.title } ) }
								style={ { padding: 2, height: 'auto' } }
							>
								<img src={ image.url } alt="" width={ 64 } height={ 64 } style={ { display: 'block', objectFit: 'cover' } } />
							</Button>
						) ) }
					</Stack>
				</Stack>
			);
		case 'length':
			if ( ! isSimpleLength( value ) ) {
				break;
			}
			return (
				<UnitControl
					label={ label }
					hideLabelFromVision={ hideLabelFromVision }
					value={ value ?? '' }
					onChange={ ( v ) => onChange( v || undefined ) }
					__next40pxDefaultSize
				/>
			);
	}
	// Anything the typed controls cannot represent, such as calc(), stays editable as text.
	return <InputControl label={ label } hideLabelFromVision={ hideLabelFromVision } value={ value ?? '' } onValueChange={ ( v ) => onChange( v || undefined ) } />;
}
