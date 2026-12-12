export type WeightedMember = { userId: string; weight: bigint | number };
export type Allocation = { userId: string; amountPaisa: bigint; weight: bigint };

export function allocateLargestRemainder(totalPaisa: bigint, members: WeightedMember[]): Allocation[] {
  if (totalPaisa < 0n) throw new RangeError("Total amount cannot be negative");
  if (members.length === 0) {
    if (totalPaisa === 0n) return [];
    throw new RangeError("At least one member is required");
  }
  const ids = new Set<string>();
  const normalized = members.map(({ userId, weight }) => {
    if (!userId || ids.has(userId)) throw new TypeError("Member IDs must be non-empty and unique");
    ids.add(userId);
    const value = BigInt(weight);
    if (value < 0n) throw new RangeError("Weights cannot be negative");
    return { userId, weight: value };
  });
  const hasWeight = normalized.some((member) => member.weight > 0n);
  const weighted = normalized.map((member) => ({
    ...member,
    effectiveWeight: hasWeight ? member.weight : 1n,
  }));
  const totalWeight = weighted.reduce((sum, member) => sum + member.effectiveWeight, 0n);
  const shares = weighted.map((member) => {
    const numerator = totalPaisa * member.effectiveWeight;
    return {
      userId: member.userId,
      weight: member.effectiveWeight,
      amountPaisa: numerator / totalWeight,
      remainder: numerator % totalWeight,
    };
  });
  let remaining = totalPaisa - shares.reduce((sum, share) => sum + share.amountPaisa, 0n);
  const ranked = [...shares].sort((a, b) =>
    a.remainder === b.remainder
      ? a.userId.localeCompare(b.userId)
      : a.remainder > b.remainder ? -1 : 1,
  );
  const extra = new Set<string>();
  for (const share of ranked) {
    if (remaining === 0n) break;
    extra.add(share.userId);
    remaining -= 1n;
  }
  return shares.map(({ userId, weight, amountPaisa }) => ({
    userId,
    weight,
    amountPaisa: amountPaisa + (extra.has(userId) ? 1n : 0n),
  }));
}

export function parseTakaToPaisa(value: string): bigint {
  const normalized = value.trim();
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(normalized)) {
    throw new TypeError("Enter a valid amount with up to two decimal places");
  }
  const [taka, poisha = ""] = normalized.split(".");
  return BigInt(taka) * 100n + BigInt(poisha.padEnd(2, "0") || "0");
}

export function formatPaisa(amount: bigint, locale: "en-BD" | "bn-BD" = "en-BD"): string {
  const negative = amount < 0n;
  const absolute = negative ? -amount : amount;
  const taka = absolute / 100n;
  const poisha = (absolute % 100n).toString().padStart(2, "0");
  const formatted = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(taka);
  return `${negative ? "-" : ""}৳${formatted}.${poisha}`;
}
