# Carepoint · Appointment Registration & Notification System

A compact clinic queue application built for the KeshavSoft practical developer assessment. The doctor desk registers patients and advances their status; a separate waiting-room screen receives changes instantly over WebSocket.

## Features

- Register a patient with a name and mobile number; issue a date-based appointment number.
- Persist the appointment queue in `data/appointments.json` using atomic file replacement.
- Search and filter the queue; advance visits from **Waiting** to **Called** to **Completed**.
- Open `/display` on a second screen to show the current patient and live status.
- Optional browser-generated chime on the waiting-room screen (press **Enable sound** once; browsers require a user gesture before audio).
- Responsive layout with Bootstrap 5 utilities and custom CSS; no front-end framework.

## Run locally

Requires Node.js 20 or later and npm.

```sh
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000) for the doctor desk and [http://localhost:3000/display](http://localhost:3000/display) for the display. Use two browser windows to observe live updates.

`npm run dev` starts Node's built-in watch mode. Set `PORT` to change the listening port.

## Architecture

```text
Browser: doctor desk ── HTTP JSON API ──┐
                                        ├── Node.js server ── data/appointments.json
Browser: waiting display ─ WebSocket ───┘
```

`server.js` uses Node's built-in HTTP and filesystem APIs for routing, validation, and JSON persistence. The WebSocket server broadcasts the refreshed queue on registration and status changes. The front end uses `fetch`, DOM APIs, and browser Web Audio; it has no build step. A called appointment is restored from the JSON file when the server starts.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/appointments` | List all appointment records |
| `GET` | `/api/current` | Get the most recently called appointment |
| `POST` | `/api/appointments` | Register `{ "name": "…", "mobile": "…" }` |
| `PATCH` | `/api/appointments/:id/status` | Set `{ "status": "Waiting\|Called\|Completed" }` |
| WebSocket | `/live` | Receive `appointments` events with the current queue and active call ID |

## KeshavSoft libraries reviewed

The assessment asks developers to use KeshavSoft libraries where they provide suitable functionality. I reviewed [KeshavSoft's `json-crud-fs`](https://github.com/keshavsoft/json-crud-fs), a CLI/project generator whose package entry dispatches to generated endpoint scaffolding, and [KeshavSoft's WebSocket repository](https://github.com/keshavsoft/WebSocket), which references the `ws` Node package. The former does not provide a focused runtime appointments API, and the latter is a basic example rather than a reusable appointment component. The assessment explicitly permits standard Node.js and browser APIs, so the small JSON CRUD API is implemented directly with Node's built-in modules; `ws` is used for real-time delivery. No appointment-management application or prebuilt CRUD framework is used.

## Dependencies

- [`ws`](https://www.npmjs.com/package/ws) — lightweight WebSocket server for live updates.
- [Bootstrap 5.3.3](https://getbootstrap.com/) — responsive utility classes and form primitives, loaded from jsDelivr.
- Google Fonts DM Sans and Manrope — typography, loaded from Google Fonts.

## Data and deployment note

The JSON file is the data store as required by the assessment. On a host with an ephemeral filesystem, records can reset when the service is restarted or redeployed; use a persistent disk if the deployment provider supports it. Do not use this demo for real patient data without adding appropriate security, access controls, and storage safeguards.

## Screenshots

These screenshots show the synthetic demo workflow on the deployed app.

### Appointment desk with a called appointment

![Appointment called](screenshots/appointment-called.png)

### Waiting room display

![Waiting room](screenshots/waiting-room.png)

### Registration success

![Registration success](screenshots/registration-success.png)

### Completed appointment

![Completed appointment](screenshots/appointment-completed.png)

### Empty registration desk

![Empty desk](screenshots/empty-desk.png)
## License

This assessment implementation is provided under the MIT License. The referenced Mazer template and KeshavSoft projects are separate upstream works with their own licenses; this application does not bundle their source code.
