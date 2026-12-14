import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/text";

import { BottomSheet } from "@/components/bottom-sheet";
import { CardLogo } from "@/components/card-logo";
import { formatNaira } from "@/constants/currency";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useSavedCards, useWalletBalance } from "@/hooks/use-wallet";

const PROVIDERS = [
  {
    id: "paystack",
    label: "Paystack",
    logo: require("@/assets/images/payments/paystack.png"),
    // The exports are 4x, so these are a quarter of the pixel size.
    logoWidth: 21,
    logoHeight: 23,
  },
  {
    id: "flutterwave",
    label: "Flutterwave",
    logo: require("@/assets/images/payments/flutterwave.png"),
    logoWidth: 24,
    logoHeight: 21,
  },
] as const;

export type PaymentMethod = string; // a saved card id, "wallet", "paystack" or "flutterwave"

export type CheckoutLine = {
  /** The listing's id. */
  id: string;
  /** e.g. "2026 Honda Civic voucher" */
  name: string;
  /** Price of one voucher, in naira */
  unitPrice: number;
  quantity: number;
};

type CheckoutSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** What's being bought: one line from Buy now, or the whole cart. */
  lines: CheckoutLine[];
  maxQuantity: number;
  onQuantityChange: (id: string, quantity: number) => void;
  /** Called when the user removes a line from the order. */
  onRemove: (id: string) => void;
  onProceed?: (method: PaymentMethod, options: { saveCard: boolean }) => void;
  /** Shows a spinner on Proceed while the payment goes through. */
  processing?: boolean;
  /** Why the last payment failed. */
  error?: string;
  /** Shown as a "Top up wallet" button when the wallet balance is too low. */
  onTopUp?: () => void;
  /** iOS only: called once the sheet has finished closing. */
  onDismiss?: () => void;
};

