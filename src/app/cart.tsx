import { useQueries } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useRef, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CheckoutSheet, type PaymentMethod } from "@/components/checkout-sheet";
import { PlainHeader } from "@/components/plain-header";
import { Text } from "@/components/text";
import { useToast } from "@/components/toast";
import { TopUpSheet } from "@/components/top-up-sheet";
import { formatNaira } from "@/constants/currency";
import { Spacing } from "@/constants/theme";
import { useCheckoutFlow } from "@/hooks/use-checkout-flow";
import { listingKeys } from "@/hooks/use-listings";
import { useTheme } from "@/hooks/use-theme";
import { ApiError, getListing } from "@/lib/api";
import {
  MAX_QUANTITY,
  removeFromCart,
  setCartQuantity,
  useCart,
  type CartLine,
} from "@/state/cart";

type Row = CartLine & { available: boolean };

/** The cart: vouchers from several listings, paid for in one checkout. */
export default function CartScreen() {
  const theme = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const lines = useCart();

  // The latest price and status of each listing, shared with the listing pages.
  const listings = useQueries({
    queries: lines.map((line) => ({
      queryKey: listingKeys.one(line.listingId),
      queryFn: async () => (await getListing(line.listingId)).listing,
    })),
  });

  const rows: Row[] = lines.map((line, i) => {
    const { data, error } = listings[i] ?? {};
    const gone = error instanceof ApiError && error.status === 404;
    return {
      ...line,
      unitPrice: data?.voucherPriceNaira ?? line.unitPrice,
      image: data?.images[0] ?? line.image,
      available: !gone && (!data || data.status === "live"),
    };
  });
  const buyable = rows.filter((r) => r.available);
  const total = buyable.reduce((sum, r) => sum + r.unitPrice * r.quantity, 0);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const paidIds = buyable.map((r) => r.listingId);

  const checkout = useCheckoutFlow({
    onPaid: (title, message) => {
      removeFromCart(paidIds);
      setCheckoutOpen(false);
      toast.show({ title, message });
    },
    onLeaveForCard: () => setCheckoutOpen(false),
    cartListingIds: paidIds,
  });

  const closeCheckout = () => {
    setCheckoutOpen(false);
    checkout.setError(undefined);
  };

  const [topUpOpen, setTopUpOpen] = useState(false);
  // iOS can't open a sheet while another is still closing, so wait for Checkout.
  const afterCheckoutCloses = useRef<(() => void) | null>(null);
  const openTopUp = () => {
    closeCheckout();
    if (Platform.OS === "ios") {
      afterCheckoutCloses.current = () => setTopUpOpen(true);
    } else {
      setTopUpOpen(true);
    }
  };

  const pay = (method: PaymentMethod, options: { saveCard: boolean }) =>
    checkout.pay(
      buyable.map((r) => ({ listingId: r.listingId, quantity: r.quantity })),
      method,
      options,
    );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <PlainHeader title="Cart" fallback="/home" />

      {rows.length === 0 ? (
        <View style={styles.empty}>
          <SymbolView
            name={{
              ios: "cart",
              android: "shopping_cart",
              web: "shopping_cart",
            }}
            tintColor={theme.textSecondary}
            size={40}
          />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            Your cart is empty
          </Text>
          <Text style={[styles.emptyBody, { color: theme.textSecondary }]}>
            Add vouchers from any listing, then buy them all at once.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate("/listings")}
            style={({ pressed }) => [
              styles.primary,
              styles.emptyButton,
              { backgroundColor: theme.brand },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.primaryText, { color: theme.onBrand }]}>
              Browse listings
            </Text>
          </Pressable>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.list}>
            {rows.map((row) => (
              <CartRow key={row.listingId} row={row} />
            ))}
          </ScrollView>

          <View
            style={[
              styles.footer,
              {
                borderTopColor: theme.greyButton,
                paddingBottom: Math.max(insets.bottom, 12) + Spacing.one,
              },
            ]}
          >
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: theme.textSecondary }]}>
                Total
              </Text>
              <Text style={[styles.total, { color: theme.text }]}>
                {formatNaira(total)}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: buyable.length === 0 }}
              disabled={buyable.length === 0}
              onPress={() => setCheckoutOpen(true)}
              style={({ pressed }) => [
                styles.primary,
                { backgroundColor: theme.brand },
                buyable.length === 0 && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.primaryText, { color: theme.onBrand }]}>
                Checkout
              </Text>
            </Pressable>
          </View>
        </>
      )}

      <CheckoutSheet
        visible={checkoutOpen && buyable.length > 0}
        onClose={closeCheckout}
        onProceed={pay}
        processing={checkout.paying}
        error={checkout.error}
        onTopUp={openTopUp}
        onDismiss={() => {
          afterCheckoutCloses.current?.();
          afterCheckoutCloses.current = null;
        }}
        lines={buyable.map((r) => ({
          id: r.listingId,
          name: r.title,
          unitPrice: r.unitPrice,
          quantity: r.quantity,
        }))}
        maxQuantity={MAX_QUANTITY}
        onQuantityChange={(id, n) => {
          setCartQuantity(id, n);
          checkout.setError(undefined);
        }}
        onRemove={(id) => removeFromCart([id])}
      />

      <TopUpSheet visible={topUpOpen} onClose={() => setTopUpOpen(false)} />
    </View>
  );
}

