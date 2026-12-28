import type {Inventory, Rate} from "./database";

export function rental(item: Pick<Inventory,"asset_kind"|"asset_rentable">) {
  return (item.asset_kind ?? "rental") === "rental" && item.asset_rentable !== false;
}

export function canApprove(rate: Rate) {
  return rate.status === "draft" && !rate.historical_2026 && !rate.unit_review &&
    (!rate.inventory_id || (rate.duration_minutes ?? 1440) <= 1440);
}

export function backupReview() {
  const configured = process.env.ANDYMEDIA_BACKUP_VERIFIED_AT;
  const last = configured && Number.isFinite(Date.parse(configured)) ? Date.parse(configured) : Date.UTC(2026,11,28);
  const days = Math.floor((Date.now() - last)/86400000);
  return {last, days, review: days > 7 || days < 0};
}
