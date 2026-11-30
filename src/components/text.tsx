import type { ComponentRef, Ref } from "react";
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from "react-native";

// Plus Jakarta Sans comes as one font per weight, so the weight in a style picks the
// font family. (React Native can't do this for custom fonts on its own.)
export const FONT_FILES = {
  light: "PlusJakartaSans_300Light",
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extrabold: "PlusJakartaSans_800ExtraBold",
} as const;

function familyFor(weight: TextStyle["fontWeight"]): string {
  switch (String(weight ?? "400")) {
    case "100":
    case "200":
    case "300":
      return FONT_FILES.light;
    case "500":
      return FONT_FILES.medium;
    case "600":
      return FONT_FILES.semibold;
    case "700":
    case "bold":
      return FONT_FILES.bold;
    case "800":
    case "900":
      return FONT_FILES.extrabold;
    default:
      return FONT_FILES.regular;
  }
}

function withFont(style: StyleProp<TextStyle>): StyleProp<TextStyle> {
  const flat = StyleSheet.flatten(style);
  // An explicit font family in the style wins.
  if (flat?.fontFamily) return style;
  // fontWeight is reset so Android doesn't thicken the font a second time.
  return [
    style,
    { fontFamily: familyFor(flat?.fontWeight), fontWeight: "normal" },
  ];
}

/** Drop-in replacement for React Native's Text, set in Plus Jakarta Sans. */
export function Text({ style, ...rest }: TextProps) {
  return <RNText {...rest} style={withFont(style)} />;
}

/** What a ref to a TextInput holds, e.g. for `.focus()`. */
export type TextInputHandle = ComponentRef<typeof RNTextInput>;

/** Drop-in replacement for React Native's TextInput, set in Plus Jakarta Sans. */
export function TextInput({
  style,
  ...rest
}: TextInputProps & { ref?: Ref<TextInputHandle> }) {
  return <RNTextInput {...rest} style={withFont(style)} />;
}
