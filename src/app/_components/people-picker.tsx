import { CheckIcon, UsersIcon } from "lucide-react";

import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "~/components/ui/command";
import { type Group, type Person, type Tag } from "~/lib/types";
import { PersonAvatar } from "./person-avatar";
import { useSearch } from "./use-search";

type Props = {
  /** Who is marked already */
  tags?: Tag[];
  /** Only offers people who may see this event */
  eventId?: string;
  onToggle: (userId: string, add: boolean, person: Person) => void;
  /** Also offers these groups */
  groups?: {
    all: Group[];
    added: Group[];
    onToggle: (groupId: string, add: boolean) => void;
  };
};

/** Dialog to mark people or to take the mark away again */
export function PeoplePicker({
  open,
  onOpenChange,
  title,
  ...props
}: Props & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
}) {
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description="Nach Namen suchen und auswählen"
    >
      <Picker {...props} />
    </CommandDialog>
  );
}

function Picker({ tags, eventId, onToggle, groups }: Props) {
  const { text, setText, result } = useSearch(eventId);
  const people = result.data?.people ?? [];
  const query = text.trim().toLowerCase();
  const shownGroups =
    groups?.all.filter(({ name }) => name.toLowerCase().includes(query)) ?? [];

  return (
    <Command shouldFilter={false} loop>
      <CommandInput
        value={text}
        onValueChange={setText}
        placeholder="Name suchen"
      />
      <CommandList>
        {result.isSuccess && people.length + shownGroups.length === 0 && (
          <p className="text-muted-foreground px-3 py-6 text-center text-sm">
            Niemand gefunden.
          </p>
        )}
        {groups && shownGroups.length > 0 && (
          <CommandGroup heading="Gruppen">
            {shownGroups.map((group) => {
              const isAdded = groups.added.some(({ id }) => id === group.id);
              return (
                <CommandItem
                  key={group.id}
                  value={`group-${group.id}`}
                  aria-checked={isAdded}
                  onSelect={() => groups.onToggle(group.id, !isAdded)}
                >
                  <span className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-full">
                    <UsersIcon className="size-4" />
                  </span>
                  <span className="truncate font-medium">{group.name}</span>
                  {isAdded && <CheckIcon className="ml-auto size-5" />}
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}
        <CommandGroup
          heading={
            shownGroups.length > 0 && people.length > 0 ? "Leute" : undefined
          }
        >
          {people.map((person) => {
            const tag = tags?.find((row) => row.id === person.id);
            return (
              <CommandItem
                key={person.id}
                value={person.id}
                disabled={!tags || (tag && !tag.canRemove)}
                aria-checked={!!tag}
                onSelect={() => onToggle(person.id, !tag, person)}
              >
                <PersonAvatar person={person} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {person.name}
                  </span>
                  <span className="text-muted-foreground block text-sm">
                    {person.code}
                  </span>
                </span>
                {tag && <CheckIcon className="ml-auto size-5" />}
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
