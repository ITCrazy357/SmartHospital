import React, { createContext, useContext, useEffect, useState } from "react";
import { api } from "../api/client";

interface BookingPolicy {
  depositAmount: number;
  consultationFee: number;
}

const DEFAULT: BookingPolicy = {
  depositAmount: 50_000,
  consultationFee: 50_000,
};

const BookingPolicyContext = createContext<BookingPolicy>(DEFAULT);
export const BOOKING_POLICY_UPDATED_EVENT = "sh:booking-policy-updated";

export const BookingPolicyProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [policy, setPolicy] = useState<BookingPolicy>(DEFAULT);

  useEffect(() => {
    let active = true;
    let generation = 0;
    const reload = () => {
      const request = ++generation;
      void api
        .getBookingPolicy()
        .then((r) => {
          if (active && request === generation)
            setPolicy({
              depositAmount: r.depositAmount,
              consultationFee: r.consultationFee,
            });
        })
        .catch(() => {
          /* keep the last known policy; booking API validates the actual charge */
        });
    };
    reload();
    window.addEventListener(BOOKING_POLICY_UPDATED_EVENT, reload);
    return () => {
      active = false;
      window.removeEventListener(BOOKING_POLICY_UPDATED_EVENT, reload);
    };
  }, []);

  return (
    <BookingPolicyContext.Provider value={policy}>
      {children}
    </BookingPolicyContext.Provider>
  );
};

export const useBookingPolicy = () => useContext(BookingPolicyContext);
