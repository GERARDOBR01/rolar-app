import useReal from 'react-native-web/dist/exports/useWindowDimensions';

import { letra } from './letra-web';

export default function useWindowDimensions() {
  return { ...useReal(), fontScale: letra() };
}
