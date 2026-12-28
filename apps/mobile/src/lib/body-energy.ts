// Cómo llegas hoy según tu sueño y tu pulso (Health Connect), si lo conectaste en Tú. En un solo lugar: Hoy, Comida y el entrenador
// arman el día con lo mismo. Antes solo Hoy lo leía, y en un día de poca energía Comida contaba un entreno que Hoy ya no proponía.
import { energyFromBody } from '@rolar/core';
import { useEffect, useState } from 'react';

import { readBody } from './health';

export function useBodyEnergy(today: string, connected: boolean): ReturnType<typeof energyFromBody> {
  const [body, setBody] = useState<ReturnType<typeof energyFromBody>>(null);
  useEffect(() => {
    let off = false;
    (connected ? readBody(today) : Promise.resolve(null)).then((b) => !off && setBody(b ? energyFromBody(b) : null));
    return () => {
      off = true;
    };
  }, [connected, today]);
  return body;
}
