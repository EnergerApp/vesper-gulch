# Vesper Gulch

A two-player artillery duel. You and one other gunner stand on a destructible ridge, draft from a crate of **300 original weapons**, and take turns lofting them through wind and gravity. Highest score holds the gulch.

Nothing here is borrowed from a commercial artillery game: the name, the pictures, the weapon list, and the interface are original. The pictures are drawn in the browser. The sounds are synthesized.

## Play

```bash
npm install
npm run dev
```

Open http://localhost:5173.

![Title](docs/screenshots/title.png)

![Draft](docs/screenshots/draft.png)

![A shot in the air](docs/screenshots/shot.png)

- **Local duel** — two people, one device. The game hides the board between turns.
- **Firing range** — you against a simple sampler that tries to land shots on you.
- **Host a link** — you get a code and a URL. The other person opens it, picks a name, and the turn stays in sync. Refreshing rejoins the same seat.

`npm test` checks the arsenal (300 unique weapons, 15 packs, 25 categories) and that a shot replayed from its log matches the live terrain.

## Deploy the share-link mode

The link only works for someone else if the page and the websocket are on a public host. One process serves both. It listens on `process.env.PORT` (default `8787`) at `0.0.0.0`.

```bash
npm run build
npm start
```

Matches live in memory. Stats for online games are written to `data/profiles.json`, keyed by the name each player typed. The `data` directory is created when the process starts. On a host with an ephemeral disk, those stats reset when the container restarts.

Docker:

```bash
docker build -t vesper-gulch .
docker run -p 8787:8787 -e PORT=8787 -v vesper-data:/app/data vesper-gulch
```

### Render free web service

Create a Web Service from this repo using the Dockerfile. Render sets `PORT` (often `10000`); the server uses that value. Set the health check path to `/healthz`. The free plan's disk is ephemeral, so stats may reset on restart.

Share links are built from the request (`X-Forwarded-Proto` and `Host`), and the page falls back to its own origin when that host is local. The socket is `wss://<the same host>/ws` whenever the page was opened with HTTPS, which is what Render's proxy presents. A ping every 25 seconds keeps that upgrade from going quiet.

## How a match works

1. In setup, turn weapon **packs** and **categories** on or off, choose how many weapons each player drafts, how many rounds they fire, and how many marches they get. Random draft deals the crates for you.
2. You alternate picks from whatever is still enabled. If you draft more weapons than rounds, some stay in the crate. If you draft fewer, the extra shots are spread across the crate.
3. On your turn you may march (until the marches run out), set angle and power, and fire one charge.
4. Damage you deal is your score. A gun that falls silent ends the match. Otherwise the higher score wins.

Angle is degrees off the ground toward the other gunner (0 flat, 90 straight up). Power is 1–100. The dotted line is the shot the gun would throw, wind included.

### Controls

| Input | Action |
| --- | --- |
| Mouse over the sky | Set angle |
| Scroll wheel | Power |
| Sliders | Angle and power |
| Space or Fire | Shoot |
| A / D or the move buttons | March |
| Q / E | Previous / next weapon |
| Click a weapon card | Choose what to fire |
| M | Mute |

On a phone, drag the sky to aim and use the sliders and the Fire button.

## Arsenal

Weapons are data. `shared/arsenal.ts` builds all 300 from category recipes: damage, reach, gravity, wind, and a behavior (`blast`, `cluster`, `roller`, `bouncer`, `digger`, `builder`, `excavator`, `napalm`, `beam`, `stream`, `seeker`, `airstrike`, `lightning`, `vortex`, `utility`, `slurry`, `frost`, `fuse`, `portal`, `magnet`, `mirror`, `briar`, `acid`, `quake`, `meteor`). Each weapon also has its own shape, mark, trail, impact, glow, and sound. No two share the same look.

Packs, 20 weapons each:

| Pack | What it leans toward |
| --- | --- |
| Camp Foundry | Blasts, streams, utilities |
| Quarry Charter | Digging, cutting, rolling |
| Kiln & Cinder | Fire and meteors |
| Rime Atelier | Frost, bounces, mirrors |
| Glasshouse | Beams and lightning |
| Storm Bureau | Strikes from the sky |
| Deep Bore | Tunnels, fuses, slips |
| Slurry Works | Mud and acid |
| Orchard Siege | Briars and clusters |
| Waygate Survey | Portals and seekers |
| Lodestone Yard | Magnets and guidance |
| Fault Line | Quakes and earthworks |
| Night Market | Traps, mirrors, tricks |
| Civil Embankment | Walls, ramps, repairs |
| Void Apothecary | The strange remainder |

The full table, one row per weapon, is in [docs/ARMORY.md](docs/ARMORY.md). The same crate is browsable in the game under **Armory**.

A few behaviors that are not the usual blast:

- **Slurry** turns ground to mud. Mud walks downhill on later turns.
- **Frost** locks dirt into ice. The next blast in that ice bites wider.
- **Acid** keeps etching for several turns.
- **Briar** plants a thorn that grows and nicks whoever stands in it.
- **Fuse** either waits a heartbeat or sits as a mine.
- **Portal** opens a pair of doors later shots can fall through, or shoves a tank.
- **Magnet** drags or shoves a tank along the ridge.
- **Mirror** sends the next hit back.
- **Quake** slumps the hill toward the low side.
- **Builder** raises soil or rock. Rock walls do not slump. Soil does.
- **Digger** bores. Some variants shore the tunnel with rock so it stays.

## Stats

Local duels and the firing range record each name in this browser: games, wins, losses, shots, hits, hit rate, damage, top match score, best single hit, and the weapon used most. **Records** shows that list.

Online matches record the same numbers on the server, under the typed name, and **Records** also shows the top scores from the server.

## Layout

- `shared/` — weapons, terrain, and the authoritative shot resolver. The server and the browser import the same code, so a replay of the shot log matches the terrain byte for byte.
- `server/` — HTTP, websocket rooms, and the stats file.
- `client/` — the WebGL view, menus, and synthesized audio.

The server runs the shot. Both browsers play the same script (paths, craters, floats) and then snap to the server's terrain, so a refresh shows the hill as it is.

## Limits

- Rooms are in memory. Restarting the process drops open matches. Stats on disk remain.
- Names are not accounts. Two people who type the same name share an online record.
- The firing-range opponent samples angles. It is not a strong player.
- One process owns the rooms. Run a single instance, or the second server will not know the first server's games.
- Visuals prefer WebGL2. A machine without it cannot draw the ridge. The Lean visuals checkbox turns bloom off.
