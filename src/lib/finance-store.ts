"use client"

import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

export type TransactionType = "income" | "expense"
export type ThemeMode = "light" | "dark" | "system"

export type Transaction = {
  id: string
  date: string
  type: TransactionType
  amount: number
  categoryId: string
  note: string
  createdAt: string
}

export type Category = {
  id: string
  name: string
  type: TransactionType
  color: string
  icon: string
}

export type Budget = {
  id: string
  month: string
  categoryId: string
  limit: number
}

export type Settings = {
  currency: "THB"
  theme: ThemeMode
}

type TransactionInput = Omit<Transaction, "id" | "createdAt">
type BudgetInput = Omit<Budget, "id">

type FinanceState = {
  transactions: Transaction[]
  categories: Category[]
  budgets: Budget[]
  settings: Settings
  addTransaction: (input: TransactionInput) => void
  updateTransaction: (id: string, input: TransactionInput) => void
  deleteTransaction: (id: string) => void
  upsertBudget: (input: BudgetInput) => void
  deleteBudget: (id: string) => void
  setTheme: (theme: ThemeMode) => void
  clearData: () => void
}

export const starterCategories: Category[] = [
  { id: "income", name: "Income", type: "income", color: "#16a34a", icon: "Wallet" },
  { id: "food", name: "Food", type: "expense", color: "#f97316", icon: "Utensils" },
  { id: "transport", name: "Transport", type: "expense", color: "#0ea5e9", icon: "Car" },
  { id: "shopping", name: "Shopping", type: "expense", color: "#d946ef", icon: "ShoppingBag" },
  { id: "bills", name: "Bills", type: "expense", color: "#eab308", icon: "Receipt" },
  { id: "health", name: "Health", type: "expense", color: "#ef4444", icon: "HeartPulse" },
  { id: "entertainment", name: "Entertainment", type: "expense", color: "#8b5cf6", icon: "Clapperboard" },
  { id: "other", name: "Other", type: "expense", color: "#64748b", icon: "CircleDollarSign" },
]

const initialSettings: Settings = {
  currency: "THB",
  theme: "system",
}

const makeId = () => crypto.randomUUID()

export const useFinanceStore = create<FinanceState>()(
  persist(
    (set) => ({
      transactions: [],
      categories: starterCategories,
      budgets: [],
      settings: initialSettings,
      addTransaction: (input) =>
        set((state) => ({
          transactions: [
            {
              ...input,
              id: makeId(),
              createdAt: new Date().toISOString(),
            },
            ...state.transactions,
          ],
        })),
      updateTransaction: (id, input) =>
        set((state) => ({
          transactions: state.transactions.map((transaction) =>
            transaction.id === id ? { ...transaction, ...input } : transaction
          ),
        })),
      deleteTransaction: (id) =>
        set((state) => ({
          transactions: state.transactions.filter((transaction) => transaction.id !== id),
        })),
      upsertBudget: (input) =>
        set((state) => {
          const existing = state.budgets.find(
            (budget) => budget.month === input.month && budget.categoryId === input.categoryId
          )

          if (existing) {
            return {
              budgets: state.budgets.map((budget) =>
                budget.id === existing.id ? { ...budget, limit: input.limit } : budget
              ),
            }
          }

          return {
            budgets: [{ ...input, id: makeId() }, ...state.budgets],
          }
        }),
      deleteBudget: (id) =>
        set((state) => ({
          budgets: state.budgets.filter((budget) => budget.id !== id),
        })),
      setTheme: (theme) =>
        set((state) => ({
          settings: { ...state.settings, theme },
        })),
      clearData: () =>
        set({
          transactions: [],
          categories: starterCategories,
          budgets: [],
          settings: initialSettings,
        }),
    }),
    {
      name: "financial-tracker-v1",
      storage: createJSONStorage(() => localStorage),
      version: 1,
      merge: (persisted, current) => {
        const state = persisted as Partial<FinanceState>

        return {
          ...current,
          ...state,
          categories: state.categories?.length ? state.categories : starterCategories,
          settings: { ...initialSettings, ...state.settings },
        }
      },
    }
  )
)

export function getMonthKey(date: Date | string) {
  const parsed = typeof date === "string" ? new Date(`${date}T00:00:00`) : date
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}`
}

export function formatMoney(amount: number, currency = "THB") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function sumTransactions(transactions: Transaction[], type?: TransactionType) {
  return transactions
    .filter((transaction) => (type ? transaction.type === type : true))
    .reduce((total, transaction) => total + transaction.amount, 0)
}

export function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")

  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
