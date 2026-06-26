import { Segmented } from "@/components/design/primitives";

type Persona = "technical" | "novice";

const PERSONA_OPTIONS: { value: Persona; label: string }[] = [
  { value: "technical", label: "Tehnički" },
  { value: "novice", label: "Razumljivim jezikom" },
];

export function PersonaToggle({
  value,
  onChange,
}: {
  value: Persona;
  onChange: (p: Persona) => void;
}) {
  return <Segmented value={value} onChange={onChange} options={PERSONA_OPTIONS} />;
}
