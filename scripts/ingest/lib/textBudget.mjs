/**
 * Bounds long article text to a head+tail window instead of naive truncation.
 * Scientific papers put intro/methods at the start and results/discussion at
 * the end — a plain head slice silently drops the results section on any
 * article longer than the budget.
 */
export function boundText(text, maxChars, headRatio = 0.55) {
  if (text.length <= maxChars) return text;
  const headBudget = Math.floor(maxChars * headRatio);
  const tailBudget = maxChars - headBudget;
  return `${text.slice(0, headBudget)}\n\n[... texto recortado ...]\n\n${text.slice(-tailBudget)}`;
}
