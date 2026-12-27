import { cn } from "@/lib/utils";

/** Logo G-SENPAIE : « AIE » suit la couleur du texte (clair/sombre), le reste garde la couleur de la marque. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="-6 -92 978 200" role="img" aria-label="G-SENPAIE" className={cn("h-8 w-auto text-foreground", className)} xmlns="http://www.w3.org/2000/svg">
      <circle cx="617" cy="50" r="84" fill="#8DC63F"/><path transform="translate(0 0)" d="M0 0H120V100H0ZM30 34H120V56H52V66H84V78H30Z" fill="#8DC63F" fill-rule="evenodd"/><path transform="translate(125 0)" d="M0 40H52V60H0Z" fill="#8DC63F" fill-rule="evenodd"/><path transform="translate(182 0)" d="M0 0H120V26H34V40H120V100H0V74H86V60H0Z" fill="#8DC63F" fill-rule="evenodd"/><path transform="translate(307 0)" d="M0 0H120V26H34V40H100V60H34V74H120V100H0Z" fill="#8DC63F" fill-rule="evenodd"/><path transform="translate(432 0)" d="M0 0H34L86 44V0H120V100H86L34 56V100H0Z" fill="#8DC63F" fill-rule="evenodd"/><path transform="translate(557 0)" d="M0 0H120V70H34V100H0ZM34 26H92V44H34Z" fill="#fff" fill-rule="evenodd"/><path transform="translate(682 0)" d="M0 100V0H120V100H86V62H34V100ZM34 26H86V44H34Z" fill="currentColor" fill-rule="evenodd"/><path transform="translate(807 0)" d="M0 0H34V100H0Z" fill="currentColor" fill-rule="evenodd"/><path transform="translate(846 0)" d="M0 0H120V26H34V40H100V60H34V74H120V100H0Z" fill="currentColor" fill-rule="evenodd"/><path d="M663 12 L677 -52" stroke="#fff" strokeWidth="7" fill="none"/><path d="M691 -96 L663 -52 L679 -54 L697 -42 Z" fill="#00703C"/><path d="M661 -45 L678 -49 L699 -37 L697 -31 L678 -41 L663 -37 Z" fill="#8DC63F"/>
    </svg>
  );
}
