// ---------------------------------------------------------------
// window sizes for the layout tests: Safari 27.1 on iPhone Duo,
// from WebKit's published table (CSS pixels, toolbar showing)
// ---------------------------------------------------------------

/** the layout size the app should pick at a given window width */
export type LayoutSize = 'compact' | 'medium' | 'expanded';

/** a named window size and the layout size expected at it */
export interface Viewport
{
    name: string;
    width: number;
    height: number;
    layout: LayoutSize;
}

/** the five iPhone Duo window sizes, smallest width first */
export const DUO_VIEWPORTS: readonly Viewport[] = [
    { name: 'outer upright', width: 382, height: 580, layout: 'compact' },
    { name: 'split view', width: 385, height: 571, layout: 'compact' },
    { name: 'outer sideways', width: 594, height: 368, layout: 'compact' },
    { name: 'inner upright', width: 669, height: 867, layout: 'medium' },
    { name: 'inner sideways', width: 951, height: 585, layout: 'expanded' },
];
