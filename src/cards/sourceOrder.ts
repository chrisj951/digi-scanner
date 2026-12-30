import { aegisPreviews, aegisScans } from './aegisPhotos.ts';
import { aegisSource } from './aegisSource.ts';
import { digimonCardIoSource } from './digimonCardIoSource.ts';
import { officialPhotos } from './officialPhotos.ts';
import type { PhotoSource } from './photoSources.ts';
import type { CardSource } from './types.ts';

/*
 * Which source to prefer for what: the first one that has it is used. To change that, reorder these
 * lists. They were compared in December 2026, see "Sources" in the README. After changing the order
 * of the card lists, raise VERSION in `cardStore.ts`, so that phones download them again.
 */

/** Images. The Windows app can only reach servers that are in `desktop/cardServers.json`. */
export const PHOTO_SOURCES: PhotoSource[] = [aegisScans, officialPhotos, aegisPreviews];

/** Colors, level, DP, costs, traits and so on. */
export const STATS_SOURCES: CardSource[] = [aegisSource, digimonCardIoSource];

/**
 * Names and effects. The first one has to be reachable for a new card list. Collections, and the
 * names for TCGplayer, are based on the names of digimoncard.io.
 */
export const TEXT_SOURCES: CardSource[] = [digimonCardIoSource, aegisSource];
