const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/**
 * Formats numeric BRL amounts as `R$ 249,90`.
 * Always render inside an element with `.tabular-nums`.
 */
export function formatBrl(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return 'R$ —'
  }
  return brlFormatter.format(amount)
}

export function formatTemperature(
  celsius: number,
  unit: 'C' | 'F' = 'C'
): string {
  if (unit === 'F') {
    return `${Math.round((celsius * 9) / 5 + 32)}°F`
  }
  return `${Math.round(celsius)}°C`
}

export function extractFirstName(fullNameOrEmail: string | null | undefined): string {
  if (!fullNameOrEmail) return 'STUDIO'
  const trimmed = fullNameOrEmail.trim()
  if (!trimmed) return 'STUDIO'
  const withoutDomain = trimmed.includes('@') ? trimmed.split('@')[0] : trimmed
  const firstToken = withoutDomain.split(/\s+/)[0]
  return (firstToken || 'STUDIO').toUpperCase()
}
