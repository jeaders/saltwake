# 🎣 Saltwake

Sail a fishing boat across the whole ocean. Net, harpoon and sonar your way to the top of the harbour board.

**Saltwake** is a browser-based 2D fishing and exploration game where you captain a boat across a seamless open ocean, cast nets and harpoons, discover rare fish, manage combos, and upgrade your vessel. No app store required — play instantly in any modern browser, or install it on your phone as a PWA.

![CI](https://github.com/jeaders/saltwake/actions/workflows/ci.yml/badge.svg)
![Vite](https://img.shields.io/badge/Vite-7.3.2-646CFF?logo=vite)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript)
![Tailwind](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss)

## 🎮 Gameplay

### Core Loop
1. **Sail** across a wrapping ocean world with day/night cycle
2. **Fish** using nets, harpoons, sonar, and bait
3. **Discover** rare species and fill your journal
4. **Earn** gold to upgrade hull, tools, engine, and boost
5. **Explore** ports on foot and complete missions
6. **Survive** predator attacks and reach the highest score

### Game Modes
- **🕹️ Free Voyage**: no timer, explore at your own pace, discover every port
- **⏱️ Challenge**: score attack with a shrinking clock — how high can you combo?

### Signature Mechanics
- **Day/Night Cycle**: rare glow fish worth +25% at night
- **Combo System**: chain catches for multipliers up to ×8
- **Frenzy Rewards**: double points bursts during big hauls
- **Sonar Marking**: mark rare fish through obstacles
- **On-Foot Exploration**: leave your boat, walk shores, interact with ports
- **World Atlas**: plan routes, set waypoints, discover new regions
- **Shipyard**: customize hull, paint, and upgrades
- **Journal**: field guide with species data, habitats, and catch stats

## 🕹️ Controls

### Keyboard
| Key | Action |
|-----|--------|
| WASD / Arrows | Move boat |
| Space | Cast net |
| X / K / 2 | Harpoon |
| C / L / 3 | Sonar |
| Shift / B / V | Boost |
| E | Dock / Interact |
| I | Journal |
| Tab / G | World atlas |
| Q | Cruise autopilot |
| Z | Precision steering |
| F | Bait |
| H | Repel predators |
| P / Esc | Pause |
| M | Mute |
| R | Restart |
| +/- | Zoom |

### Touch & Gamepad
- **Touch**: virtual joystick + context-aware buttons
- **Gamepad**: left stick moves, A/B/X/Y/LB/RB trigger tools, Start pauses

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Run dev server
npm run dev

# Production build
npm run build

# Preview production build
npm run preview

# Typecheck
npm run typecheck
```

## 📦 Tech Stack

- **React 19** — UI framework
- **TypeScript 5.9** — type safety
- **Vite 7** — build tooling
- **Tailwind CSS 4** — styling
- **Canvas 2D** — game rendering
- **WebAudio API** — synthesized audio (no assets)
- **PWA Manifest** — installable on mobile

## 🌐 Publishing

### Play in Browser
Open `dist/index.html` after `npm run build`, or deploy the `dist/` folder to:
- GitHub Pages
- Netlify
- Vercel
- Cloudflare Pages
- Any static host

### Optional phone controls (Controller+)

The normal build stays offline. To include phone controls, place the
[SDK](https://github.com/controller-plus/sdk/tree/be420f1a948c7a68496d1b4beb4b4e3395829b78)
next to this checkout as `../sdk`, or set `CONTROLLER_PLUS_SDK` to its path.

```bash
git clone --branch v0.40.3 --depth 1 https://github.com/controller-plus/sdk.git ../sdk
npm ci --ignore-scripts
npm run build:phone
npm run preview -- --host 127.0.0.1
```

Open the preview on the computer. Choose **Gioca con il telefono** on the
start or pause screen, then **Connetti con Controller+**. Scan the computer's
QR with the phone camera. Choose **Join in your browser** and **Play** or
**Skip**. No app or account is required. Keep the invitation private.

**P1 TELEFONO** controls the same captain as the keyboard, gamepad and touch
controls. Choose a voyage on the phone. Steer with the stick, hold Boost and
use the labelled tools. Near land, **Sbarca** goes ashore. Use **Azione** by
a port and **Salpa** on a beach. Select opens the journal and Start pauses.
After a drop, return to the same phone tab and press **Continua**. Disconnect
from the paired button or return to the main menu to end the room.

The phone build copies the pinned SDK's `src/*.mjs` and `LICENSE.md` into
`dist/controller-plus/` under the Controller+ SDK Integration License 0.1
(source available, separate from Saltwake's MIT license). Serve the whole
folder with the game over HTTP locally or HTTPS in production. Only after
confirmation does the game import the local `src/relay-host.mjs` and its
imports, POST to `https://controller.plus/relay/api/rooms` and connect to
the returned Controller+ WebSocket. This trusts Controller+ with pairing,
one phone's input and its control layouts. Peer links and SDK gamepad polling
are off. Saltwake sends no scores, names, saves or analytics. The phone
uses the service's current web client, which can send usage counts with a
browser ID (see [privacy](https://controller.plus/privacy)). Rebuild with
`npm run build` to omit the feature and SDK.

To test without the service, use Node 22+, installed Chrome or Chromium and
the pinned SDK checkout above. The following build only accepts the relay
on its own 127.0.0.1 origin. The test runs the SDK fixture and a simulated
touch phone on loopback and stops them on exit.

```bash
npm ci --prefix ../sdk --omit=dev --ignore-scripts
PHONE_LOOPBACK=1 npm run build:phone
node scripts/test-phone.mjs
```

### Install as PWA
Open the game in Chrome/Safari and use **Add to Home Screen**. The manifest and meta tags are already configured.

### iOS & Android (Capacitor)
For native app store deployment, wrap the existing web build with Capacitor:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npx cap init saltwake com.jeaders.saltwake
npm run build
npx cap add android
npx cap add ios
npx cap sync
```

See [EXPO.md](./EXPO.md) for full instructions.

## 📸 Screenshots

> Add gameplay screenshots here.

```
        ~  ~  ~
     ~              ~
   ~    SALTWAKE    ~
  ~   La tua nave,  ~
 ~      il tuo mare   ~
   ~              ~
        ~  ~  ~
```

## 🗺️ Roadmap

- [ ] More species and regions
- [ ] Weather system
- [ ] Multiplayer sailing
- [ ] Leaderboards
- [ ] Achievements

## 📄 License

MIT — see [LICENSE](./LICENSE) for details.

## 👤 Credits

Built by [Jeaders](https://github.com/jeaders).

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the project
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request
