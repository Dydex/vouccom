import { DarkTheme, DefaultTheme, ThemeProvider, Stack } from "expo-router";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { QueryClientProvider } from "@tanstack/react-query";
import { useColorScheme } from "react-native";

import {
  PlusJakartaSans_300Light,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { FONT_FILES } from "@/components/text";
import { ToastProvider } from "@/components/toast";
import { usePushNotifications } from "@/hooks/use-push-notifications";
import { queryClient } from "@/lib/query-client";
import { AuthProvider, useAuth } from "@/state/auth";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded, fontError] = useFonts({
    [FONT_FILES.light]: PlusJakartaSans_300Light,
    [FONT_FILES.regular]: PlusJakartaSans_400Regular,
    [FONT_FILES.medium]: PlusJakartaSans_500Medium,
    [FONT_FILES.semibold]: PlusJakartaSans_600SemiBold,
    [FONT_FILES.bold]: PlusJakartaSans_700Bold,
    [FONT_FILES.extrabold]: PlusJakartaSans_800ExtraBold,
  });

  // On font error, render anyway with the system font.
  if (!fontsLoaded && !fontError) return null;

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <StatusBar style="auto" />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <RootNavigator />
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

function RootNavigator() {
  const { status } = useAuth();
  usePushNotifications(status === "signedIn");

  if (status === "restoring") return null;

  return (
    <>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="(auth)" />
        {/* Redirects to /login when signed out. */}
        <Stack.Protected guard={status === "signedIn"} redirectTo="/login">
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="listing/[id]" />
          <Stack.Screen name="cart" />
          {/* Looks like a bottom sheet: a dimmed backdrop over the previous screen. */}
          <Stack.Screen
            name="claim/[id]"
            options={{ presentation: "transparentModal", animation: "fade" }}
          />
          <Stack.Screen
            name="payment"
            options={{ presentation: "fullScreenModal", gestureEnabled: false }}
          />
        </Stack.Protected>
      </Stack>
    </>
  );
}
