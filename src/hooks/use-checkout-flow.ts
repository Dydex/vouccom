import { router } from "expo-router";
import { useState } from "react";

import type { PaymentMethod } from "@/components/checkout-sheet";
import {
  useSavedCardCheckout,
  useStartCardCheckout,
  useWalletCheckout,
} from "@/hooks/use-checkout";
import { ApiError, type CartItem } from "@/lib/api";

type Callbacks = {
  /** The order went through (or finished in a way the user should hear about). */
  onPaid: (title: string, message: string) => void;
  /** Paystack's page is about to open, so the checkout should close. */
  onLeaveForCard: () => void;
  /** Cart lines to remove once a Paystack payment succeeds. */
  cartListingIds?: string[];
};

/** Pays for items with the chosen method: wallet, a saved card or Paystack. */
export function useCheckoutFlow({
  onPaid,
  onLeaveForCard,
  cartListingIds,
}: Callbacks) {
  const walletCheckout = useWalletCheckout();
  const savedCardCheckout = useSavedCardCheckout();
  const cardCheckout = useStartCardCheckout();
  const [error, setError] = useState<string>();

  const paying =
    walletCheckout.isPending ||
    savedCardCheckout.isPending ||
    cardCheckout.isPending;

  const showError = (e: Error) =>
    setError(
      e instanceof ApiError
        ? e.message
        : "The payment didn't go through. Please try again.",
    );

  const pay = (
    items: CartItem[],
    method: PaymentMethod,
    options: { saveCard: boolean },
  ) => {
    setError(undefined);

    if (method === "wallet") {
      walletCheckout.mutate(items, {
        onSuccess: ({ entries }) => {
          const entry = entries.length === 1 ? entries[0] : undefined;
          onPaid(
            "You're in the draw!",
            !entry
              ? "Your tickets are in My Entries."
              : entry.ticketStart === entry.ticketEnd
                ? `Your ticket is #${entry.ticketStart}.`
                : `Your tickets are #${entry.ticketStart} - #${entry.ticketEnd}.`,
          );
        },
        onError: showError,
      });
    } else if (method === "paystack") {
      cardCheckout.mutate(
        { items, saveCard: options.saveCard },
        {
          onSuccess: ({ authorizationUrl, reference }) => {
            onLeaveForCard();
            router.push({
              pathname: "/payment",
              params: {
                url: authorizationUrl,
                reference,
                ...(cartListingIds && { cart: cartListingIds.join(",") }),
              },
            });
          },
          onError: showError,
        },
      );
    } else if (method === "flutterwave") {
      setError(
        "Flutterwave isn't available yet. Please choose another way to pay.",
      );
    } else {
      // A saved card's id.
      savedCardCheckout.mutate(
        { items, cardId: method },
        {
          onSuccess: ({ status }) => {
            if (status === "succeeded") {
              onPaid("You're in the draw!", "Your tickets are in My Entries.");
            } else if (status === "pending") {
              onPaid(
                "Confirming your payment",
                "Your tickets will appear in My Entries once it's confirmed.",
              );
            } else if (status === "refunded") {
              onPaid(
                "We couldn't complete your order",
                "Your card was charged, so we've added the amount to your wallet.",
              );
            } else {
              setError(
                "Your card was declined. Try another card or your wallet.",
              );
            }
          },
          onError: showError,
        },
      );
    }
  };

  return { pay, paying, error, setError };
}
