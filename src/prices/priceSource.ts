import { binderloomPrices } from './binderloomPrices.ts';
import type { PriceSource } from './types.ts';

/**
 * Where the app gets its prices. To use another source, implement `PriceSource` and name it here.
 * The Windows app can only reach servers that are in `desktop/cardServers.json`.
 */
export const PRICE_SOURCE: PriceSource = binderloomPrices;
