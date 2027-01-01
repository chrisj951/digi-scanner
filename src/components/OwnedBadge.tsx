import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

type Props = {
  count: number;
  /** Where it is on the image. */
  style: StyleProp<ViewStyle>;
};

/** Shows how many copies of a card are owned, on a corner of its image. Nothing if there are none. */
export function OwnedBadge({ count, style }: Props) {
  if (count === 0) return null;
  return (
    <View style={[styles.badge, style]}>
      <Text style={styles.count} maxFontSizeMultiplier={1.3}>
        {count}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    minWidth: 22,
    alignItems: 'center',
    paddingHorizontal: 5,
    borderRadius: 13,
    // Sets it apart from the image.
    borderWidth: 2,
    borderColor: '#10141c',
    backgroundColor: '#ffb545',
  },
  count: {
    color: '#10141c',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
