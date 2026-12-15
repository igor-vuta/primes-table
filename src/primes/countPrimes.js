/**
 * π(x): how many primes are there up to x?
 *
 * Counting is much cheaper than listing. This is the "Lucy Hedgehog" variant of
 * Legendre's method, O(x^(3/4)) time and O(sqrt x) memory, versus O(x) memory to
 * sieve everything up to x. π(2.3e10), which the 1,000,000,000th prime needs,
 * takes about a tenth of a second.
 *
 * How it works: let S(v) be the count of numbers in 2..v that survive
 * crossing out multiples of the primes processed so far. Start with
 * S(v) = v - 1 (nothing crossed out). Processing prime p removes the numbers whose
 * smallest prime factor is p:
 *
 *   S(v) -= S(floor(v / p)) - S(p - 1)     for every v >= p^2
 *
 * After every prime up to sqrt(x), S(x) = π(x). The only values of v ever
 * needed are floor(x / k), and there are just ~2 sqrt(x) of them, stored in
 * two arrays: `small[v]` for v <= sqrt(x) and `large[k]` = S(floor(x / k)).
 *
 * Exact for x up to ~1e15 (all values stay well inside double precision).
 *
 * @param {number} x
 * @returns {number}
 */
export function countPrimesUpTo(x) {
  x = Math.floor(x);
  if (x < 2) return 0;

  const root = integerSqrt(x);
  const small = new Float64Array(root + 1); // small[v] = S(v)
  const large = new Float64Array(root + 1); // large[k] = S(floor(x / k))
  for (let v = 1; v <= root; v++) {
    small[v] = v - 1;
    large[v] = Math.floor(x / v) - 1;
  }

  for (let p = 2; p <= root; p++) {
    if (small[p] === small[p - 1]) continue; // p was crossed out: not prime
    const primesBelowP = small[p - 1];
    const pSquared = p * p;

    // large[k] holds S(x / k); only update entries whose value is >= p^2.
    const kLimit = Math.min(root, Math.floor(x / pSquared));
    for (let k = 1; k <= kLimit; k++) {
      const kp = k * p;
      const sAtQuotient = kp <= root ? large[kp] : small[Math.floor(x / kp)];
      large[k] -= sAtQuotient - primesBelowP;
    }
    for (let v = root; v >= pSquared; v--) {
      small[v] -= small[Math.floor(v / p)] - primesBelowP;
    }
  }
  return large[1];
}

/** floor(sqrt(x)), corrected for floating-point rounding. */
export function integerSqrt(x) {
  let r = Math.floor(Math.sqrt(x));
  while (r * r > x) r--;
  while ((r + 1) * (r + 1) <= x) r++;
  return r;
}
