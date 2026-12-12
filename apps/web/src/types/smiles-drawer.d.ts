/** The parts of smiles-drawer (no bundled types) the SMILES lab uses. */
declare module 'smiles-drawer' {
  type ParseSuccess = (tree: unknown) => void;
  type ParseError = (error: unknown) => void;
  interface SvgDrawer {
    draw(tree: unknown, target: SVGElement, themeName?: string): SVGElement;
  }
  const SmilesDrawer: {
    parse(smiles: string, success: ParseSuccess, error?: ParseError): void;
    SvgDrawer: new (options?: Record<string, unknown>) => SvgDrawer;
  };
  export default SmilesDrawer;
}
