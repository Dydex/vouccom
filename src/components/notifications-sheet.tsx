import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useEffect } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";
import { Text } from "@/components/text";
import { Spacing } from "@/constants/theme";
import {
  useClearAllNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/hooks/use-notifications";
import { useTheme } from "@/hooks/use-theme";
import type { ApiNotification, NotificationType } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { targetFor } from "@/lib/notifications";

type Theme = ReturnType<typeof useTheme>;

type Icon =
  | { image: number; tint?: string; size: number }
  | { symbol: SymbolViewProps["name"]; tint: string };

function iconFor(type: NotificationType, theme: Theme): Icon {
  switch (type) {
    case "listing_live":
    case "draw_result":
      return {
        image: require("@/assets/images/notifications/Media.png"),
        size: 20, // 4x export (80x80), already coral
      };
    case "wallet_funded":
    case "voucher_purchased":
      return {
        // White, so it's tinted: the design's green.
        image: require("@/assets/images/common/Successful.png"),
        tint: theme.accent,
        size: 20,
      };
    case "prize_won":
      return {
        image: require("@/assets/images/wins/Star.png"),
        size: 18, // 4x export (72x70), already yellow
      };
    // TODO: "Support.png" for support replies, once the API has that type.
    default:
      return {
        symbol: { ios: "person", android: "person", web: "person" },
        tint: theme.text,
      };
  }
}

type NotificationsSheetProps = {
  visible: boolean;
  onClose: () => void;
};

/** "Notifications" pop-up: every notification (unread ones bold with a dot), "Mark all read" and "Clear all". */
export function NotificationsSheet({
  visible,
  onClose,
}: NotificationsSheetProps) {
  const theme = useTheme();
  const notifications = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const clearAll = useClearAllNotifications();

  // Check for new ones each time the sheet opens.
  const refetch = notifications.refetch;
  useEffect(() => {
    if (visible) refetch();
  }, [visible, refetch]);

  const all = notifications.data?.notifications ?? [];
  const unread = all.filter((n) => !n.read);
  const now = new Date();

  const open = (notification: ApiNotification) => {
    markRead.mutate(notification.id);
    const target = targetFor(notification);
    if (target) {
      onClose();
      router.push(target);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Notifications"
      tall
      footer={
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: unread.length === 0 }}
            disabled={unread.length === 0}
            onPress={() => markAllRead.mutate()}
            style={({ pressed }) => [
              styles.clear,
              { backgroundColor: theme.greyButton },
              unread.length === 0 && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.clearText, { color: theme.text }]}>
              Mark all read
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Deletes all your notifications"
            accessibilityState={{ disabled: all.length === 0 }}
            disabled={all.length === 0}
            onPress={() => clearAll.mutate()}
            style={({ pressed }) => [
              styles.clear,
              { backgroundColor: theme.brand },
              all.length === 0 && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.clearText, { color: theme.onBrand }]}>
              Clear all
            </Text>
          </Pressable>
        </View>
      }
    >
      {/* One child, so the sheet's own section spacing doesn't apply here. */}
      <View style={styles.list}>
        {notifications.isPending ? (
          <ActivityIndicator style={styles.state} color={theme.brand} />
        ) : notifications.isError && !notifications.data ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => notifications.refetch()}
            style={styles.state}
          >
            <Text style={[styles.message, { color: theme.textSecondary }]}>
              {"Couldn't load your notifications. Tap to try again."}
            </Text>
          </Pressable>
        ) : all.length === 0 ? (
          <Text
            style={[
              styles.message,
              styles.state,
              { color: theme.textSecondary },
            ]}
          >
            {"You're all caught up."}
          </Text>
        ) : (
          // Read ones stay listed, dimmed, until "Clear all".
          all.map((notification) => {
            const icon = iconFor(notification.type, theme);
            return (
              <Pressable
                key={notification.id}
                accessibilityRole="button"
                accessibilityLabel={
                  notification.read
                    ? notification.title
                    : `Unread: ${notification.title}`
                }
                accessibilityHint={notification.body ?? undefined}
                onPress={() => open(notification)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <View style={[styles.icon, { backgroundColor: theme.card }]}>
                  {"image" in icon ? (
                    <Image
                      source={icon.image}
                      style={{ width: icon.size, height: icon.size }}
                      contentFit="contain"
                      tintColor={icon.tint}
                    />
                  ) : (
                    <SymbolView
                      name={icon.symbol}
                      tintColor={icon.tint}
                      size={18}
                    />
                  )}
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.title,
                    {
                      color: notification.read
                        ? theme.textSecondary
                        : theme.text,
                    },
                    !notification.read && styles.unreadTitle,
                  ]}
                >
                  {notification.title}
                </Text>
                <Text style={[styles.time, { color: theme.placeholder }]}>
                  {timeAgo(new Date(notification.createdAt), now)}
                </Text>
                <View
                  style={[
                    styles.unreadDot,
                    {
                      backgroundColor: notification.read
                        ? "transparent"
                        : theme.brand,
                    },
                  ]}
                />
              </Pressable>
            );
          })
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.two,
  },
  row: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three,
  },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    flex: 1,
    fontSize: 14,
  },
  unreadTitle: {
    fontWeight: "600",
  },
  time: {
    fontSize: 11,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  state: {
    marginTop: Spacing.five,
    alignSelf: "center",
  },
  message: {
    fontSize: 14,
    textAlign: "center",
  },
  footer: {
    flexDirection: "row",
    gap: Spacing.three,
  },
  clear: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  clearText: {
    fontSize: 15,
    fontWeight: "500",
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
  },
});
