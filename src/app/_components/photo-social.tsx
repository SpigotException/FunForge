"use client";

import {
  MessageCircleIcon,
  SendIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import { formatTime } from "~/lib/format";
import { type PhotoDetails } from "~/lib/types";
import { cn } from "~/lib/utils";
import { api } from "~/trpc/react";
import { PersonAvatar } from "./person-avatar";

const barButton =
  "h-11 gap-2 rounded-full px-4 text-white tabular-nums hover:bg-white/15 hover:text-white dark:hover:bg-white/15";

/**
 * Likes and comments beside the open photo. On phones the comments stay
 * closed until they are asked for, so that the photo keeps its space.
 */
export function PhotoSocial({
  photoId,
  open,
  onToggle,
}: {
  photoId: string;
  open: boolean;
  onToggle: () => void;
}) {
  const utils = api.useUtils();
  const input = { id: photoId };
  const details = api.photo.details.useQuery(input);
  const refresh = () => utils.photo.details.invalidate(input);

  const react = api.photo.react.useMutation({
    onMutate: async ({ value }) => {
      await utils.photo.details.cancel(input);
      const before = utils.photo.details.getData(input);
      utils.photo.details.setData(
        input,
        (data) => data && withMine(data, value),
      );
      return before;
    },
    onError: (_error, _input, before) => {
      utils.photo.details.setData(input, before);
      toast.error("Das hat nicht geklappt.");
    },
    onSettled: refresh,
  });
  const toggle = (value: 1 | -1) =>
    react.mutate({ ...input, value: details.data?.mine === value ? 0 : value });

  const { likes, dislikes, mine, comments } = details.data ?? {};

  return (
    <aside className="flex shrink-0 flex-col bg-neutral-950 pb-[env(safe-area-inset-bottom)] lg:w-96 lg:border-l lg:border-white/10">
      <div className="flex items-center gap-1 p-2">
        <Button
          variant="ghost"
          className={barButton}
          disabled={!details.data}
          aria-label="Gefällt mir"
          aria-pressed={mine === 1}
          onClick={() => toggle(1)}
        >
          <ThumbsUpIcon
            className={cn("size-5", mine === 1 && "fill-primary text-primary")}
          />
          {likes ?? 0}
        </Button>
        <Button
          variant="ghost"
          className={barButton}
          disabled={!details.data}
          aria-label="Gefällt mir nicht"
          aria-pressed={mine === -1}
          onClick={() => toggle(-1)}
        >
          <ThumbsDownIcon
            className={cn("size-5", mine === -1 && "fill-white")}
          />
          {dislikes ?? 0}
        </Button>
        <Button
          variant="ghost"
          className={cn(barButton, "ml-auto lg:hidden")}
          aria-label="Kommentare"
          aria-expanded={open}
          onClick={onToggle}
        >
          <MessageCircleIcon className="size-5" />
          {comments?.length ?? 0}
        </Button>
      </div>

      <div
        className={cn(
          "min-h-0 flex-col border-t border-white/10 lg:flex lg:h-auto lg:flex-1",
          open ? "flex h-[45dvh]" : "hidden",
        )}
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
          {details.isError && (
            <p className="text-sm text-white/70">
              Die Kommentare konnten nicht geladen werden.
            </p>
          )}
          {comments?.length === 0 && (
            <p className="text-sm text-white/70">Noch keine Kommentare.</p>
          )}
          <ul className="grid gap-5">
            {comments?.map((comment) => (
              <Comment
                key={comment.id}
                comment={comment}
                onDeleted={() => void refresh()}
              />
            ))}
          </ul>
        </div>
        <CommentForm photoId={photoId} onSent={refresh} />
      </div>
    </aside>
  );
}

/** Applies the user's reaction right away, before the server answers. */
const withMine = (data: PhotoDetails, value: number): PhotoDetails => ({
  ...data,
  mine: value,
  likes: data.likes + Number(value === 1) - Number(data.mine === 1),
  dislikes: data.dislikes + Number(value === -1) - Number(data.mine === -1),
});

function Comment({
  comment,
  onDeleted,
}: {
  comment: PhotoDetails["comments"][number];
  onDeleted: () => void;
}) {
  const remove = api.photo.deleteComment.useMutation({
    onSuccess: onDeleted,
    onError: () => toast.error("Der Kommentar konnte nicht gelöscht werden."),
  });
  return (
    <li className="flex gap-3">
      <PersonAvatar person={comment.author} className="size-8" />
      <div className="min-w-0 flex-1 text-sm">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <Link
            href={`/u/${comment.author.id}`}
            className="font-medium wrap-anywhere hover:underline"
          >
            {comment.author.name}
          </Link>
          <span className="text-xs text-white/60">
            {formatTime(comment.createdAt)}
          </span>
        </div>
        <p className="mt-0.5 wrap-anywhere whitespace-pre-line">
          {comment.text}
        </p>
      </div>
      {comment.canDelete && (
        <Button
          variant="ghost"
          className="-mt-2 -mr-2 size-10 text-white/60 hover:bg-white/15 hover:text-white dark:hover:bg-white/15"
          aria-label="Kommentar löschen"
          disabled={remove.isPending}
          onClick={() => remove.mutate({ id: comment.id })}
        >
          <Trash2Icon className="size-4" />
        </Button>
      )}
    </li>
  );
}

function CommentForm({
  photoId,
  onSent,
}: {
  photoId: string;
  onSent: () => Promise<void>;
}) {
  const [text, setText] = useState("");
  const send = api.photo.comment.useMutation({
    onSuccess: async () => {
      setText("");
      await onSent();
    },
    onError: () => toast.error("Der Kommentar wurde nicht gesendet."),
  });
  return (
    <form
      className="flex gap-2 border-t border-white/10 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim() && !send.isPending) send.mutate({ id: photoId, text });
      }}
    >
      {/* 16px text on phones stops iOS from zooming into the field */}
      <input
        value={text}
        onChange={(event) => setText(event.target.value)}
        maxLength={500}
        aria-label="Kommentar schreiben"
        placeholder="Kommentar schreiben"
        enterKeyHint="send"
        className="h-11 min-w-0 flex-1 rounded-full bg-white/10 px-4 text-base outline-none placeholder:text-white/60 focus-visible:ring-2 focus-visible:ring-white/60 lg:text-sm"
      />
      <Button
        type="submit"
        className="size-11 rounded-full"
        aria-label="Senden"
        disabled={!text.trim() || send.isPending}
      >
        <SendIcon />
      </Button>
    </form>
  );
}
