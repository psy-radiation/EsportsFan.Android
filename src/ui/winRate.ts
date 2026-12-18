import type { MemberProfile } from "@/data/community";

export function winRate({
  correct,
  incorrect,
}: MemberProfile["stats"]["all"]["winner"]) {
  const settled = correct + incorrect;
  if (!settled) return { label: "—", color: "text-muted-text" };

  const percent = Math.round((correct / settled) * 100);
  return {
    label: percent + "%",
    color:
      percent > 50
        ? "text-success"
        : percent < 50
          ? "text-prediction-loss"
          : "text-muted-text",
  };
}
