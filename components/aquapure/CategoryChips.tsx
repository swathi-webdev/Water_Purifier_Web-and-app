/**
 * Category Filter Chips Component
 *
 * Horizontal scrollable pills allowing customers to filter products by "All"
 * or any of the 7 AquaPure product categories.
 */

import React from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";
import { PRODUCT_CATEGORIES, type ProductCategoryName } from "../../data/catalogData";

export type CategoryFilterValue = "All" | ProductCategoryName;

interface CategoryChipsProps {
  selectedCategory: CategoryFilterValue;
  onSelectCategory: (category: CategoryFilterValue) => void;
}

export function CategoryChips({
  selectedCategory,
  onSelectCategory,
}: CategoryChipsProps) {
  const filterOptions: CategoryFilterValue[] = [
    "All",
    ...PRODUCT_CATEGORIES.map((category) => category.name),
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}>
      {filterOptions.map((categoryName) => {
        const isSelected = selectedCategory === categoryName;
        return (
          <Pressable
            key={categoryName}
            onPress={() => onSelectCategory(categoryName)}
            style={[styles.chip, isSelected && styles.chipSelected]}>
            <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
              {categoryName}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingVertical: AQUAPURE_SPACING.xs,
    gap: AQUAPURE_SPACING.sm,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: AQUAPURE_RADIUS.full,
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
  },
  chipSelected: {
    backgroundColor: AQUAPURE_COLORS.primary,
    borderColor: AQUAPURE_COLORS.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.textMuted,
  },
  chipTextSelected: {
    color: AQUAPURE_COLORS.secondary,
  },
});
