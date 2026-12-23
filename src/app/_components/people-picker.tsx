import { CheckIcon } from "lucide-react";

import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "~/components/ui/command";
import { type Tag } from "~/lib/types";
import { PersonAvatar } from "./person-avatar";
import { useSearch } from "./use-search";

type Props = {
  /** Who is marked already */
  tags?: Tag[];
  /** Only offers people who may see this event */
  eventId?: string;
  onToggle: (userId: string, add: boolean) => void;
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

function Picker({ tags, eventId, onToggle }: Props) {
  const { text, setText, result } = useSearch(eventId);
  const people = result.data?.people ?? [];

  return (
    <Command shouldFilter={false} loop>
      <CommandInput
        value={text}
        onValueChange={setText}
        placeholder="Name suchen"
      />
      <CommandList>
        {result.isSuccess && people.length === 0 && (
          <p className="text-muted-foreground px-3 py-6 text-center text-sm">
            Niemand gefunden.
          </p>
        )}
        <CommandGroup>
          {people.map((person) => {
            const tag = tags?.find((row) => row.id === person.id);
            return (
              <CommandItem
                key={person.id}
                value={person.id}
                disabled={!tags || (tag && !tag.canRemove)}
                aria-checked={!!tag}
                onSelect={() => onToggle(person.id, !tag)}
              >
                <PersonAvatar person={person} />
                <span className="truncate font-medium">{person.name}</span>
                {tag && <CheckIcon className="ml-auto size-5" />}
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
