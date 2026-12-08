export function budgetProgress(planned: number | null, totalMinor: string) {
  if (planned === null) return null
  const budget = BigInt(planned)
  const spent = BigInt(totalMinor)
  const difference = budget - spent
  const percentage = budget > 0n ? (spent * 1000n + budget / 2n) / budget : null
  const status = difference < 0n ? 'Over budget' : difference === 0n ? 'Budget reached'
    : spent * 100n >= budget * 80n ? 'Approaching budget' : 'Within budget'
  return {
    budget,
    remaining: difference > 0n ? difference : 0n,
    overspent: difference < 0n ? -difference : 0n,
    percent: percentage === null ? null : `${percentage / 10n}.${percentage % 10n}%`,
    progress: percentage === null ? null : Number(percentage > 1000n ? 1000n : percentage),
    status,
  }
}
