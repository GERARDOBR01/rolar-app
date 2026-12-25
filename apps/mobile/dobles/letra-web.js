// La letra grande del teléfono, en el navegador: react-native-web siempre dice fontScale 1 y no agranda nada. Con
// `window.__LETRA` (LETRA=1.3 en .claude/skills/verificar/web.cjs) cada texto crece como en Android, con su tope.
import React from 'react';
import StyleSheet from 'react-native-web/dist/exports/StyleSheet';

export const letra = () => globalThis.__LETRA ?? 1;

export function grande(Real, base) {
  return React.forwardRef((props, ref) => {
    const max = props.maxFontSizeMultiplier;
    const by = props.allowFontScaling === false ? 1 : Math.min(letra(), max >= 1 ? max : Infinity);
    if (by === 1) return React.createElement(Real, { ...props, ref });
    const flat = StyleSheet.flatten(props.style) ?? {};
    const style = { ...flat, ...(base && !flat.fontSize ? { fontSize: base * by } : {}) };
    for (const k of ['fontSize', 'lineHeight', 'letterSpacing']) if (typeof flat[k] === 'number') style[k] = flat[k] * by;
    return React.createElement(Real, { ...props, style, ref });
  });
}
