import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

type Props = { isSelected: boolean; style?: StyleProp<ViewStyle> };

/** Shows whether a card is selected. What it is on tells that to screen readers. */
export function SelectionMark({ isSelected, style }: Props) {
  return (
    <View aria-hidden style={[styles.mark, isSelected && styles.selected, style]}>
      {isSelected && (
        <Text style={styles.check} allowFontScaling={false}>
          ✓
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#b8c0cc',
    backgroundColor: '#10141c',
  },
  selected: { borderColor: '#ffb545', backgroundColor: '#ffb545' },
  check: { color: '#10141c', fontSize: 16, lineHeight: 20, fontWeight: '700' },
});
