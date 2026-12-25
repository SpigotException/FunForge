<p align="center">
  <img src="docs/banner.svg" alt="FunForge: Events mit Freunden und alle Bilder dazu" width="100%">
</p>

<p align="center">
  <a href="https://funforge.duckdns.org"><b>Website öffnen</b></a> ·
  <a href="#funktionen">Funktionen</a> ·
  <a href="#aufbau">Aufbau</a> ·
  <a href="#lokal-starten">Lokal starten</a> ·
  <a href="#veröffentlichen">Veröffentlichen</a>
</p>

<p align="center">
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-09120e?logo=nextdotjs&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-09120e?logo=react">
  <img alt="TypeScript 5" src="https://img.shields.io/badge/TypeScript-5-09120e?logo=typescript">
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-09120e?logo=tailwindcss">
  <img alt="PostgreSQL 18" src="https://img.shields.io/badge/PostgreSQL-18-09120e?logo=postgresql&logoColor=white">
</p>

FunForge sammelt die Bilder eines Events an einem Ort. Du legst ein Event an, holst deine Freunde dazu, und alle laden ihre Bilder vom Handy oder Computer hoch.

## Funktionen

| Funktion | Was sie kann |
| --- | --- |
| 📸 **Bildergalerie** | Quadratisches Raster mit Großansicht, am Handy zum Wischen, am Computer mit Pfeiltasten |
| 🪶 **Kleine Uploads** | Das Gerät verkleinert Bilder vor dem Hochladen und entfernt Metadaten wie den Standort |
| 🔒 **Private Events** | Neue Events sind privat, bis du sie öffentlich machst |
| 👥 **Gruppen** | Einmal anlegen und zusammen zu privaten Events hinzufügen |
| 🔗 **Link zum Teilen** | Gäste sehen ein öffentliches Event und laden Bilder hoch, ganz ohne Konto |
| 💬 **Reaktionen** | Kommentare, Likes und Dislikes zu jedem Bild |
| 🏷️ **Markierungen** | Personen auf Events und einzelnen Bildern markieren |
| 🙂 **Eigene Seite** | Profilbild, ausgewählte eigene Bilder, Markierungen und Events, auf denen man markiert ist |
| 🔔 **Mitteilungen** | Neue Kommentare, Likes und Markierungen auf einen Blick |
| 🔍 **Suche** | Personen und Events finden, überall mit <kbd>Cmd</kbd>/<kbd>Strg</kbd> + <kbd>K</kbd> |
| 🛠️ **Nutzerverwaltung** | Admins vergeben Rechte, sperren oder löschen Konten und sehen den belegten Speicher |

Die Oberfläche ist auf Deutsch und folgt dem hellen oder dunklen Design des Geräts.

### Wer sieht was?

| Event | Sichtbar für |
| --- | --- |
| **Privat** | Ersteller, hinzugefügte Personen und Mitglieder hinzugefügter Gruppen |
| **Öffentlich** | Alle mit Konto |
| **Öffentlich mit Link** | Zusätzlich alle, die den Link haben |

- Auch Admins sehen ein privates Event in der App nur, wenn sie dazugehören.
- Gäste sehen über den Link keine Namen, Kommentare oder Likes.
- Hatte ein öffentliches Event einmal einen Link, können nur noch Admins das Event und seine Bilder löschen. Das gilt auch, wenn der Link wieder abgeschaltet ist.

## Aufbau

```mermaid
flowchart LR
    G["Handy oder Computer<br/>verkleinert die Bilder"]
    Z["Zitadel Cloud<br/>Anmeldung"]
    R[("Cloudflare R2<br/>private Bilder")]
    subgraph S["Server"]
        C["Caddy<br/>HTTPS"] --> A["FunForge<br/>Next.js"]
        A --> P[("Postgres<br/>Konten und Events")]
    end
    G --> C
    G -- "anmelden" --> Z
    A -- "speichert Bilder" --> R
    R -- "lädt Bilder über signierte Links" --> G
```

**Der Weg eines Bildes**

1. Das Gerät verkleinert es auf höchstens 2048 Pixel Kantenlänge und erzeugt eine Vorschau mit bis zu 480 Pixeln. Das Format ist WebP, oder JPEG, wenn der Browser kein WebP erzeugen kann.
2. Die App prüft Zugriff, Größe und freien Speicher und legt beide Dateien in einem privaten Bucket bei Cloudflare R2 ab.
3. Der Browser lädt Bilder direkt von R2, über signierte Links, die nach höchstens einer Stunde ablaufen.

