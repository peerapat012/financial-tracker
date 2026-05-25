"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Car,
  CircleDollarSign,
  Clapperboard,
  Download,
  HeartPulse,
  Moon,
  Pencil,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Sun,
  Trash2,
  Utensils,
  Wallet,
  type LucideIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Budget,
  Category,
  Transaction,
  TransactionType,
  downloadFile,
  formatMoney,
  getMonthKey,
  sumTransactions,
  useFinanceStore,
} from "@/lib/finance-store"
import { cn } from "@/lib/utils"

const iconMap: Record<string, LucideIcon> = {
  Wallet,
  Utensils,
  Car,
  ShoppingBag,
  Receipt,
  HeartPulse,
  Clapperboard,
  CircleDollarSign,
}

type TransactionFormState = {
  date: string
  type: TransactionType
  amount: string
  categoryId: string
  note: string
}

type BudgetFormState = {
  categoryId: string
  limit: string
}

const today = new Date().toISOString().slice(0, 10)
const currentMonth = getMonthKey(today)

const emptyTransactionForm: TransactionFormState = {
  date: today,
  type: "expense",
  amount: "",
  categoryId: "food",
  note: "",
}

function OptionSelect({
  value,
  onValueChange,
  options,
  id,
  className,
}: {
  value: string
  onValueChange: (value: string) => void
  options: { value: string; label: string }[]
  id?: string
  className?: string
}) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger id={id} className={cn("w-full", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        position="popper"
        align="start"
        sideOffset={4}
        className="z-[100] max-h-60 min-w-[var(--radix-select-trigger-width)]"
      >
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function parseLocalDate(value: string) {
  const [year, month, day] = value.split("-").map(Number)

  if (!year || !month || !day) {
    return undefined
  }

  return new Date(year, month - 1, day)
}

function formatLocalDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")

  return `${year}-${month}-${day}`
}

function CategoryIcon({ category }: { category: Category }) {
  const Icon = iconMap[category.icon] ?? CircleDollarSign

  return (
    <span
      className="flex size-7 items-center justify-center rounded-lg text-white"
      style={{ backgroundColor: category.color }}
    >
      <Icon className="size-4" />
    </span>
  )
}

export default function Home() {
  const transactions = useFinanceStore((state) => state.transactions)
  const categories = useFinanceStore((state) => state.categories)
  const budgets = useFinanceStore((state) => state.budgets)
  const settings = useFinanceStore((state) => state.settings)
  const addTransaction = useFinanceStore((state) => state.addTransaction)
  const updateTransaction = useFinanceStore((state) => state.updateTransaction)
  const deleteTransaction = useFinanceStore((state) => state.deleteTransaction)
  const upsertBudget = useFinanceStore((state) => state.upsertBudget)
  const deleteBudget = useFinanceStore((state) => state.deleteBudget)
  const setTheme = useFinanceStore((state) => state.setTheme)
  const clearData = useFinanceStore((state) => state.clearData)

  const [month, setMonth] = useState(currentMonth)
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [transactionDialogOpen, setTransactionDialogOpen] = useState(false)
  const [datePickerOpen, setDatePickerOpen] = useState(false)
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null)
  const [transactionForm, setTransactionForm] =
    useState<TransactionFormState>(emptyTransactionForm)
  const [budgetForm, setBudgetForm] = useState<BudgetFormState>({
    categoryId: "food",
    limit: "",
  })

  const expenseCategories = categories.filter((category) => category.type === "expense")
  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories]
  )

  const monthlyTransactions = useMemo(
    () => transactions.filter((transaction) => getMonthKey(transaction.date) === month),
    [month, transactions]
  )

  const filteredTransactions = useMemo(
    () =>
      monthlyTransactions.filter((transaction) => {
        const matchesType = typeFilter === "all" || transaction.type === typeFilter
        const matchesCategory =
          categoryFilter === "all" || transaction.categoryId === categoryFilter

        return matchesType && matchesCategory
      }),
    [categoryFilter, monthlyTransactions, typeFilter]
  )

  const income = sumTransactions(monthlyTransactions, "income")
  const expenses = sumTransactions(monthlyTransactions, "expense")
  const balance = income - expenses

  const categorySpending = useMemo(() => {
    return expenseCategories
      .map((category) => ({
        category,
        spent: monthlyTransactions
          .filter(
            (transaction) =>
              transaction.type === "expense" && transaction.categoryId === category.id
          )
          .reduce((total, transaction) => total + transaction.amount, 0),
      }))
      .filter((item) => item.spent > 0)
      .sort((a, b) => b.spent - a.spent)
  }, [expenseCategories, monthlyTransactions])

  const monthlyBudgets = budgets.filter((budget) => budget.month === month)
  const totalBudgetLimit = monthlyBudgets.reduce((total, budget) => total + budget.limit, 0)
  const totalBudgetUsage = totalBudgetLimit ? Math.min((expenses / totalBudgetLimit) * 100, 100) : 0

  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const applyTheme = () => {
      const dark = settings.theme === "dark" || (settings.theme === "system" && media.matches)
      root.classList.toggle("dark", dark)
    }

    applyTheme()
    media.addEventListener("change", applyTheme)

    return () => media.removeEventListener("change", applyTheme)
  }, [settings.theme])

  function openNewTransaction(type: TransactionType = "expense") {
    setEditingTransaction(null)
    setTransactionForm({
      ...emptyTransactionForm,
      type,
      categoryId: type === "income" ? "income" : "food",
    })
    setDatePickerOpen(false)
    setTransactionDialogOpen(true)
  }

  function openEditTransaction(transaction: Transaction) {
    setEditingTransaction(transaction)
    setTransactionForm({
      date: transaction.date,
      type: transaction.type,
      amount: String(transaction.amount),
      categoryId: transaction.categoryId,
      note: transaction.note,
    })
    setDatePickerOpen(false)
    setTransactionDialogOpen(true)
  }

  function saveTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const amount = Number(transactionForm.amount)
    if (!amount || amount <= 0) {
      return
    }

    const input = {
      date: transactionForm.date,
      type: transactionForm.type,
      amount,
      categoryId: transactionForm.categoryId,
      note: transactionForm.note.trim(),
    }

    if (editingTransaction) {
      updateTransaction(editingTransaction.id, input)
    } else {
      addTransaction(input)
    }

    setTransactionDialogOpen(false)
  }

  function saveBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const limit = Number(budgetForm.limit)
    if (!limit || limit <= 0) {
      return
    }

    upsertBudget({
      month,
      categoryId: budgetForm.categoryId,
      limit,
    })
    setBudgetForm({ categoryId: "food", limit: "" })
  }

  function exportJson() {
    downloadFile(
      `financial-tracker-${month}.json`,
      JSON.stringify({ transactions, categories, budgets, settings }, null, 2),
      "application/json"
    )
  }

  function exportCsv() {
    const rows = [
      ["date", "type", "amount", "category", "note", "createdAt"],
      ...transactions.map((transaction) => [
        transaction.date,
        transaction.type,
        String(transaction.amount),
        categoryById.get(transaction.categoryId)?.name ?? "Unknown",
        transaction.note,
        transaction.createdAt,
      ]),
    ]
    const csv = rows
      .map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","))
      .join("\n")

    downloadFile(`financial-tracker-${month}.csv`, csv, "text/csv")
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Wallet className="size-5" />
              </span>
              <div>
                <h1 className="text-xl font-semibold">Financial Tracker</h1>
                <p className="text-sm text-muted-foreground">Local budget and daily cash flow</p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="Month"
              className="w-[145px]"
              type="month"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
            />
            <Button variant="outline" onClick={() => openNewTransaction("income")}>
              <ArrowUpRight /> Income
            </Button>
            <Button onClick={() => openNewTransaction("expense")}>
              <Plus /> Expense
            </Button>
          </div>
        </header>

        <section className="grid gap-3 md:grid-cols-4">
          <SummaryCard
            title="Income"
            value={formatMoney(income, settings.currency)}
            detail={`${monthlyTransactions.filter((item) => item.type === "income").length} entries`}
            tone="income"
          />
          <SummaryCard
            title="Expenses"
            value={formatMoney(expenses, settings.currency)}
            detail={`${monthlyTransactions.filter((item) => item.type === "expense").length} entries`}
            tone="expense"
          />
          <SummaryCard
            title="Balance"
            value={formatMoney(balance, settings.currency)}
            detail={balance >= 0 ? "Cash-positive month" : "Spending over income"}
            tone={balance >= 0 ? "income" : "expense"}
          />
          <Card className="rounded-lg">
            <CardHeader>
              <CardTitle>Budget status</CardTitle>
              <CardDescription>
                {totalBudgetLimit
                  ? `${formatMoney(expenses, settings.currency)} of ${formatMoney(totalBudgetLimit, settings.currency)}`
                  : "No monthly budgets yet"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Progress value={totalBudgetUsage} />
            </CardContent>
          </Card>
        </section>

        <Tabs defaultValue="dashboard" className="gap-4">
          <TabsList className="max-w-full flex-wrap justify-start sm:w-fit sm:flex-nowrap">
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            <TabsTrigger value="transactions">Transactions</TabsTrigger>
            <TabsTrigger value="budgets">Budgets</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="grid gap-4 lg:grid-cols-[1fr_380px]">
            <Card className="rounded-lg">
              <CardHeader>
                <CardTitle>Top categories</CardTitle>
                <CardDescription>Expense mix for {month}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {categorySpending.length ? (
                  categorySpending.slice(0, 6).map(({ category, spent }) => {
                    const percent = expenses ? (spent / expenses) * 100 : 0

                    return (
                      <div key={category.id} className="space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <CategoryIcon category={category} />
                            <span className="font-medium">{category.name}</span>
                          </div>
                          <span className="tabular-nums">
                            {formatMoney(spent, settings.currency)}
                          </span>
                        </div>
                        <Progress value={percent} />
                      </div>
                    )
                  })
                ) : (
                  <EmptyState label="No expense categories for this month." />
                )}
              </CardContent>
            </Card>

            <RecentTransactions
              transactions={monthlyTransactions.slice(0, 6)}
              categories={categoryById}
              currency={settings.currency}
              onEdit={openEditTransaction}
            />
          </TabsContent>

          <TabsContent value="transactions" className="space-y-4">
            <Card className="rounded-lg">
              <CardHeader>
                <CardTitle>Transactions</CardTitle>
                <CardDescription>Add, edit, delete, and filter records.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2 sm:grid-cols-[145px_145px_1fr_auto]">
                  <OptionSelect
                    className="w-[145px]"
                    value={typeFilter}
                    onValueChange={(value) => setTypeFilter(value as "all" | TransactionType)}
                    options={[
                      { value: "all", label: "All types" },
                      { value: "income", label: "Income" },
                      { value: "expense", label: "Expense" },
                    ]}
                  />
                  <OptionSelect
                    className="w-[145px]"
                    value={categoryFilter}
                    onValueChange={setCategoryFilter}
                    options={[
                      { value: "all", label: "All categories" },
                      ...categories.map((category) => ({
                        value: category.id,
                        label: category.name,
                      })),
                    ]}
                  />
                  <div className="flex items-center gap-2 rounded-lg border px-2 text-sm text-muted-foreground">
                    <Search className="size-4" />
                    <span>{filteredTransactions.length} matching records</span>
                  </div>
                  <Button onClick={() => openNewTransaction("expense")}>
                    <Plus /> Add
                  </Button>
                </div>

                <div className="hidden md:block">
                  <TransactionTable
                    transactions={filteredTransactions}
                    categories={categoryById}
                    currency={settings.currency}
                    onEdit={openEditTransaction}
                    onDelete={deleteTransaction}
                  />
                </div>
                <div className="grid gap-2 md:hidden">
                  {filteredTransactions.map((transaction) => (
                    <TransactionListItem
                      key={transaction.id}
                      transaction={transaction}
                      category={categoryById.get(transaction.categoryId)}
                      currency={settings.currency}
                      onEdit={() => openEditTransaction(transaction)}
                      onDelete={() => deleteTransaction(transaction.id)}
                    />
                  ))}
                  {!filteredTransactions.length && <EmptyState label="No transactions found." />}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="budgets" className="grid gap-4 lg:grid-cols-[340px_1fr]">
            <Card className="rounded-lg">
              <CardHeader>
                <CardTitle>Monthly budget</CardTitle>
                <CardDescription>Set category limits for {month}.</CardDescription>
              </CardHeader>
              <CardContent>
                <form className="space-y-3" onSubmit={saveBudget}>
                  <div className="space-y-1.5">
                    <Label htmlFor="budget-category">Category</Label>
                    <OptionSelect
                      id="budget-category"
                      value={budgetForm.categoryId}
                      onValueChange={(categoryId) =>
                        setBudgetForm((form) => ({ ...form, categoryId }))
                      }
                      options={expenseCategories.map((category) => ({
                        value: category.id,
                        label: category.name,
                      }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="budget-limit">Limit</Label>
                    <Input
                      id="budget-limit"
                      min="0"
                      step="1"
                      type="number"
                      value={budgetForm.limit}
                      onChange={(event) =>
                        setBudgetForm((form) => ({ ...form, limit: event.target.value }))
                      }
                    />
                  </div>
                  <Button className="w-full" type="submit">
                    Save budget
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader>
                <CardTitle>Budget usage</CardTitle>
                <CardDescription>Progress counts matching expenses in {month} only.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {monthlyBudgets.length ? (
                  monthlyBudgets.map((budget) => (
                    <BudgetRow
                      key={budget.id}
                      budget={budget}
                      category={categoryById.get(budget.categoryId)}
                      spent={
                        monthlyTransactions
                          .filter(
                            (transaction) =>
                              transaction.type === "expense" &&
                              transaction.categoryId === budget.categoryId
                          )
                          .reduce((total, transaction) => total + transaction.amount, 0)
                      }
                      currency={settings.currency}
                      onDelete={() => deleteBudget(budget.id)}
                    />
                  ))
                ) : (
                  <EmptyState label="No budgets set for this month." />
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="settings" className="grid gap-4 lg:grid-cols-2">
            <Card className="rounded-lg">
              <CardHeader>
                <CardTitle>Display</CardTitle>
                <CardDescription>Theme and currency preferences persist locally.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                  <div className="flex items-center gap-2">
                    {settings.theme === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />}
                    <div>
                      <p className="font-medium">Dark mode</p>
                      <p className="text-xs text-muted-foreground">Switches between light and dark.</p>
                    </div>
                  </div>
                  <Switch
                    checked={settings.theme === "dark"}
                    onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="theme">Theme</Label>
                    <OptionSelect
                      id="theme"
                      value={settings.theme}
                      onValueChange={(value) => setTheme(value as typeof settings.theme)}
                      options={[
                        { value: "light", label: "Light" },
                        { value: "dark", label: "Dark" },
                        { value: "system", label: "System" },
                      ]}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="currency">Currency</Label>
                    <Input id="currency" readOnly value={settings.currency} />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader>
                <CardTitle>Export</CardTitle>
                <CardDescription>Download the current local store.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={exportCsv}>
                  <Download /> CSV
                </Button>
                <Button variant="outline" onClick={exportJson}>
                  <Download /> JSON
                </Button>
                <Button variant="destructive" onClick={clearData}>
                  <Trash2 /> Clear local data
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={transactionDialogOpen} onOpenChange={setTransactionDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={saveTransaction}>
            <DialogHeader>
              <DialogTitle>
                {editingTransaction ? "Edit transaction" : "Add transaction"}
              </DialogTitle>
              <DialogDescription>
                Records are stored in this browser with Zustand persistence.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3 py-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="transaction-date">Date</Label>
                <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      id="transaction-date"
                      type="button"
                      variant="outline"
                      className="w-full justify-between font-normal"
                    >
                      {transactionForm.date}
                      <ChevronDown className="size-4 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={parseLocalDate(transactionForm.date)}
                      onSelect={(date) => {
                        if (!date) {
                          return
                        }

                        setTransactionForm((form) => ({
                          ...form,
                          date: formatLocalDate(date),
                        }))
                        setDatePickerOpen(false)
                      }}
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="transaction-type">Type</Label>
                <OptionSelect
                  id="transaction-type"
                  value={transactionForm.type}
                  onValueChange={(value) => {
                    const type = value as TransactionType

                    setTransactionForm((form) => ({
                      ...form,
                      type,
                      categoryId: type === "income" ? "income" : "food",
                    }))
                  }}
                  options={[
                    { value: "income", label: "Income" },
                    { value: "expense", label: "Expense" },
                  ]}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="transaction-amount">Amount</Label>
                <Input
                  id="transaction-amount"
                  min="0"
                  required
                  step="1"
                  type="number"
                  value={transactionForm.amount}
                  onChange={(event) =>
                    setTransactionForm((form) => ({ ...form, amount: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="transaction-category">Category</Label>
                <OptionSelect
                  id="transaction-category"
                  value={transactionForm.categoryId}
                  onValueChange={(categoryId) =>
                    setTransactionForm((form) => ({ ...form, categoryId }))
                  }
                  options={categories
                    .filter((category) => category.type === transactionForm.type)
                    .map((category) => ({
                      value: category.id,
                      label: category.name,
                    }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="transaction-note">Note</Label>
                <Input
                  id="transaction-note"
                  value={transactionForm.note}
                  onChange={(event) =>
                    setTransactionForm((form) => ({ ...form, note: event.target.value }))
                  }
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="submit">{editingTransaction ? "Save changes" : "Add record"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  )
}

function SummaryCard({
  title,
  value,
  detail,
  tone,
}: {
  title: string
  value: string
  detail: string
  tone: "income" | "expense"
}) {
  const positive = tone === "income"

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardAction>
          <span
            className={cn(
              "flex size-8 items-center justify-center rounded-lg",
              positive
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
            )}
          >
            {positive ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}
          </span>
        </CardAction>
        <CardDescription>{detail}</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  )
}

function RecentTransactions({
  transactions,
  categories,
  currency,
  onEdit,
}: {
  transactions: Transaction[]
  categories: Map<string, Category>
  currency: string
  onEdit: (transaction: Transaction) => void
}) {
  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>Recent transactions</CardTitle>
        <CardDescription>Latest records for the selected month</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {transactions.length ? (
          transactions.map((transaction) => (
            <TransactionListItem
              key={transaction.id}
              transaction={transaction}
              category={categories.get(transaction.categoryId)}
              currency={currency}
              onEdit={() => onEdit(transaction)}
            />
          ))
        ) : (
          <EmptyState label="No transactions yet." />
        )}
      </CardContent>
    </Card>
  )
}

function TransactionTable({
  transactions,
  categories,
  currency,
  onEdit,
  onDelete,
}: {
  transactions: Transaction[]
  categories: Map<string, Category>
  currency: string
  onEdit: (transaction: Transaction) => void
  onDelete: (id: string) => void
}) {
  if (!transactions.length) {
    return <EmptyState label="No transactions found." />
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead>Category</TableHead>
          <TableHead>Type</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead>Note</TableHead>
          <TableHead className="w-20 text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((transaction) => {
          const category = categories.get(transaction.categoryId)

          return (
            <TableRow key={transaction.id}>
              <TableCell>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5 text-muted-foreground" />
                  {transaction.date}
                </span>
              </TableCell>
              <TableCell>{category?.name ?? "Unknown"}</TableCell>
              <TableCell>
                <Badge variant={transaction.type === "income" ? "secondary" : "outline"}>
                  {transaction.type}
                </Badge>
              </TableCell>
              <TableCell
                className={cn(
                  "text-right font-medium tabular-nums",
                  transaction.type === "income"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                )}
              >
                {transaction.type === "income" ? "+" : "-"}
                {formatMoney(transaction.amount, currency)}
              </TableCell>
              <TableCell className="max-w-[220px] truncate text-muted-foreground">
                {transaction.note || "-"}
              </TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  <Button size="icon-sm" variant="ghost" onClick={() => onEdit(transaction)}>
                    <Pencil />
                    <span className="sr-only">Edit</span>
                  </Button>
                  <Button size="icon-sm" variant="ghost" onClick={() => onDelete(transaction.id)}>
                    <Trash2 />
                    <span className="sr-only">Delete</span>
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

function TransactionListItem({
  transaction,
  category,
  currency,
  onEdit,
  onDelete,
}: {
  transaction: Transaction
  category?: Category
  currency: string
  onEdit: () => void
  onDelete?: () => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
      <div className="flex min-w-0 items-center gap-3">
        {category ? <CategoryIcon category={category} /> : <CircleDollarSign className="size-5" />}
        <div className="min-w-0">
          <p className="truncate font-medium">{category?.name ?? "Unknown"}</p>
          <p className="truncate text-xs text-muted-foreground">
            {transaction.date} {transaction.note ? `- ${transaction.note}` : ""}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <p
          className={cn(
            "text-right font-medium tabular-nums",
            transaction.type === "income"
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-rose-600 dark:text-rose-400"
          )}
        >
          {transaction.type === "income" ? "+" : "-"}
          {formatMoney(transaction.amount, currency)}
        </p>
        <Button size="icon-sm" variant="ghost" onClick={onEdit}>
          <Pencil />
          <span className="sr-only">Edit</span>
        </Button>
        {onDelete && (
          <Button size="icon-sm" variant="ghost" onClick={onDelete}>
            <Trash2 />
            <span className="sr-only">Delete</span>
          </Button>
        )}
      </div>
    </div>
  )
}

function BudgetRow({
  budget,
  category,
  spent,
  currency,
  onDelete,
}: {
  budget: Budget
  category?: Category
  spent: number
  currency: string
  onDelete: () => void
}) {
  const usage = Math.min((spent / budget.limit) * 100, 100)

  return (
    <div className="space-y-2 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {category && <CategoryIcon category={category} />}
          <div>
            <p className="font-medium">{category?.name ?? "Unknown"}</p>
            <p className="text-xs text-muted-foreground">
              {formatMoney(spent, currency)} of {formatMoney(budget.limit, currency)}
            </p>
          </div>
        </div>
        <Button size="icon-sm" variant="ghost" onClick={onDelete}>
          <Trash2 />
          <span className="sr-only">Delete budget</span>
        </Button>
      </div>
      <Progress value={usage} />
    </div>
  )
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
      {label}
    </div>
  )
}
