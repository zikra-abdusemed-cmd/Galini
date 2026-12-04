import { initial } from "./labels";

export function Avatar({ alias, size = 40 }: { alias: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className="grid shrink-0 place-items-center rounded-full bg-pink-100 text-sm font-semibold text-pink-600"
    >
      {initial(alias)}
    </span>
  );
}