Bei 9,9 GB belegtem Speicher nimmt die App keine Bilder mehr an. Uploads ohne Konto sind zusätzlich auf 2 GB pro Event begrenzt.

| Bereich | Technik |
| --- | --- |
| Oberfläche | [Next.js](https://nextjs.org), [React](https://react.dev), [Tailwind CSS](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com) |
| API | [tRPC](https://trpc.io), [Zod](https://zod.dev) |
| Datenbank | [PostgreSQL](https://www.postgresql.org), [Drizzle](https://orm.drizzle.team) |
| Anmeldung | [Better Auth](https://www.better-auth.com) mit [Zitadel Cloud](https://zitadel.com) |
| Bilder | [Cloudflare R2](https://developers.cloudflare.com/r2/) |
| Betrieb | [Docker](https://www.docker.com), [Caddy](https://caddyserver.com), [GitHub Actions](https://docs.github.com/actions) |

<details>
<summary><b>Ordner im Überblick</b></summary>

```text
src/
├── app/              Seiten und Upload-Routen
│   └── _components/  Bausteine der Oberfläche
├── components/ui/    shadcn/ui
├── lib/              Verkleinern der Bilder, Formate, Typen
├── server/           Zugriffsregeln
│   ├── api/          tRPC
│   └── db/           Datenbankschema
├── variants/         Unterschiede der beiden Versionen
│   ├── live/         Anmeldung mit Zitadel, Bilder in R2
│   └── nas/          Ein Profil für alle, Bilder auf dem NAS, Karte mit Orten
└── trpc/             tRPC im Browser und auf dem Server
drizzle/              Migrationen
deploy/               Skripte für den Server, Projektdatei für das NAS
```

</details>

## Lokal starten

Du brauchst [Node.js](https://nodejs.org) 24, [Bun](https://bun.sh), Docker, einen R2-Bucket und eine Zitadel-Instanz.

> [!WARNING]
> Nimm zum Entwickeln einen eigenen Bucket. Beim Löschen in der App verschwinden die Bilder auch dort.

**1. Abhängigkeiten installieren und Einstellungen anlegen**

```bash
bun install
cp .env.example .env
```

**2. Datenbank starten**

```bash
docker run -d --name funforge-dev-db -p 127.0.0.1:5434:5432 \
  -e POSTGRES_USER=funforge -e POSTGRES_PASSWORD=funforge postgres:18-alpine
```

**3. `.env` ausfüllen**

| Variable | Wert |
| --- | --- |
| `DATABASE_URL` | `postgres://funforge:funforge@localhost:5434/funforge` |
| `BETTER_AUTH_SECRET` | Ausgabe von `openssl rand -hex 32` |
| `BETTER_AUTH_URL` | `http://localhost:3000` |
| `ZITADEL_ISSUER` | Adresse deiner Zitadel-Instanz |
| `ZITADEL_CLIENT_ID` | Client-ID der Web-Anwendung in Zitadel |
| `R2_ENDPOINT` | `https://<account>.r2.cloudflarestorage.com/<bucket>` |
| `R2_ACCESS_KEY_ID` | Zugriffsschlüssel, nur für diesen Bucket |
| `R2_SECRET_ACCESS_KEY` | Geheimnis zu diesem Schlüssel |

Die Anwendung in Zitadel nutzt PKCE und läuft lokal im Entwicklungsmodus, weil die Adresse kein HTTPS hat. Trage dort ein:

- Redirect-URI: `http://localhost:3000/api/auth/callback/zitadel`
- Post-Logout-URI: `http://localhost:3000/`

**4. Starten**

```bash
bun run dev
```

FunForge läuft dann auf <http://localhost:3000>. Die Tabellen legt die App beim Start selbst an. Solange Einstellungen fehlen, zeigt sie nur einen Hinweis.

<details>
<summary><b>Weitere Befehle</b></summary>

| Befehl | Zweck |
| --- | --- |
| `bun run check` | Linter und Typprüfung |
| `bun run format:write` | Code formatieren |
| `bun run build` | Produktionsversion bauen |
| `bunx drizzle-kit generate` | Migration nach einer Änderung an `src/server/db/schema.ts` erzeugen |

Neue Dateien in `drizzle/` gehören mit in den Commit. Die App spielt sie beim nächsten Start ein.

</details>

## Veröffentlichen

> [!IMPORTANT]
> Jeder Push auf `main` geht automatisch live.

```mermaid
flowchart LR
    A["Push auf main"] --> B["Linter"] --> C["Docker-Image<br/>bauen und testen"] --> D["Per SSH<br/>zum Server"] --> E{"Antwortet<br/>die App?"}
    E -- ja --> F["Live"]
    E -- nein --> G["Vorherige Version<br/>startet wieder"]
```

Der [Workflow](.github/workflows/ci-cd.yml) braucht das Repository-Secret `DEPLOY_SSH_KEY`. Dieser Schlüssel darf auf dem Server nur [`deploy-t3-web`](deploy/deploy-t3-web) ausführen.

<details>
<summary><b>Neuen Server einrichten</b></summary>

Die Skripte laufen einmalig als root im Ordner `deploy/`, in dieser Reihenfolge:

1. `setup-server.sh <öffentlicher-Schlüssel>` installiert Docker und richtet den Zugang für GitHub Actions ein.
2. `setup-https.sh` startet Caddy, das sich um das HTTPS-Zertifikat kümmert.
3. `setup-db.sh` startet Postgres und schreibt die Datenbank- und Better-Auth-Werte nach `/etc/t3-web.env`.

Ergänze danach die Werte für Zitadel und R2 in `/etc/t3-web.env`, ohne Anführungszeichen. Sie gelten ab der nächsten Veröffentlichung.

Die Domain steht fest in `deploy/Caddyfile`, `deploy/setup-db.sh`, `deploy/known_hosts` und im Workflow, `deploy/known_hosts` enthält dazu den Host-Schlüssel des Servers. Passe beides für einen anderen Server an.

</details>

<details>
<summary><b>Betrieb</b></summary>

Logs ansehen:

```bash
sudo docker logs t3-web
```

Den ersten Admin festlegen, nachdem sich die Person einmal angemeldet hat. Alle weiteren ernennt er auf der Seite `/admin`.

```bash
sudo docker exec db psql -U funforge funforge -c "update \"user\" set role = 'admin' where email = 'name@example.com'"
```

Änderungen an Dateien in `deploy/` kommen nicht automatisch auf den Server, sie müssen dort von Hand installiert werden.

</details>

## Auf einem NAS

Aus demselben Code entsteht eine zweite Version für das Heimnetz. Sie hat keine Anmeldung, alle nutzen das Profil „Familie“. Datenbank und Bilder liegen auf dem NAS, mit der Live-Seite teilt sie nichts.

> [!WARNING]
> Jeder im Heimnetz sieht alles und kann alles löschen. Gib den Port nicht im Router frei.

Welche Version gebaut wird, bestimmt `VARIANT` (`live` oder `nas`). Nur der passende Ordner aus `src/variants/` landet im Paket, im Code heißt er `~/variant`. Seiten mit der Endung `.live.tsx`, `.nas.tsx` oder `.nas.ts` gibt es nur in dieser Version.

Alles außerhalb von `src/variants/` ist der gemeinsame Kern. Was nur eine Version können soll, gehört in ihren Ordner und wird dort eingehängt: Oberfläche in `slots.tsx`, API in `routers.ts`. Eigene Tabellen des NAS stehen in `src/variants/nas/schema.ts`, Migrationen dafür erzeugt `bunx drizzle-kit generate --config drizzle.nas.config.ts`.

Nur in der NAS-Version gibt es die Karte: Jedes Event kann einen oder mehrere Orte haben, und die Karte zeigt die Orte aller Events. Das Gerät lädt die Karte von [OpenStreetMap](https://www.openstreetmap.org) und sucht Orte über [Photon](https://photon.komoot.io), dafür braucht es Internet. Die Orte selbst liegen nur auf dem NAS.

1. Auf GitHub unter **Actions** den Workflow [`NAS-Paket`](.github/workflows/nas.yml) starten. Er baut das Image für x86 und legt es unter **Packages** ab. Beim ersten Mal muss das Paket dort auf öffentlich gestellt werden.
2. Bei [DuckDNS](https://www.duckdns.org) einen Namen anlegen und dort die IP des NAS im Heimnetz eintragen. Er funktioniert dann nur im Heimnetz.
3. Auf dem NAS die Umleitung der Ports 80 und 443 abschalten, damit FunForge sie nutzen kann.
4. In Docker ein Projekt mit dem Inhalt von [`deploy/nas/compose.yaml`](deploy/nas/compose.yaml) erstellen, `DOMAIN` und `DUCKDNS_TOKEN` eintragen und starten.
5. `https://<name>.duckdns.org` öffnen. Ohne Domain geht auch `http://<IP des NAS>:8000`.

Für eine neue Version den Workflow noch einmal starten und das Projekt mit dem neuesten Image neu bereitstellen. Die Ordner `bilder`, `datenbank` und `zertifikat` neben der Projektdatei bleiben dabei erhalten.
