import { toTcgplayerName } from '../cards/tcgplayer.ts';
import type { Collection } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { ChoiceDialog } from './ChoiceDialog';
import { formatCardNumber } from './formatCardNumber.ts';
import { formatCards } from './formatCount.ts';

type Props = {
  from: Collection;
  scanIds: number[];
  /** The other collections. */
  targets: Collection[];
  onMoved: () => void;
  onClose: () => void;
};

/** Asks which collection to put cards of another one in, and moves them there. */
export function MoveDialog({ from, scanIds, targets, onMoved, onClose }: Props) {
  const { move } = useCollections();
  const cards = from.scans.filter(({ id }) => scanIds.includes(id)).map(({ card }) => card);
  const isOne = cards.length === 1;
  return (
    <ChoiceDialog
      title={`Move ${isOne ? toTcgplayerName(cards[0]) : formatCards(cards.length)} to which collection?`}
      message={
        isOne
          ? `${toTcgplayerName(cards[0])}, ${formatCardNumber(cards[0])}`
          : 'They keep their order, so the lowest one goes on that stack first.'
      }
      choices={targets.map(({ id, name }) => ({
        key: id,
        title: name,
        note: 'On top of the stack',
        onPress: () => {
          move(from.id, scanIds, id);
          onMoved();
        },
      }))}
      onClose={onClose}
    />
  );
}
