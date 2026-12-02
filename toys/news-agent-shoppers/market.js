/* The market under "What happens to prices when AI agents do the shopping?"
 *
 * Varian's model of sales (1980), with an agent's cut added. One item, worth R to every shopper, sold by n stores
 * that each pay c for it. Some shoppers compare every store and buy the cheapest: here, the ones whose AI agent
 * actually compared. Everyone else visits one store and buys if the price is at most R.
 *
 * A store can't win both groups with one price: price high and it earns full margin from its own walk-ins;
 * price low and it might win the comparers too. So in equilibrium stores mix: each draws its price from F below,
 * which is the same as running random sales. Every price in the range earns the same profit, which is what a
 * store gets by never discounting: (1 − s)/n × (R − c).
 *
 *   For p in [lo, R]:  (1 − F(p))^(n−1) = (1 − s)/n × (R − p) / ( s × (p(1 − f) − c) )
 *
 * f is the agent's cut of the sales it sends. With "separate price for agents", stores spot the agents and price
 * the two groups apart: comparers get the competitive price c / (1 − f), everyone else pays R.
 */
(function (root) {
  'use strict';

  var R = 100;

  /* s: share of all purchases that are real comparisons. Returns the posted price a lone shopper meets on
     average, the best price a comparer finds on average, the lowest price any store posts, and F. */
  function equilibrium(s, n, c, f) {
    var floor = Math.min(R, c / (1 - f));
    if (s <= 1e-6) return { posted: R, best: R, lo: R, cdf: function (p) { return p >= R ? 1 : 0; } };
    if (s >= 0.9999 || floor >= R) return { posted: floor, best: floor, lo: floor, cdf: function (p) { return p >= floor ? 1 : 0; } };
    var A = (1 - s) / n, B = s;
    var lo = (A * R + B * c) / (A + B * (1 - f));
    function cdf(p) {
      if (p <= lo) return 0;
      if (p >= R) return 1;
      var x = A * (R - p) / (B * (p * (1 - f) - c));
      return 1 - Math.pow(Math.max(0, Math.min(1, x)), 1 / (n - 1));
    }
    // E[X] = lo + ∫ P(X > p) dp over [lo, R]; the cheapest of n draws survives with (1 − F)^n.
    var steps = 600, dp = (R - lo) / steps, posted = lo, best = lo;
    for (var k = 0; k < steps; k++) {
      var g = 1 - cdf(lo + (k + 0.5) * dp);
      posted += g * dp;
      best += Math.pow(g, n) * dp;
    }
    return { posted: posted, best: best, lo: lo, cdf: cdf };
  }

  /* v: agents (share using one, 0–1), match (0–1), first (0–1, takes the first offer), cut (0–1), stores, cost,
     split (stores price agents separately). */
  function outcome(v) {
    var q = v.match * (1 - v.first);          // share of an agent user's purchases that are real comparisons
    var s = v.agents * q;                      // share of all purchases that are comparisons
    var eq = equilibrium(s, v.stores, v.cost, v.cut);
    var floor = Math.min(R, v.cost / (1 - v.cut));
    var comparerPays = v.split ? floor : eq.best;
    var walkInPays = v.split ? R : eq.posted;  // a lone shopper, an unmatched item, or an agent that took the first offer
    var agentPays = q * comparerPays + (1 - q) * walkInPays;
    var alonePays = walkInPays;
    var avg = v.agents * agentPays + (1 - v.agents) * alonePays;
    var cut = v.cut * s * comparerPays;
    return {
      q: q, s: s, eq: eq, floor: floor,
      agentPays: agentPays, alonePays: alonePays, avg: avg,
      cut: cut, margin: avg - v.cost - cut
    };
  }

  root.AgentMarket = { R: R, equilibrium: equilibrium, outcome: outcome };
})(typeof window !== 'undefined' ? window : globalThis);
