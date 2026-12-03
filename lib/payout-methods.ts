// Client-safe: withdrawal payout methods and what each one asks for.
// Meter and mobile recharge reuse the request's two text fields:
// accountNumber = meter / phone number, accountName = company / operator.

export const WITHDRAWAL_METHODS = [
  "BKASH",
  "NAGAD",
  "ROCKET",
  "GCASH",
  "BANK_TRANSFER",
  "PAYNOW",
  "METER_RECHARGE",
  "MOBILE_RECHARGE",
] as const;

export type WithdrawalMethod = (typeof WITHDRAWAL_METHODS)[number];

// Bangladesh prepaid electricity providers.
export const METER_COMPANIES = ["DESCO", "DPDC", "Palli Bidyut (BREB)", "NESCO", "WZPDCO", "BPDB"] as const;

// Bangladesh mobile operators (prepaid recharge).
export const MOBILE_OPERATORS = ["Grameenphone", "Robi", "Airtel", "Banglalink", "Teletalk"] as const;

export const WITHDRAWAL_METHOD_LABELS: Record<WithdrawalMethod, string> = {
  BKASH: "bKash",
  NAGAD: "Nagad",
  ROCKET: "Rocket",
  GCASH: "GCash (₱ Pesos)",
  BANK_TRANSFER: "Bank Transfer",
  PAYNOW: "PayNow",
  METER_RECHARGE: "Electricity Meter (Prepaid)",
  MOBILE_RECHARGE: "Mobile Recharge (Prepaid)",
};

// The choices for accountName, for methods where it's a pick-list.
export function accountNameChoices(method: string): readonly string[] | null {
  if (method === "METER_RECHARGE") return METER_COMPANIES;
  if (method === "MOBILE_RECHARGE") return MOBILE_OPERATORS;
  return null;
}

export function payoutFieldLabels(method: string): { number: string; numberPlaceholder: string; name: string } {
  switch (method) {
    case "METER_RECHARGE":
      return { number: "Prepaid Meter Number", numberPlaceholder: "e.g. 0123 4567 8901", name: "Electricity Company" };
    case "MOBILE_RECHARGE":
      return { number: "Prepaid Mobile Number", numberPlaceholder: "e.g. 01700-000000", name: "Mobile Operator" };
    case "GCASH":
      return { number: "GCash Mobile Number (Philippines)", numberPlaceholder: "e.g. 0917-123-4567 or +63 917 123 4567", name: "Account Holder Name" };
    default:
      return { number: "Account / Mobile Number", numberPlaceholder: "e.g. 01700-000000", name: "Account Holder Name" };
  }
}

// Server-side check shared by the website action and the mobile API.
export function payoutAccountError(method: string, accountName: string): string | null {
  const choices = accountNameChoices(method);
  if (choices && !choices.includes(accountName)) {
    return method === "METER_RECHARGE" ? "Choose your electricity company." : "Choose your mobile operator.";
  }
  return null;
}
