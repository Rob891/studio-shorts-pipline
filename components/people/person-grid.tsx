import { PersonCard } from "@/components/people/person-card";
import type { FamousPerson } from "@/lib/schemas/famous-person";

export function PersonGrid({ people, selectedPerson, onSelect }: { people: FamousPerson[]; selectedPerson: FamousPerson | null; onSelect: (person: FamousPerson) => void }) {
  return <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3" aria-label="Famous-person discovery results">{people.map((person) => <PersonCard key={person.id} person={person} selected={selectedPerson?.id === person.id} onSelect={onSelect} />)}</div>;
}
