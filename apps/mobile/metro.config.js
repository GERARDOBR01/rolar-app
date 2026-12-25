// La configuración de siempre de Expo, más dos cosas: la vista en el navegador y, para las pruebas, los dobles.
// Con ROLAR_DOBLES=1 la app habla con una Supabase de mentira en memoria (dobles/supabase.ts) en vez de la de verdad;
// lo usan el recorrido en el emulador (tools/prueba/) y la vista en el navegador. Sin esa variable, nada cambia.
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// La vista en el navegador (guía web de expo-sqlite): la base del teléfono corre en WebAssembly y necesita memoria
// compartida, que el navegador solo da con estos encabezados. En el teléfono no cambia nada.
config.resolver.assetExts.push('wasm');
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  return middleware(req, res, next);
};

if (process.env.ROLAR_DOBLES === '1') {
  const real = path.resolve(__dirname, 'src/lib/supabase.ts');
  const doble = path.resolve(__dirname, 'dobles/supabase.ts');
  const webEntry = path.resolve(__dirname, 'dobles/entrada-web.js');
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    // En el navegador, antes de la app, la base del teléfono tiene que terminar de abrir (dobles/entrada-web.js).
    if (platform === 'web' && moduleName === 'expo-router/entry-classic' && context.originModulePath !== webEntry) {
      return { type: 'sourceFile', filePath: webEntry };
    }
    const found = context.resolveRequest(context, moduleName, platform);
    // La letra grande, también en el navegador (dobles/letra-web.js).
    const letra = platform === 'web' && found.type === 'sourceFile' && /react-native-web[\\/]dist[\\/](?:cjs[\\/])?exports[\\/](Text|TextInput|useWindowDimensions)[\\/]index\.js$/.exec(found.filePath);
    if (letra && !context.originModulePath.startsWith(path.resolve(__dirname, 'dobles'))) {
      return { type: 'sourceFile', filePath: path.resolve(__dirname, `dobles/letra-${letra[1]}.js`) };
    }
    return found.type === 'sourceFile' && found.filePath === real ? { type: 'sourceFile', filePath: doble } : found;
  };
}

module.exports = config;
