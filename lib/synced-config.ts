import {
  EXPENSE_CONFIG as BASE_EXPENSE,
  FINANCIAL_INSTRUMENT_CONFIG as BASE_FINANCE,
  type TableConfig,
} from "@/lib/admin-fields";
import { formatBDT } from "@/lib/chart-colors";

// Editor configs that match what the Artha app can store, so a row saved in
// either place opens and saves cleanly in the other.

export const FINANCE_SYNCED_CONFIG: TableConfig = {
  ...BASE_FINANCE,
  fields: [
    ...BASE_FINANCE.fields.map((f) =>
      f.key === "payout_frequency"
        ? {
            ...f,
            label:
              "Interest payout (FDR / Sanchaypatra) — monthly, quarterly, half-yearly or at maturity",
          }
        : f
    ),
    {
      key: "status",
      label: "Status (set to encashed once you cash it in)",
      type: "select",
      options: ["active", "encashed"],
    },
    { key: "encashed_at", label: "Encashed on", type: "date", nullable: true },
    {
      key: "encashed_amount",
      label: "Amount received on encashment (BDT)",
      type: "number",
      nullable: true,
    },
    { key: "encash_note", label: "Encashment note", type: "text" },
  ],
  emptyItem: {
    ...BASE_FINANCE.emptyItem,
    status: "active",
    encashed_at: null,
    encashed_amount: null,
    encash_note: "",
  },
  summary: (item) => ({
    primary: `${String(item.institution || item.type)} — ${String(item.type)}${
      item.account_ref ? ` · ${String(item.account_ref).slice(-4)}` : ""
    }${item.needs_rate_update ? " · verify rate" : ""}${
      item.status === "encashed" ? " · encashed" : ""
    }`,
    secondary: formatBDT(
      Number(item.status === "encashed" ? item.encashed_amount : item.current_value) || 0
    ),
  }),
};

export const EXPENSE_SYNCED_CONFIG: TableConfig = {
  ...BASE_EXPENSE,
  fields: [
    ...BASE_EXPENSE.fields.map((f) =>
      f.key === "category"
        ? {
            ...f,
            options: [
              "Food",
              "Groceries",
              "Transport",
              "Bills",
              "Rent",
              "Shopping",
              "Health",
              "Entertainment",
              "Family",
              "Education",
              "Personal care",
              "Gifts",
              "Other",
            ],
          }
        : f
    ),
    {
      key: "spent_from",
      label: "Paid from (home = household money, not counted as yours)",
      type: "select",
      options: ["self", "home"],
    },
  ],
  emptyItem: { ...BASE_EXPENSE.emptyItem, spent_from: "self" },
  summary: (item) => ({
    primary: String(item.description || item.category || "Expense"),
    secondary: `${String(item.expense_date || "")} · ${String(item.category || "")} · ${formatBDT(
      Number(item.amount) || 0
    )}${item.spent_from === "home" ? " · home money" : ""}`,
  }),
};
