<div align="center">

<img src="docs/readme/banner-en.png" alt="portrayed: paste the text, see the switch. Below it the drawn front of a switch with 48 ports.">

<br>

<a href="https://slide789.github.io/Portrayed/"><img src="https://img.shields.io/badge/app-live-7B2F63?style=for-the-badge&labelColor=1A2127" alt="Live app"></a>
<a href="https://github.com/Slide789/Portrayed/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Slide789/Portrayed/ci.yml?branch=main&style=for-the-badge&labelColor=1A2127&label=CI" alt="CI status"></a>
<img src="https://img.shields.io/badge/uploads-none-7B2F63?style=for-the-badge&labelColor=1A2127" alt="No uploads">
<img src="https://img.shields.io/badge/trackers-none-7B2F63?style=for-the-badge&labelColor=1A2127" alt="No trackers">
<img src="https://img.shields.io/badge/PWA-works%20offline-C3CCD4?style=for-the-badge&labelColor=1A2127" alt="Installable, works offline">
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-C3CCD4?style=for-the-badge&labelColor=1A2127" alt="MIT license"></a>

<br><br>

**English** · [Deutsch](README.de.md)

</div>

portrayed is a web app that draws the front of a Cisco switch from its pasted
text output.

You know the moment: someone asks "which port is free?", and the answer is
hidden in 500 lines of `show running-config`. Paste them here. A second later
you see the switch, with every port in its place, the VLAN on it, trunks,
unused ports, and what deserves a second look. Click a port and it explains
itself in plain words, next to the original lines.

It is made for admins, and for trainees who are still learning what those
lines mean. Everything runs in your browser and nothing is uploaded.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/overview-dark-en.png">
  <img src="docs/screenshots/overview-light-en.png" alt="portrayed with a 48-port switch: ports coloured and numbered by VLAN, and the details of port Gi1/0/19 with its original lines">
</picture>

**Not affiliated with Cisco.** Cisco and Catalyst are trademarks of Cisco
Systems, Inc. The fronts are drawings of our own and carry no Cisco logo.

## At a glance

| Read | See | Check |
| :--- | :--- | :--- |
| Finds the parts of a pasted terminal log by itself, even with prompts, `--More--` and missing ends. | Draws the front of your model with VLANs, trunks, port-channels and link state. Stacks and several switches fit in one view. | Points out what stands out, compares two states port by port, and exports pictures and a port list. |

## What to paste

```
terminal length 0
show running-config
show interfaces status
show vlan brief
show version
```

Only `show running-config` is needed. The others add what it does not contain:

| Command | Adds |
| :--- | :--- |
| `show interfaces status` | which ports are connected right now, speed, err-disabled |
| `show vlan brief` | VLAN names, and which VLANs really exist |
| `show version` | the model and the software version |

Paste everything into one field, open files, or drop them on the page. For
several switches, put their outputs one after another: the host name keeps
them apart.

**Nothing is guessed.** What the text does not say is shown as unknown, and
where a Cisco default applies, the app says so. Lines it did not understand
are listed instead of being dropped.

## The picture

The app knows 325 Catalyst access models, from the 2950 to the 9300X and
C9350. If the text names the model, it is picked for you, otherwise choose it
from the list, which finds short names such as 2960G. For 294 of them, the arrangement of ports, uplinks, lights and
buttons follows figures and photos in Cisco's hardware guides and data sheets.
Often one figure covers all models of the same build. For the other 31 there
was no usable source. They get a neutral drawing with the right number of
ports, and the app tells you.

VLANs always show their number, never only a colour. Click a VLAN to highlight
its ports and the trunks that carry it, or search for a description.

![A stack of two switches and a separate third one, with the ports of VLAN 60 highlighted on all of them](docs/screenshots/stack-en.png)

## Hints

Three levels: important, worth checking, and info. Each hint names the ports,
the original lines, the reason and a suggested command, with a warning where
that command could cut something off. Among other things portrayed looks for:

- Telnet, the unencrypted web interface, well-known SNMP communities
- `enable password`, plain text and type 7 passwords
- trunks that allow all VLANs, native VLAN 1, ports left in VLAN 1
- PortFast without BPDU Guard, ports that negotiate trunking
- err-disabled ports, ports without a link, VLANs that do not exist

The statements were checked against Cisco's documentation. The commands have
not been tried on a real switch, so read them before you use them.

<details>
<summary><b>Screenshot</b></summary>

![The list of hints with "PortFast without BPDU Guard" opened: reason, four ports, original lines and a suggested command](docs/screenshots/hints-en.png)

</details>

## Compare two states

Paste an older state next to the current one. portrayed compares what the
settings mean, not the lines: a different order or a default that is written
down is no change. Changed ports get a mark in the picture, and every change
is written out. Global settings are not compared.

![Comparison: 12 changed ports with a mark in the picture and a list of what was and what is now](docs/screenshots/compare-en.png)

## Export

- **PNG or SVG**: the front with its legend, fonts included.
- **CSV**: the port list for Excel and other spreadsheets. Cells that a
  spreadsheet would run as a formula are made harmless.

Host name, IP and MAC addresses, descriptions and VLAN names can be left out.

## Privacy

<img src="docs/screenshots/mobile-en.png" alt="portrayed on a phone in dark mode" width="260" align="right">

- **Nothing leaves your device.** There is no server part, no tracker, no
  cookie and no external font. A strict Content Security Policy makes the
  browser block connections to other servers, and an automated test checks
  that no request leaves the site.
- **Your text is not stored.** It is gone after a reload. Only your language
  and colour scheme are remembered.
- **Secrets are replaced when you paste.** Passwords, hashes, SNMP
  communities, RADIUS and TACACS keys and pre-shared keys turn into
  `<redacted>` before anything is drawn, and never reach an export. This works
  by known commands and patterns, so still check a picture before you share it.
- **Hosting:** GitHub Pages delivers the site and logs the IP addresses of
  visitors, see the
  [GitHub General Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

Installed from the browser menu, portrayed also works offline.

<br clear="right">

## Known limitations

- Made for IOS and IOS XE on Catalyst access switches. NX-OS and modular
  switches such as the Catalyst 9400 are not supported.
- It has been tested with made-up outputs, not with a collection of real ones.
  If a line is not understood or a front looks wrong, please
  [open an issue](https://github.com/Slide789/Portrayed/issues/new), without
  real configurations.
- Two switches with the same host name are treated as one.
- Settings that come from a template (`source template`) are not resolved.

## Local development

There is no build step: the `app` folder is the website.

```bash
git clone https://github.com/Slide789/Portrayed.git
cd Portrayed
npm install      # only needed for the tests
npm start        # serves app/ at http://localhost:8080/
```

| Command | What it does |
| :--- | :--- |
| `npm test` | unit tests and end-to-end tests in Chromium |
| `npm run test:unit` | unit tests (Node's built-in test runner) |
| `npm run test:e2e:all` | end-to-end tests in Chromium, Firefox and WebKit |
| `npm run examples` | writes the made-up example outputs |
| `npm run precache` | updates the offline file list after a change in `app/` |
| `npm run readme` | makes the banner and the screenshots of this page |

Run `npx playwright install` once before the end-to-end tests. The logic
(parser, redaction, hints, comparison, drawing) is in `app/js/core` and never
touches the page, the interface is in `app/js/ui`.

## License

[MIT](LICENSE) © Slide. The fonts Atkinson Hyperlegible Next and Barlow
Condensed are under the SIL Open Font License 1.1, their license texts are in
`app/fonts`. All names, addresses and passwords in the examples are made up.
