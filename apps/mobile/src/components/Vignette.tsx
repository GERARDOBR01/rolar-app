// La viñeta de Ejercicio y Técnica: tu monito en el lugar que le toca a esa pose (el gym, el tapete), haciendo su movimiento
// (decisión 0068). Lo de aguantar por tiempo va quieto.
import type { Belt } from '@rolar/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Pose } from '@/figures';
import { sceneFor } from '@/lib/scenes';
import { radius } from '@/theme';

import { kindOfPose, SceneView } from './Scene';

export function Vignette({ pose, belt, height = 300, still }: { pose: Pose; belt: Belt; height?: number; still?: boolean }) {
  const [width, setWidth] = useState(0);
  return (
    <View style={[styles.box, { height }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && <SceneView scene={sceneFor(kindOfPose(pose))} pose={pose} belt={belt} width={width} height={height} moving={!still} />}
    </View>
  );
}

const styles = StyleSheet.create({ box: { borderRadius: radius.xl, overflow: 'hidden' } });
