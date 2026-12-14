import { SymbolView } from "expo-symbols";
import { Pressable } from "react-native";

import { formatNaira } from "@/constants/currency";
import { useBalanceHidden } from "@/hooks/use-balance-hidden";

/** The balance as shown on a card: masked while hidden, "..." while loading. */
export function useBalanceText(balance: number | undefined) {
  const [hidden] = useBalanceHidden();
  if (hidden) return "₦****";
  return balance === undefined ? "..." : formatNaira(balance);
}

/** Eye button that shows or hides the wallet balance everywhere. */
export function BalanceEyeButton({
  color,
  size = 16,
}: {
  color: string;
  size?: number;
}) {
  const [hidden, setHidden] = useBalanceHidden();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hidden ? "Show balance" : "Hide balance"}
      hitSlop={12}
      onPress={() => setHidden(!hidden)}
    >
      <SymbolView
        name={
          hidden
            ? {
                ios: "eye.slash",
                android: "visibility_off",
                web: "visibility_off",
              }
            : { ios: "eye", android: "visibility", web: "visibility" }
        }
        tintColor={color}
        size={size}
      />
    </Pressable>
  );
}
