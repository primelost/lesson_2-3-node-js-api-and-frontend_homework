import type { Loan, Snapshot } from '../shared/loan.ts'
import { STOCK } from './seed.ts'
import { store } from './store.ts'
import { HttpError } from './http.ts'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function listLoans(_url: URL): Promise<Snapshot> {
  return { stock: STOCK, loans: await store.list() }
}

export async function createLoan(body: unknown): Promise<Loan> {
  if (!isRecord(body)
    || typeof body.borrower !== 'string'
    || body.borrower.trim().length === 0
    || typeof body.quantity !== 'number'
    || !Number.isInteger(body.quantity)
    || body.quantity < 1
    || body.quantity > 3) {
    throw new HttpError(400, 'INVALID_INPUT', 'Укажите имя и целое количество от 1 до 3.')
  }

  const borrower = body.borrower.trim()
  const quantity = body.quantity

  return store.edit(draft => {
    const issued = draft.reduce(
      (total, loan) => total + (loan.status === 'active' ? loan.quantity : 0),
      0,
    )
    if (quantity > STOCK - issued) {
      throw new HttpError(409, 'NOT_ENOUGH_STOCK', 'Недостаточно микрофонов в наличии.')
    }

    const loan: Loan = {
      id: crypto.randomUUID(),
      borrower,
      quantity,
      status: 'active',
    }
    draft.push(loan)
    return loan
  })
}

export async function returnLoan(id: string, body: unknown): Promise<Loan> {
  if (!isRecord(body) || body.status !== 'returned') {
    throw new HttpError(400, 'INVALID_RETURN', 'Для возврата укажите status: returned.')
  }

  return store.edit(draft => {
    const index = draft.findIndex(loan => loan.id === id)
    if (index === -1) {
      throw new HttpError(404, 'NOT_FOUND', 'Выдача не найдена.')
    }

    const loan = draft[index]
    if (loan.status === 'returned') return loan

    const returned: Loan = { ...loan, status: 'returned' }
    draft[index] = returned
    return returned
  })
}

