import type { ReactNode } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import type { Card } from '../cards/types.ts';
import { CardThumbnail } from './CardThumbnail';
import type { Point } from './FlyoutMenu';

type Props = {
  title: string;
  detail: string;
  /** Shown before the detail. */
  icon?: ReactNode;
  /** Smaller text below the title. */
  note?: string;
  /** Shown as an image in a taller row. Null keeps its place empty, and without it there is none. */
  card?: Card | null;
  onPress: () => void;
  /** Receives where the row was pressed, to open a menu there. */
  onLongPress?: (point: Point) => void;
};

/** A row that opens something. */
export function ListRow({ title, detail, icon, note, card, onPress, onLongPress }: Props) {
  const isLarge = card !== undefined;
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={
        onLongPress &&
        (({ nativeEvent }) => onLongPress({ x: nativeEvent.pageX, y: nativeEvent.pageY }))
      }
      style={[styles.row, isLarge && styles.largeRow]}
    >
      {isLarge && <CardThumbnail card={card} isLarge />}
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        {!!note && <Text style={styles.note}>{note}</Text>}
      </View>
      {icon}
      <Text style={styles.detail}>{detail}</Text>
      <Text style={styles.arrow}>›</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#2a3242',
  },
  largeRow: { minHeight: 84, gap: 16 },
  texts: { flex: 1 },
  title: { color: '#ffffff', fontSize: 18 },
  note: { color: '#b8c0cc', fontSize: 15, lineHeight: 21, marginTop: 2 },
  detail: { color: '#ffb545', fontSize: 16, fontVariant: ['tabular-nums'] },
  arrow: { color: '#b8c0cc', fontSize: 22 },
});
