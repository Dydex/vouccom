import { SymbolView } from "expo-symbols";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PasswordField } from "@/components/password-field";
import { PlainHeader } from "@/components/plain-header";
import { Text, TextInput } from "@/components/text";
import { useToast } from "@/components/toast";
import { FloatingTabBarHeight, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { ApiError, type AccountBlocker } from "@/lib/api";
import { useAuth } from "@/state/auth";

const CONFIRM_WORD = "DELETE";

const BLOCKERS: Record<AccountBlocker, string> = {
  WALLET_BALANCE: "Your wallet still has money in it.",
  PENDING_PAYMENT: "A payment is still being confirmed.",
  ACTIVE_ENTRIES: "You have entries in draws that haven't happened yet.",
  UNSETTLED_PRIZE: "You have a prize that hasn't been settled yet.",
};

/** What the server says has to be settled first, from a 409. */
function blockersFrom(error: unknown): AccountBlocker[] {
  if (!(error instanceof ApiError) || error.status !== 409) return [];
  const blockers = (error.details as { blockers?: unknown } | undefined)
    ?.blockers;
  return Array.isArray(blockers)
    ? blockers.filter((b): b is AccountBlocker => b in BLOCKERS)
    : [];
}

/** Permanently closes the account, after a password and typing DELETE. */
export default function DeleteAccountScreen() {
  const theme = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { user, closeAccount } = useAuth();

  // Accounts made with Google have no password to ask for.
  const needsPassword = user?.signupMethod !== "google";

  const [password, setPassword] = useState("");
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [blockers, setBlockers] = useState<AccountBlocker[]>([]);
  const [error, setError] = useState<string>();

  const ready =
    typed.trim().toUpperCase() === CONFIRM_WORD &&
    (!needsPassword || password.length > 0) &&
    !deleting;

  const submit = async () => {
    if (!ready) return;
    setDeleting(true);
    setError(undefined);
    setBlockers([]);
    try {
      await closeAccount(needsPassword ? password : undefined);
      // Signed out now, so the app goes back to sign-in by itself.
      toast.show({ tone: "success", message: "Your account was closed." });
    } catch (e) {
      const found = blockersFrom(e);
      setBlockers(found);
      if (found.length === 0) {
        setError(
          e instanceof ApiError
            ? e.message
            : "Couldn't close your account. Please try again.",
        );
      }
      setDeleting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <PlainHeader title="Delete account" fallback="/profile" />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom:
              FloatingTabBarHeight + Math.max(insets.bottom, 12) + Spacing.five,
          },
        ]}
      >
        <View style={[styles.warning, { backgroundColor: theme.card }]}>
          <SymbolView
            name={{
              ios: "exclamationmark.triangle",
              android: "warning",
              web: "warning",
            }}
            tintColor={theme.coral}
            size={22}
          />
          <View style={styles.warningBody}>
            <Text style={[styles.warningTitle, { color: theme.text }]}>
              {"This can't be undone"}
            </Text>
            <Text style={[styles.body, { color: theme.textSecondary }]}>
              Closing your account permanently deletes your personal details and
              signs you out on every device.
            </Text>
          </View>
        </View>

        <Text style={[styles.label, { color: theme.text }]}>
          You can close your account once:
        </Text>
        <View style={styles.list}>
          {[
            "Your wallet balance is ₦0",
            "No payment is still being confirmed",
            "All your draws have taken place",
            "Any prize you won has been settled",
          ].map((item) => (
            <Text
              key={item}
              style={[styles.body, { color: theme.textSecondary }]}
            >
              • {item}
            </Text>
          ))}
        </View>

        {needsPassword && (
          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.text }]}>
              Your password
            </Text>
            <PasswordField
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              autoComplete="current-password"
            />
          </View>
        )}

        <View style={styles.field}>
          <Text style={[styles.label, { color: theme.text }]}>
            Type {CONFIRM_WORD} to confirm
          </Text>
          <TextInput
            value={typed}
            onChangeText={setTyped}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder={CONFIRM_WORD}
            placeholderTextColor={theme.placeholder}
            accessibilityLabel={`Type ${CONFIRM_WORD} to confirm`}
            style={[
              styles.input,
              { backgroundColor: theme.greyButton, color: theme.text },
            ]}
          />
        </View>

        {blockers.length > 0 && (
          <View style={[styles.blockers, { backgroundColor: theme.card }]}>
            <Text style={[styles.warningTitle, { color: theme.coral }]}>
              {"Your account can't be closed yet"}
            </Text>
            {blockers.map((b) => (
              <Text key={b} style={[styles.body, { color: theme.text }]}>
                • {BLOCKERS[b]}
              </Text>
            ))}
          </View>
        )}
        {error && (
          <Text style={[styles.error, { color: theme.coral }]}>{error}</Text>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready, busy: deleting }}
          disabled={!ready}
          onPress={submit}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.coral },
            !ready && !deleting && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          {deleting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={[styles.buttonText, { color: "#FFFFFF" }]}>
              Delete my account
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: Spacing.four,
    gap: Spacing.three,
  },
  warning: {
    flexDirection: "row",
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 20,
  },
  warningBody: {
    flex: 1,
    gap: Spacing.one,
  },
  warningTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
  },
  label: {
    fontSize: 15,
    fontWeight: "500",
    marginTop: Spacing.two,
  },
  list: {
    gap: Spacing.one,
  },
  field: {
    gap: Spacing.two,
  },
  input: {
    height: 48,
    borderRadius: 24,
    paddingHorizontal: Spacing.three,
    fontSize: 15,
  },
  blockers: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: 20,
  },
  error: {
    fontSize: 13,
    textAlign: "center",
  },
  button: {
    marginTop: Spacing.three,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontSize: 15,
    fontWeight: "600",
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
  },
});
