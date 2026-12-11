import Image from "next/image";

export function Wordmark({ label, width = 120 }: { label: string; width?: number }) {
  return <Image src="/landing/galini-wordmark.webp" alt={label} width={width} height={Math.round(width * 37 / 120)} className="h-auto max-w-full" unoptimized />;
}
