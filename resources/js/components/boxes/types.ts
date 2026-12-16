import type { ProductItem } from '@/components/editor/types';

/** A box as sent by BoxCatalogueController. */
export type CatalogueBox = ProductItem & { categories: string[] };

export type BoxCategory = { key: string; label: string; description: string; count: number };

export type BoxView = '3d' | 'flat';
