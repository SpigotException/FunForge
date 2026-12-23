import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { initials } from "~/lib/format";
import { type Person } from "~/lib/types";
import { cn } from "~/lib/utils";

export function PersonAvatar({
  person,
  className,
}: {
  person: Pick<Person, "name" | "avatarUrl">;
  className?: string;
}) {
  return (
    <Avatar className={cn("size-9", className)}>
      {person.avatarUrl && <AvatarImage src={person.avatarUrl} alt="" />}
      <AvatarFallback className="text-foreground font-medium">
        {initials(person.name)}
      </AvatarFallback>
    </Avatar>
  );
}
