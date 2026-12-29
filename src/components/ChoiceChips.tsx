import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type Props<T extends string> = {
  options: { value: T; label: string }[];
  selected?: T;
  onSelect: (value: T) => void;
};

/** A few options to pick one from, as many next to each other as fit. */
export function ChoiceChips<T extends string>({ options, selected, onSelect }: Props<T>) {
  return (
    <View style={styles.chips}>
      {options.map(({ value, label }) => {
        const isSelected = value === selected;
        return (
          <TouchableOpacity
            key={value}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(value)}
            style={[styles.chip, isSelected && styles.selected]}
          >
            <Text style={[styles.label, isSelected && styles.selectedLabel]}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#4a5468',
    borderRadius: 24,
  },
  selected: { borderColor: '#ffb545', backgroundColor: '#ffb545' },
  label: { color: '#ffffff', fontSize: 16 },
  selectedLabel: { color: '#10141c', fontWeight: '600' },
});
