import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/text";
import { useTheme } from "@/hooks/use-theme";
import { useCart } from "@/state/cart";

/** Round cart button with a badge counting the listings in the cart. */
export function CartButton({
  backgroundColor,
  tintColor,
  size = 38,
}: {
  backgroundColor: string;
  tintColor: string;
  size?: number;
}) {
  const theme = useTheme();
  const count = useCart().length;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        count > 0 ? `Cart, ${count} ${count === 1 ? "item" : "items"}` : "Cart"
      }
      onPress={() => router.push("/cart")}
      style={[
        styles.button,
        { width: size, height: size, borderRadius: size / 2, backgroundColor },
      ]}
    >
      <SymbolView
        name={{ ios: "cart", android: "shopping_cart", web: "shopping_cart" }}
        tintColor={tintColor}
        size={18}
      />
      {count > 0 && (
        <View
          style={[
            styles.badge,
            { backgroundColor: theme.coral, borderColor: backgroundColor },
          ]}
        >
          <Text style={[styles.badgeText, { color: "#FFFFFF" }]}>
            {count > 9 ? "9+" : count}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: "600",
  },
});
