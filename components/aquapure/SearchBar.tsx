/**
 * Search Bar Component
 *
 * Reusable search input with a clear button for filtering AquaPure products.
 */

import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onSubmitSearch?: () => void;
}

export function SearchBar({
  value,
  onChangeText,
  placeholder = "Search RO purifiers, filters, spares...",
  onSubmitSearch,
}: SearchBarProps) {
  return (
    <View style={styles.container}>
      <Ionicons name="search-outline" size={20} color={AQUAPURE_COLORS.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmitSearch}
        returnKeyType="search"
        placeholder={placeholder}
        placeholderTextColor={AQUAPURE_COLORS.textLight}
        style={styles.input}
      />
      {value.length > 0 ? (
        <Pressable onPress={() => onChangeText("")} hitSlop={8}>
          <Ionicons name="close-circle" size={18} color={AQUAPURE_COLORS.textLight} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    paddingHorizontal: AQUAPURE_SPACING.md,
    height: 46,
    gap: AQUAPURE_SPACING.sm,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: AQUAPURE_COLORS.text,
  },
});
