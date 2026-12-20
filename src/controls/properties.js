// Every Global Styles value the controls can edit lives in properties.json, one
// entry per theme.json path, so the plugin's PHP validates against the same list.
// `kind` picks the ValueControl component. `section` is where the property lives;
// `alsoIn` lists other sections that show it too, so `colors` gathers every colour.
import data from './properties.json';

export const SECTIONS = data.sections;
export const PROPERTIES = data.properties;

export const inSection = ( property, section ) => property.section === section || !! property.alsoIn?.includes( section );

// A scope is { section?, paths?, together? }: what a small editor shows.
export const inScope = ( property, { section, paths = [] } ) => inSection( property, section ) || paths.includes( property.path );
