<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo-dark.svg">
  <img src=".github/assets/logo-light.svg" alt="MultTerm" width="400">
</picture>

[![release](https://img.shields.io/github/v/release/acacio90/MultTerm?label=release)](https://github.com/acacio90/MultTerm/releases)
[![ci](https://img.shields.io/github/actions/workflow/status/acacio90/MultTerm/ci.yml?branch=develop&label=ci&logo=github)](https://github.com/acacio90/MultTerm/actions/workflows/ci.yml)
[![license](https://img.shields.io/github/license/acacio90/MultTerm?label=license)](LICENSE)
[![platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux-0078d4)](https://github.com/acacio90/MultTerm/releases)
[![downloads](https://img.shields.io/github/downloads/acacio90/MultTerm/total?label=downloads)](https://github.com/acacio90/MultTerm/releases)

[Releases](https://github.com/acacio90/MultTerm/releases) ·
[Changelog](CHANGELOG.md) ·
[Issues](https://github.com/acacio90/MultTerm/issues) ·
[Security](SECURITY.md) ·
[Português](README.md)

</div>

SSH, RDP and serial session manager with a tabbed terminal, built for network and systems
administrators. Sessions live in a readable, version-friendly YAML file, **with no limit on how many
you keep**. Free and open source (GPL-3.0), for Windows and Linux.

> **Language:** the app's interface, the full documentation ([README.md](README.md)) and the
> project's issues are in Brazilian Portuguese. Issues and pull requests in English are welcome.

<table>
  <tr>
    <td><img src=".github/assets/screenshots/sessoes-terminal.png" alt="Session tree and tabbed terminal"></td>
    <td><img src=".github/assets/screenshots/sessao.png" alt="SSH session form"></td>
  </tr>
  <tr>
    <td><img src=".github/assets/screenshots/snmp.png" alt="SNMP walk of the system subtree"></td>
    <td><img src=".github/assets/screenshots/servidores.png" alt="Local servers: TFTP, FTP, HTTP, SSH/SFTP, Telnet, cron, Iperf, NFS and VNC"></td>
  </tr>
</table>

## Features

- Session tree with folders and search
- **Embedded SSH terminal in tabs** (xterm.js + node-pty), using the system's OpenSSH; key login
  through the SSH agent (Windows ssh-agent, KeePassXC)
- **Serial console in a tab** (switches, routers, embedded boards), like PuTTY's serial connection:
  baud rate, data bits, parity, stop bits, flow control and Break
- **RDP in a tab** (embedded FreeRDP client), or in the Windows client (`mstsc`)
- Import sessions from another YAML file, from an **inventory** (INI/YAML) or from **Zabbix** hosts
  and groups; export sessions, VPN sites or a **full backup**
- **Network tools**: ping, traceroute, DNS lookup, SNMP (v1/v2c/v3), port scanner, network scanner,
  local open ports, Wake-on-LAN and packet capture
- **Local servers** to exchange files with devices: TFTP, FTP/FTPS and HTTP, plus Iperf (iperf3),
  SSH/SFTP, Telnet, read-only NFS and VNC (experimental) and a command scheduler (cron)
- **MCP agent**: an AI agent of your choice reads and operates the terminals you share, with
  approval for each command
- **IPsec VPN** with nothing to install (built-in engine, IKEv1 + XAuth; Windows only for now):
  sessions can connect the VPN before opening
- Automatic updates from GitHub releases

## Install

**Windows:** download `MultTerm-setup-<version>.exe` from the
[releases](https://github.com/acacio90/MultTerm/releases) page and run it. It installs per user (no
administrator rights). The installer is not signed, so SmartScreen warns on first run
(*More info → Run anyway*).

**Linux:** download `MultTerm-<version>-x86_64.AppImage` (any distribution; needs `libfuse2`) or
`MultTerm-<version>-amd64.deb` (Debian, Ubuntu, Kali: `sudo apt install ./MultTerm-*.deb`). The app
uses system programs:

| For | Package (Debian/Ubuntu) |
|---|---|
| SSH | `openssh-client` |
| RDP | `freerdp3-x11` (or `freerdp2-x11`) |
| Ping and traceroute | `iputils-ping`, `traceroute` |
| Local open ports | `iproute2` (`ss`) |
| Packet capture | `wireshark` or `tshark`, with your user in the `wireshark` group |
| Serial port | your user in the `dialout` group |
| FTPS certificate | `openssl` |

Both platforms update through **Ajuda → Verificar atualizações** (Help → Check for updates).

## Sessions file

```yaml
version: 1
defaults:
  identityFile: ~/.ssh/id_ed25519   # optional: key for SSH sessions without their own
sessions:
  - name: web-01
    folder: Servers/Production
    type: ssh            # ssh (default), rdp or serial
    host: web-01.example.org
    user: deploy
    vpn: HQ              # optional: VPN site connected before opening
  - name: ad-01
    folder: Servers/Infrastructure
    type: rdp
    host: 10.0.0.9       # port omitted = default (22 ssh / 3389 rdp)
  - name: sw-core (console)
    folder: Network
    type: serial
    host: COM3           # COM3 on Windows, /dev/ttyUSB0 on Linux
    baudRate: 9600
```

Writing is deterministic (sorted by folder and name, fields in a fixed order), so diffs stay clean.
Point the app to a versioned file with **Arquivo → Abrir arquivo de sessões…** (File → Open
sessions file) or the `MULTTERM_SESSIONS` environment variable.

## Contributing

Bug reports, ideas and pull requests are welcome, in Portuguese or English. Development setup,
commit conventions, branches, tests and the release process are in
[CONTRIBUTING.md](CONTRIBUTING.md) (in Portuguese; the short version: branch from `develop`, follow
[Conventional Commits](https://www.conventionalcommits.org/), open the PR against `develop`).
Issues labeled [`good first issue`](https://github.com/acacio90/MultTerm/labels/good%20first%20issue)
are a good place to start.

## License

[GPL-3.0](LICENSE). The installer bundles [FreeRDP](https://github.com/FreeRDP/FreeRDP)
(Apache 2.0) and [Wintun](https://www.wintun.net).
