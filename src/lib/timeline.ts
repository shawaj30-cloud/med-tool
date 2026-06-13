import type { RotationMilestone } from "./types";

export function daysUntil(fromDate: string, toDate: string): number {
  const from = new Date(fromDate);
  from.setHours(0, 0, 0, 0);
  const to = new Date(toDate);
  to.setHours(0, 0, 0, 0);
  return Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

export function getUpcomingMilestones(
  milestones: RotationMilestone[],
  fromDate: string,
  withinDays = 365
): RotationMilestone[] {
  return milestones
    .filter((m) => {
      const d = daysUntil(fromDate, m.date);
      return d >= 0 && d <= withinDays;
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function getNextMilestone(
  milestones: RotationMilestone[],
  fromDate: string
): RotationMilestone | null {
  const upcoming = getUpcomingMilestones(milestones, fromDate);
  return upcoming[0] ?? null;
}

export function getOsceMilestones(milestones: RotationMilestone[]): RotationMilestone[] {
  return milestones.filter((m) => m.type === "osce").sort((a, b) => a.date.localeCompare(b.date));
}

export function getShelfMilestone(milestones: RotationMilestone[]): RotationMilestone | null {
  return milestones.find((m) => m.type === "shelf") ?? null;
}

export function daysUntilNextOsce(milestones: RotationMilestone[], fromDate: string): number | null {
  const osces = getOsceMilestones(milestones)
    .map((m) => ({ m, days: daysUntil(fromDate, m.date) }))
    .filter(({ days }) => days >= 0);
  if (osces.length === 0) return null;
  return Math.min(...osces.map((o) => o.days));
}

export function formatMilestoneCountdown(fromDate: string, milestoneDate: string): string {
  const d = daysUntil(fromDate, milestoneDate);
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  if (d < 0) return `${Math.abs(d)} days ago`;
  return `${d} days`;
}