function CartRow({ row }: { row: Row }) {
  const theme = useTheme();
  const { listingId, title, quantity, available } = row;

  return (
    <View style={[styles.row, { backgroundColor: theme.card }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View ${title}`}
        onPress={() =>
          router.push({ pathname: "/listing/[id]", params: { id: listingId } })
        }
        style={[styles.thumb, { backgroundColor: theme.cardMedia }]}
      >
        {row.image && (
          <Image
            source={row.image}
            style={styles.thumbImage}
            contentFit="contain"
          />
        )}
      </Pressable>

      <View style={styles.rowBody}>
        <Text
          numberOfLines={2}
          style={[
            styles.rowTitle,
            { color: theme.text },
            !available && styles.faded,
          ]}
        >
          {title}
        </Text>
        <Text style={[styles.rowMeta, { color: theme.textSecondary }]}>
          {available
            ? `${formatNaira(row.unitPrice)} per voucher`
            : "No longer available"}
        </Text>

        <View style={styles.rowActions}>
          {available ? (
            <View style={styles.stepper}>
              <StepButton
                label={`Fewer ${title}s`}
                icon="minus"
                disabled={quantity <= 1}
                onPress={() => setCartQuantity(listingId, quantity - 1)}
              />
              <Text style={[styles.quantity, { color: theme.text }]}>
                {quantity}
              </Text>
              <StepButton
                label={`More ${title}s`}
                icon="plus"
                disabled={quantity >= MAX_QUANTITY}
                onPress={() => setCartQuantity(listingId, quantity + 1)}
              />
            </View>
          ) : (
            <View />
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${title}`}
            hitSlop={8}
            onPress={() => removeFromCart([listingId])}
          >
            <Text style={[styles.remove, { color: theme.textSecondary }]}>
              Remove
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function StepButton({
  label,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  icon: "minus" | "plus";
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
      style={disabled && styles.disabled}
    >
      <SymbolView
        name={
          icon === "minus"
            ? {
                ios: "minus.circle",
                android: "remove_circle_outline",
                web: "remove_circle_outline",
              }
            : {
                ios: "plus.circle",
                android: "add_circle_outline",
                web: "add_circle_outline",
              }
        }
        tintColor={theme.eyeIcon}
        size={24}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  list: {
    padding: 20,
    gap: Spacing.three,
  },
  row: {
    flexDirection: "row",
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 20,
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: 14,
    overflow: "hidden",
  },
  thumbImage: {
    width: "100%",
    height: "100%",
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
  },
  faded: {
    opacity: 0.5,
  },
  rowMeta: {
    fontSize: 12,
  },
  rowActions: {
    marginTop: Spacing.two,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  quantity: {
    minWidth: 24,
    textAlign: "center",
    fontSize: 15,
    fontWeight: "500",
  },
  remove: {
    fontSize: 13,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: Spacing.three,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalLabel: {
    fontSize: 15,
  },
  total: {
    fontSize: 18,
    fontWeight: "600",
  },
  primary: {
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: {
    fontSize: 16,
    fontWeight: "500",
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.85,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: Spacing.three,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "500",
  },
  emptyBody: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  emptyButton: {
    alignSelf: "stretch",
    marginTop: Spacing.three,
  },
});
