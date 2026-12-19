// Every Global Styles value the controls can edit, one entry per theme.json path.
// `kind` picks the ValueControl component. `section` is where the property lives;
// `alsoIn` lists other sections that show it too, so `colors` gathers every colour.
// includes/abilities.php keeps the same paths and sections in PROPERTIES; change
// both together.

export const SECTIONS = [
	{ key: 'colors', label: 'Colours' },
	{ key: 'typography', label: 'Typography' },
	{ key: 'headings', label: 'Headings' },
	{ key: 'buttons', label: 'Buttons' },
	{ key: 'links', label: 'Links' },
	{ key: 'background', label: 'Background' },
];

export const PROPERTIES = [
	{ path: 'styles.color.text', label: 'Text colour', kind: 'color', section: 'colors' },
	{ path: 'styles.color.background', label: 'Background colour', kind: 'color', section: 'colors' },

	{ path: 'styles.typography.fontFamily', label: 'Font family', kind: 'fontFamily', section: 'typography' },
	{ path: 'styles.typography.fontSize', label: 'Font size', kind: 'fontSize', section: 'typography' },
	{ path: 'styles.typography.fontWeight', label: 'Font weight', kind: 'fontWeight', section: 'typography' },
	{ path: 'styles.typography.lineHeight', label: 'Line height', kind: 'number', section: 'typography' },
	{ path: 'styles.typography.letterSpacing', label: 'Letter spacing', kind: 'length', section: 'typography' },
	{ path: 'styles.typography.textTransform', label: 'Letter case', kind: 'textTransform', section: 'typography' },

	{ path: 'styles.elements.heading.color.text', label: 'Text colour', kind: 'color', section: 'headings', alsoIn: [ 'colors' ] },
	{ path: 'styles.elements.heading.typography.fontFamily', label: 'Font family', kind: 'fontFamily', section: 'headings' },
	{ path: 'styles.elements.heading.typography.fontSize', label: 'Font size', kind: 'fontSize', section: 'headings' },
	{ path: 'styles.elements.heading.typography.fontWeight', label: 'Font weight', kind: 'fontWeight', section: 'headings' },
	{ path: 'styles.elements.heading.typography.lineHeight', label: 'Line height', kind: 'number', section: 'headings' },
	{ path: 'styles.elements.heading.typography.letterSpacing', label: 'Letter spacing', kind: 'length', section: 'headings' },
	{ path: 'styles.elements.heading.typography.textTransform', label: 'Letter case', kind: 'textTransform', section: 'headings' },

	{ path: 'styles.elements.button.color.text', label: 'Text colour', kind: 'color', section: 'buttons', alsoIn: [ 'colors' ] },
	{ path: 'styles.elements.button.color.background', label: 'Background colour', kind: 'color', section: 'buttons', alsoIn: [ 'colors' ] },
	{ path: 'styles.elements.button.typography.fontFamily', label: 'Font family', kind: 'fontFamily', section: 'buttons' },
	{ path: 'styles.elements.button.typography.fontSize', label: 'Font size', kind: 'fontSize', section: 'buttons' },
	{ path: 'styles.elements.button.typography.fontWeight', label: 'Font weight', kind: 'fontWeight', section: 'buttons' },
	{ path: 'styles.elements.button.typography.letterSpacing', label: 'Letter spacing', kind: 'length', section: 'buttons' },
	{ path: 'styles.elements.button.typography.textTransform', label: 'Letter case', kind: 'textTransform', section: 'buttons' },
	{ path: 'styles.elements.button.border.radius', label: 'Corner radius', kind: 'length', section: 'buttons' },

	{ path: 'styles.elements.link.color.text', label: 'Text colour', kind: 'color', section: 'links', alsoIn: [ 'colors' ] },
	{ path: 'styles.elements.link.typography.textDecoration', label: 'Underline', kind: 'textDecoration', section: 'links' },

	{ path: 'styles.background.backgroundImage', label: 'Background image', kind: 'image', section: 'background' },
];
