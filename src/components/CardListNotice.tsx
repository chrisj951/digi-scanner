import type { CardCatalogState } from '../cards/useCardCatalog.ts';
import { Notice } from './Notice';

type Props = { state: Exclude<CardCatalogState, { status: 'ready' }> };

/** Says why there is no card list yet. */
export function CardListNotice({ state }: Props) {
  if (state.status === 'loading') return <Notice message="Loading card list…" />;
  return (
    <Notice
      message="Could not download the card list. Check your connection."
      action={{ label: 'Try again', onPress: state.retry }}
    />
  );
}
