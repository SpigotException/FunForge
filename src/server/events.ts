import "server-only";

import { randomBytes } from "node:crypto";

import {
  type EventInput,
  type EventItem,
  type EventSummary,
  type Photo,
} from "~/lib/types";
import {
  deleteObjects,
  getJson,
  listObjects,
  putObject,
  signedUrl,
} from "./r2";

/**
 * There is no database. The bucket holds
 *   events/<event>.json
 *   photos/<event>/<photo>
 *   thumbs/<event>/<photo>
 * and a photo id carries its own details: <time>-<random>-<w>x<h>-<bytes>
 */
export const ID_PATTERN = /^[0-9a-f]{24}$/;
export const PHOTO_ID_PATTERN = /^\d{13}-[0-9a-f]{12}-(\d+)x(\d+)-(\d+)$/;

/** R2 is free up to 10 GB. Uploads stop a little earlier. */
const STORAGE_LIMIT = 9_900_000_000;
const COVER_COUNT = 3;

export class StorageFullError extends Error {}

const eventKey = (id: string) => `events/${id}.json`;
const photoKey = (eventId: string, id: string) => `photos/${eventId}/${id}`;
const thumbKey = (eventId: string, id: string) => `thumbs/${eventId}/${id}`;

async function toPhoto(eventId: string, id: string): Promise<Photo> {
  const [, width, height, size] = PHOTO_ID_PATTERN.exec(id) ?? [];
  const [url, thumbUrl] = await Promise.all([
    signedUrl(photoKey(eventId, id)),
    signedUrl(thumbKey(eventId, id)),
  ]);
  return {
    id,
    eventId,
    width: Number(width),
    height: Number(height),
    size: Number(size),
    url,
    thumbUrl,
  };
}

/** Photo ids by event, newest first */
async function photoIds(prefix: string) {
  const byEvent = new Map<string, string[]>();
  for (const { key } of (await listObjects(prefix)).reverse()) {
    const [, eventId, id] = key.split("/");
    if (!eventId || !id || !PHOTO_ID_PATTERN.test(id)) continue;
    const ids = byEvent.get(eventId);
    if (ids) ids.push(id);
    else byEvent.set(eventId, [id]);
  }
  return byEvent;
}

export const getEvent = (id: string) => getJson<EventItem>(eventKey(id));

export async function listEvents(): Promise<EventSummary[]> {
  const [files, photos] = await Promise.all([
    listObjects("events/"),
    photoIds("thumbs/"),
  ]);
  const summaries = await Promise.all(
    files.map(async ({ key }) => {
      const event = await getJson<EventItem>(key);
      if (!event) return null;
      const ids = photos.get(event.id) ?? [];
      return {
        ...event,
        photoCount: ids.length,
        covers: await Promise.all(
          ids.slice(0, COVER_COUNT).map((id) => toPhoto(event.id, id)),
        ),
      };
    }),
  );
  return summaries
    .filter((event) => event !== null)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export async function saveEvent(event: EventItem) {
  await putObject(
    eventKey(event.id),
    JSON.stringify(event),
    "application/json",
  );
  return event;
}

export const createEvent = (input: EventInput) =>
  saveEvent({
    ...input,
    id: randomBytes(12).toString("hex"),
    createdAt: Date.now(),
  });

export async function deleteEvent(id: string) {
  // The event goes first, so that no new photos are accepted for it
  await deleteObjects([eventKey(id)]);
  const objects = await Promise.all([
    listObjects(`photos/${id}/`),
    listObjects(`thumbs/${id}/`),
  ]);
  await deleteObjects(objects.flat().map(({ key }) => key));
  usedBytes = undefined;
}

export async function listPhotos(eventId: string) {
  const ids = (await photoIds(`thumbs/${eventId}/`)).get(eventId) ?? [];
  return Promise.all(ids.map((id) => toPhoto(eventId, id)));
}

/** Counted on the first upload after a start or a delete, then kept up to date */
let usedBytes: Promise<number> | undefined;

async function measure() {
  const objects = await listObjects("");
  return objects.reduce((sum, { size }) => sum + size, 0);
}

export async function addPhoto(
  eventId: string,
  photo: {
    width: number;
    height: number;
    full: { data: ArrayBuffer; type: string };
    thumb: { data: ArrayBuffer; type: string };
  },
) {
  const { full, thumb, width, height } = photo;
  const bytes = full.data.byteLength + thumb.data.byteLength;

  usedBytes ??= measure().catch((error: unknown) => {
    usedBytes = undefined;
    throw error;
  });
  const used = await usedBytes;
  if (used + bytes > STORAGE_LIMIT) {
    // Count again next time, since images may have been deleted meanwhile
    usedBytes = undefined;
    throw new StorageFullError();
  }
  usedBytes = usedBytes?.then((total) => total + bytes);

  const id = `${Date.now()}-${randomBytes(6).toString("hex")}-${width}x${height}-${full.data.byteLength}`;
  // Lists read the thumbnails, so a photo only shows up once both are stored
  await putObject(photoKey(eventId, id), full.data, full.type);
  await putObject(thumbKey(eventId, id), thumb.data, thumb.type);
  return toPhoto(eventId, id);
}

export async function deletePhoto(eventId: string, id: string) {
  await deleteObjects([thumbKey(eventId, id), photoKey(eventId, id)]);
  usedBytes = undefined;
}