export function CheckoutSheet({
  visible,
  onClose,
  lines,
  maxQuantity,
  onQuantityChange,
  onRemove,
  onProceed,
  processing,
  error,
  onTopUp,
  onDismiss,
}: CheckoutSheetProps) {
  const theme = useTheme();
  const balance = useWalletBalance();
  const cards = useSavedCards();

  // TODO: default to the first saved card once card payments work.
  const [method, setMethod] = useState<PaymentMethod>("wallet");
  const [saveCard, setSaveCard] = useState(true);
  // Proceed asks "Do you want to buy this voucher?" before paying.
  const [confirming, setConfirming] = useState(false);

  // Start over each time the sheet opens.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setMethod("wallet");
      setConfirming(false);
    }
  }

  const total = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const vouchers = lines.reduce((sum, l) => sum + l.quantity, 0);
  const insufficient =
    method === "wallet" && balance !== undefined && total > balance;
  const blocked =
    insufficient ||
    processing ||
    (method === "wallet" && balance === undefined);

  const card = cards.data?.find((c) => c.id === method);
  const methodLabel = card
    ? `${card.label} **** ${card.last4}`
    : method === "wallet"
      ? "My Wallet"
      : (PROVIDERS.find((p) => p.id === method)?.label ?? method);

  if (confirming) {
    return (
      <BottomSheet
        visible={visible}
        onClose={onClose}
        onDismiss={onDismiss}
        title="Confirm purchase"
        footer={
          <View style={styles.confirmButtons}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{
                disabled: !!processing,
                busy: !!processing,
              }}
              disabled={!!processing}
              onPress={() => onProceed?.(method, { saveCard })}
              style={({ pressed }) => [
                styles.proceed,
                { backgroundColor: theme.brand },
                pressed && styles.pressed,
              ]}
            >
              {processing ? (
                <ActivityIndicator color={theme.onBrand} />
              ) : (
                <Text style={[styles.proceedText, { color: theme.onBrand }]}>
                  Yes, buy
                </Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={!!processing}
              onPress={() => setConfirming(false)}
              style={({ pressed }) => [
                styles.proceed,
                { backgroundColor: theme.greyButton },
                processing && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.proceedText, { color: theme.text }]}>
                Cancel
              </Text>
            </Pressable>
          </View>
        }
      >
        <View style={styles.content}>
          <Text style={[styles.question, { color: theme.text }]}>
            {vouchers === 1
              ? "Do you want to buy this voucher?"
              : "Do you want to buy these vouchers?"}
          </Text>
          <View style={[styles.summary, { backgroundColor: theme.card }]}>
            {lines.length === 1 ? (
              <>
                <SummaryRow label="Voucher" value={lines[0].name} />
                <SummaryRow
                  label="Quantity"
                  value={String(lines[0].quantity)}
                />
              </>
            ) : (
              lines.map((l) => (
                <SummaryRow
                  key={l.id}
                  label={`${l.name} × ${l.quantity}`}
                  value={formatNaira(l.unitPrice * l.quantity)}
                />
              ))
            )}
            <SummaryRow label="Pay with" value={methodLabel} />
            <View
              style={[styles.divider, { backgroundColor: theme.greyButton }]}
            />
            <SummaryRow label="Total" value={formatNaira(total)} strong />
          </View>
          {error && (
            <Text style={[styles.warning, { color: theme.coral }]}>
              {error}
            </Text>
          )}
        </View>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onDismiss={onDismiss}
      title="Checkout"
      tall
      footer={
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !!blocked, busy: !!processing }}
          disabled={!!blocked}
          onPress={() => setConfirming(true)}
          style={({ pressed }) => [
            styles.proceed,
            { backgroundColor: theme.brand },
            blocked && !processing && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          {processing ? (
            <ActivityIndicator color={theme.onBrand} />
          ) : (
            <Text style={[styles.proceedText, { color: theme.onBrand }]}>
              Proceed
            </Text>
          )}
        </Pressable>
      }
    >
      {/* One child, so the sheet's own section spacing doesn't apply here. */}
      <View style={styles.content}>
        {/* Order lines */}
        {lines.map((line) => (
          <OrderLine
            key={line.id}
            line={line}
            maxQuantity={maxQuantity}
            onQuantityChange={(n) => onQuantityChange(line.id, n)}
            onRemove={() => onRemove(line.id)}
          />
        ))}

        <View style={[styles.divider, { backgroundColor: theme.greyButton }]} />
        <View style={styles.totalRow}>
          <Text style={[styles.text, { color: theme.text }]}>Total</Text>
          <Text style={[styles.text, styles.heavy, { color: theme.text }]}>
            {formatNaira(total)}
          </Text>
        </View>
        <View style={[styles.divider, { backgroundColor: theme.greyButton }]} />

        {/* Payment method */}
        <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
          Select payment method
        </Text>

        {cards.data?.map((card) => (
          <MethodRow
            key={card.id}
            selected={method === card.id}
            onPress={() => setMethod(card.id)}
            left={<CardLogo brand={card.brand} />}
            label={`${card.label} **** ${card.last4}`}
            right={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Card options"
                hitSlop={10}
                // TODO: card options (remove / set default).
              >
                <SymbolView
                  name={{
                    ios: "ellipsis",
                    android: "more_horiz",
                    web: "more_horiz",
                  }}
                  tintColor={theme.text}
                  size={18}
                />
              </Pressable>
            }
          />
        ))}

        <MethodRow
          selected={method === "wallet"}
          onPress={() => setMethod("wallet")}
          left={
            <Image
              source={require("@/assets/images/tabIcons/Wallet.png")}
              style={styles.walletIcon}
              contentFit="contain"
              tintColor={theme.text}
            />
          }
          label="My Wallet"
          right={
            <Text style={[styles.balance, styles.heavy, { color: theme.text }]}>
              {balance === undefined
                ? "Bal. ..."
                : `Bal. ${formatNaira(balance)}`}
            </Text>
          }
        />

        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          // TODO: add-card flow.
          style={styles.addCard}
        >
          <Text style={[styles.text, styles.heavy, { color: theme.text }]}>
            Add a new card
          </Text>
        </Pressable>

        {/* Other providers */}
        <View style={styles.orRow}>
          <View
            style={[styles.orLine, { backgroundColor: theme.greyButton }]}
          />
          <Text style={[styles.orText, { color: theme.textSecondary }]}>
            or pay with
          </Text>
          <View
            style={[styles.orLine, { backgroundColor: theme.greyButton }]}
          />
        </View>

        <View style={styles.providers}>
          {PROVIDERS.map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityState={{ selected: method === p.id }}
              onPress={() => setMethod(p.id)}
              style={[
                styles.provider,
                {
                  backgroundColor: theme.greyButton,
                  borderColor: method === p.id ? theme.brand : "transparent",
                },
              ]}
            >
              <Image
                source={p.logo}
                style={{ width: p.logoWidth, height: p.logoHeight }}
                contentFit="contain"
              />
              <Text
                style={[styles.providerText, { color: theme.textSecondary }]}
              >
                {p.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {method === "paystack" && (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: saveCard }}
            onPress={() => setSaveCard((v) => !v)}
            style={styles.saveCard}
          >
            <View
              style={[
                styles.checkbox,
                {
                  backgroundColor: saveCard ? theme.brand : "transparent",
                  borderColor: saveCard ? theme.brand : theme.placeholder,
                },
              ]}
            >
              {saveCard && (
                <SymbolView
                  name={{ ios: "checkmark", android: "check", web: "check" }}
                  tintColor={theme.onBrand}
                  size={11}
                />
              )}
            </View>
            <Text style={[styles.text, { color: theme.text }]}>
              Save this card for next time
            </Text>
          </Pressable>
        )}

        {/* TODO: replace with the real terms copy. */}
        <Text style={[styles.terms, { color: theme.textSecondary }]}>
          By placing your order you consent to our Terms of Use.
        </Text>

        {insufficient ? (
          <View style={styles.lowBalance}>
            <Text style={[styles.warning, { color: theme.coral }]}>
              Your wallet balance is too low for this order.
            </Text>
            {onTopUp && (
              <Pressable
                accessibilityRole="button"
                onPress={onTopUp}
                style={({ pressed }) => [
                  styles.topUp,
                  { backgroundColor: theme.greyButton },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.topUpText, { color: theme.text }]}>
                  Top up wallet
                </Text>
              </Pressable>
            )}
          </View>
        ) : error ? (
          <Text style={[styles.warning, { color: theme.coral }]}>{error}</Text>
        ) : null}
      </View>
    </BottomSheet>
  );
}

function OrderLine({
  line,
  maxQuantity,
  onQuantityChange,
  onRemove,
}: {
  line: CheckoutLine;
  maxQuantity: number;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
}) {
  const theme = useTheme();
  const { name, quantity } = line;

  return (
    <View style={styles.itemRow}>
      <View style={styles.itemLeft}>
        <Text style={[styles.text, { color: theme.text }]}>{name}</Text>
        <View style={styles.stepper}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Fewer ${name}s`}
            disabled={quantity <= 1}
            hitSlop={8}
            onPress={() => onQuantityChange(Math.max(1, quantity - 1))}
            style={quantity <= 1 && styles.disabled}
          >
            <SymbolView
              name={{
                ios: "minus.circle",
                android: "remove_circle_outline",
                web: "remove_circle_outline",
              }}
              tintColor={theme.eyeIcon}
              size={26}
            />
          </Pressable>
          <Text style={[styles.quantity, { color: theme.text }]}>
            {quantity}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`More ${name}s`}
            disabled={quantity >= maxQuantity}
            hitSlop={8}
            onPress={() =>
              onQuantityChange(Math.min(maxQuantity, quantity + 1))
            }
            style={quantity >= maxQuantity && styles.disabled}
          >
            <SymbolView
              name={{
                ios: "plus.circle",
                android: "add_circle_outline",
                web: "add_circle_outline",
              }}
              tintColor={theme.eyeIcon}
              size={26}
            />
          </Pressable>
        </View>
      </View>

      <View style={styles.itemRight}>
        <Text style={[styles.text, styles.heavy, { color: theme.text }]}>
          {formatNaira(line.unitPrice * quantity)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${name}`}
          hitSlop={8}
          onPress={onRemove}
        >
          <Text style={[styles.remove, { color: theme.textSecondary }]}>
            remove
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function SummaryRow({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  const theme = useTheme();

  return (
    <View style={styles.summaryRow}>
      <Text style={[styles.text, { color: theme.textSecondary }]}>{label}</Text>
      <Text
        style={[
          styles.text,
          styles.summaryValue,
          strong && styles.heavy,
          { color: theme.text },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function MethodRow({
  selected,
  onPress,
  left,
  label,
  right,
}: {
  selected: boolean;
  onPress: () => void;
  left: ReactNode;
  label: string;
  right: ReactNode;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.method,
        {
          backgroundColor: theme.card,
          borderColor: selected ? theme.brand : "transparent",
        },
      ]}
    >
      <View style={styles.methodLeft}>{left}</View>
      <Text style={[styles.methodLabel, { color: theme.text }]}>{label}</Text>
      {right}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  question: {
    fontSize: 18,
    fontWeight: "500",
    textAlign: "center",
  },
  summary: {
    borderRadius: 20,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: Spacing.three,
  },
  summaryValue: {
    flexShrink: 1,
    textAlign: "right",
  },
  confirmButtons: {
    gap: Spacing.two,
  },
  saveCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two + Spacing.one,
    marginTop: Spacing.three,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    gap: Spacing.three,
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: Spacing.three,
  },
  itemLeft: {
    flex: 1,
    gap: Spacing.two,
  },
  itemRight: {
    alignItems: "flex-end",
    gap: Spacing.one,
  },
  // The mockups are shown at ~89% scale, so these are the measured sizes scaled back up.
  text: {
    fontSize: 15,
  },
  // The amounts and "Add a new card" are set heavier than the labels around them.
  heavy: {
    fontWeight: "500",
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three - Spacing.one,
  },
  quantity: {
    minWidth: 24,
    textAlign: "center",
    fontSize: 16,
  },
  remove: {
    fontSize: 13,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: Spacing.one,
  },
  sectionLabel: {
    fontSize: 15,
    marginTop: Spacing.one,
  },
  method: {
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    paddingHorizontal: Spacing.three,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three,
  },
  methodLeft: {
    width: 30,
    alignItems: "center",
  },
  methodLabel: {
    flex: 1,
    fontSize: 15,
  },
  walletIcon: {
    width: 20,
    height: 15,
  },
  balance: {
    fontSize: 14,
  },
  addCard: {
    alignItems: "center",
    paddingVertical: Spacing.two,
  },
  orRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three,
  },
  orLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  orText: {
    fontSize: 12,
  },
  providers: {
    flexDirection: "row",
    gap: Spacing.three,
  },
  provider: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.two,
  },
  providerText: {
    fontSize: 14,
  },
  terms: {
    fontSize: 10,
    lineHeight: 14,
  },
  warning: {
    fontSize: 12,
    textAlign: "center",
  },
  lowBalance: {
    alignItems: "center",
    gap: Spacing.two,
  },
  topUp: {
    height: 36,
    paddingHorizontal: Spacing.three,
    borderRadius: 18,
    justifyContent: "center",
  },
  topUpText: {
    fontSize: 13,
    fontWeight: "500",
  },
  proceed: {
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  proceedText: {
    fontSize: 16,
    fontWeight: "500",
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.85,
  },
});
