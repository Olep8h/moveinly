/**
 * The canvas's code (Konva), loaded apart from the editor. The projects page asks for it while the
 * pointer rests on a project's card or the card has the focus (A1, owner 2026-12-05), so the canvas
 * is ready, or nearly, when the project opens; asked twice, it loads once.
 */
export const loadEditorCanvas = () => import('./EditorCanvas')
