export function usedBy(count: number, noun: string) {
  if (count === 0) {
    return 'Not used'
  }
  return `Used by ${count} ${count === 1 ? noun : `${noun}s`}`
}
