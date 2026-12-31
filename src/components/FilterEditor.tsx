import { Fragment, useState } from 'react';
import { Keyboard, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import {
  addCondition,
  describeCondition,
  removeCondition,
  type CardFilter,
} from '../cards/cardFilter.ts';
import { Button } from './Button';
import { ConditionPicker } from './ConditionPicker';

type Props = {
  catalog: CardCatalog;
  filter: CardFilter;
  onChange: (filter: CardFilter) => void;
};

/** Shows the conditions of a filter in boxes: AND within a box, and OR between them. */
export function FilterEditor({ catalog, filter, onChange }: Props) {
  /** The group that a condition is being chosen for, which may be a new one. */
  const [addingTo, setAddingTo] = useState<number | null>(null);

  /** Starts or stops choosing a condition. */
  function setPicking(group: number | null) {
    // A search field that keeps the focus behind the picker gets its keyboard back afterwards.
    Keyboard.dismiss();
    setAddingTo(group);
  }

  return (
    <View style={styles.editor}>
      {filter.map((conditions, group) => (
        <Fragment key={group}>
          {group > 0 && <Text style={styles.or}>OR</Text>}
          <View style={styles.group}>
            {conditions.map((condition, index) => {
              const description = describeCondition(condition);
              return (
                <Fragment key={index}>
                  {index > 0 && <Text style={styles.and}>AND</Text>}
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Remove filter ${description}`}
                    onPress={() => onChange(removeCondition(filter, group, index))}
                    style={styles.condition}
                  >
                    <Text style={styles.description}>{description}</Text>
                    <Text style={styles.symbol}>×</Text>
                  </TouchableOpacity>
                </Fragment>
              );
            })}
            <Button
              label="+ AND"
              accessibilityLabel={`Add a filter that cards must also match, group ${group + 1}`}
              variant="secondary"
              onPress={() => setPicking(group)}
            />
          </View>
        </Fragment>
      ))}
      <View style={styles.add}>
        <Button
          label={filter.length === 0 ? 'Add filter' : '+ OR'}
          accessibilityLabel={
            filter.length === 0 ? undefined : 'Add a filter that cards can match instead'
          }
          variant="secondary"
          onPress={() => setPicking(filter.length)}
        />
      </View>
      {addingTo !== null && (
        <ConditionPicker
          catalog={catalog}
          onPick={(condition) => {
            onChange(addCondition(filter, addingTo, condition));
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  editor: { gap: 8 },
  group: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#2a3242',
    borderRadius: 8,
  },
  or: { color: '#b8c0cc', fontSize: 15, fontWeight: '700', textAlign: 'center' },
  and: { color: '#b8c0cc', fontSize: 15, fontWeight: '700' },
  condition: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    maxWidth: '100%',
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#2a3242',
  },
  description: { flexShrink: 1, color: '#ffffff', fontSize: 16 },
  symbol: { color: '#b8c0cc', fontSize: 24, lineHeight: 28 },
  add: { alignItems: 'flex-start' },
});
