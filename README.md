<div align="center">

<img src="assets/banner.svg" width="100%" alt="Tempo — Find your financial rhythm. Know what you can spend, before you spend it." />

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-0E4F4C?style=flat-square&logo=supabase&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white)
![Expo](https://img.shields.io/badge/Expo%20SDK%2058-000020?style=flat-square&logo=expo&logoColor=white)
![Status](https://img.shields.io/badge/Status-In%20development-F29B6B?style=flat-square)

[Overview](#overview) · [Features](#features) · [Getting started](#getting-started) · [Mobile demo](#running-the-mobile-demo-locally) · [Roadmap](#roadmap) · [Türkçe](#türkçe)

</div>

---

## Overview

Tempo is an iOS-first, Turkish-first personal finance and shared expense management project. Instead of simply recording past expenses, Tempo is designed to help answer three everyday questions:

- How much can I spend today?
- Am I spending faster than my plan allows?
- What happens to my budget if I make this purchase?

Its financial engine connects income, obligations, savings, debts and shared expenses into a single spending plan.

> [!IMPORTANT]
> Tempo is in early development. The TypeScript financial engine, the database foundation and the mobile app foundation are implemented and tested locally. The iOS app currently has two screens: a home screen and an appearance setting (system, light or dark). Product screens such as onboarding, sign-in, transactions and budgets are not built yet. Live Supabase integration and store releases are also planned, not available. See [project status](PROJECT_STATUS.md) for details.

## Features

The following capabilities exist in the financial engine; their mobile interfaces are planned.

![Six core financial engine capabilities](assets/features.svg)

| Capability | Description |
| --- | --- |
| Daily and weekly allowance | Calculate spending capacity based on income, commitments, savings and available cash. |
| Spending pace | Compare actual spending with the planned pace and identify potential overspending. |
| Cash flow projection | Estimate end-of-cycle cash under planned and current spending patterns. |
| Category budgets | Track limits, remaining amounts and warnings. |
| Purchase simulator | Estimate the budget impact of a purchase before committing to it. |
| Savings goals | Calculate required contributions, priority and estimated delays. |
| Shared expenses | Calculate balances, split costs and simplify debt settlements. |
| Debt management | Summarize debts, installments and overdue obligations. |
| Financial calendar | Project cash flow across calendar days. |
| Multi-currency arithmetic | Support currency conversion and allocation in the engine; live FX integration is not claimed. |

## Engineering principles

- **Money is stored in integer minor units.** BigInt intermediate arithmetic and safe-integer checks help avoid floating-point rounding errors.
- **Deterministic calculations.** Pure TypeScript functions receive the current date explicitly; the engine has no runtime dependencies.
- **Accounting integrity.** Double-entry ledger logic, reversal records and database constraints help maintain consistent balances.
- **Privacy by design.** PostgreSQL row-level security (RLS), ownership checks and group membership policies are implemented and tested locally.
- **Consistency across layers.** Tests compare financial engine results with SQL calculations.

## Architecture

```mermaid
flowchart TD
    M[Expo mobile app - foundation] -.->|planned| E[TypeScript financial engine]
    M -.->|planned| S[Supabase integration]
    M --> J[jest-expo component tests]
    S -.-> D[PostgreSQL schema and RPCs]
    E --> T[Vitest engine tests]
    D --> P[PGlite database tests]
    T --> V[Engine and SQL consistency checks]
    P --> V
```

| Layer | Technology | Status |
| --- | --- | --- |
| Financial engine | TypeScript | Implemented |
| Database | PostgreSQL / Supabase migrations | Implemented locally |
| Automated testing | Vitest / PGlite / Docker Postgres / local Supabase stack | Implemented locally |
| Mobile client | Expo SDK 58 / Expo Router / TypeScript | Foundation implemented: Gelgit theme, appearance setting, Turkish strings |
| Mobile tests | jest-expo / React Native Testing Library | Implemented locally |
| Authentication | Supabase Auth | Planned |

### Repository structure

```text
tempo/
├── mobile/                # Expo app (iOS first); screenshots in mobile/screenshots/ios
├── packages/
│   └── financial-engine/   # Pure TypeScript calculations and tests
├── supabase/
│   ├── migrations/        # PostgreSQL schema, RLS and RPCs
│   └── tests/             # Database and consistency tests
├── design/
│   ├── tokens/            # Gelgit design tokens (single source for the app theme)
│   ├── preview/           # Standalone browser preview of the Gelgit screens
│   ├── prototypes/        # Product design concepts
│   └── tools/             # Design validation utilities
├── assets/                # README images
├── docs/                  # Product and technical documentation
├── PROJECT_STATUS.md
├── DECISIONS.md
└── CHANGELOG.md
```

## Getting started

**Prerequisites:** Git, Node.js 22.12 or later, and npm.

```bash
git clone https://github.com/mwerrtt/Tempo.git
cd Tempo
npm ci
npm test
npm run typecheck
```

Run individual test suites:

```bash
npm run test:engine
npm run test:db
```

Local database tests use PGlite (WebAssembly PostgreSQL), so Docker and a running PostgreSQL server are not required for these commands. `npm test` also runs the design checks and the mobile component tests. Two more database suites need Docker Desktop: `npm run test:db:pg` (PostgreSQL 16) and `npm run test:db:http` (local Supabase stack, including HTTP tests).

npm 11 may warn that `@parcel/watcher` and `fsevents` have install scripts that were not run. Both ship prebuilt binaries, and the tests and the iOS build pass without those scripts.

For future backend configuration, use `.env.example` as a template. Never commit `.env` or include a Supabase service-role key in a mobile client.

## Running the mobile demo locally

The iOS app runs on the iOS Simulator with no backend, account or `.env` file. These steps were verified on December 4, 2026 from a clean copy of the source. The first build took about 4 minutes on an Apple M4 Pro.

**Requirements**

- macOS with Xcode and an iOS Simulator runtime (tested: Xcode 27.2, iPhone 17 on iOS 26.1)
- Node.js 20.19 or later and npm (tested: Node 24.23, npm 11.21)
- CocoaPods (tested: 1.17). It needs a UTF-8 locale, so the build command sets one.
- No Apple Developer account is needed for the Simulator.

**1. Install dependencies** (from the repository root):

```bash
npm ci
```

**2. Build and launch a standalone Release build** on the iPhone 17 Simulator:

```bash
cd mobile
```

```bash
LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 npx expo run:ios --configuration Release --device "iPhone 17" --no-bundler
```

This generates `mobile/ios/` (`expo prebuild`; the folder is not committed), installs the CocoaPods dependencies, builds with Xcode, installs the app (`dev.local.tempo`) and opens it. A Release build contains its JavaScript bundle, so no Metro server is needed. Expo may print `Waiting on http://localhost:8081` and then continue; the app does not depend on it.

If you have more than one simulator named "iPhone 17", Expo uses the one that is booted. To choose one explicitly, find its UDID and pass it to `--device` instead of the name:

```bash
xcrun simctl list devices available | grep "iPhone 17"
```

**3. Reopen later without rebuilding:**

```bash
xcrun simctl launch booted dev.local.tempo
```

**4. Optional: return to a first-launch state.** This removes the app and its saved appearance setting; run step 2 again afterwards.

```bash
xcrun simctl uninstall booted dev.local.tempo
```

**What to try** (the same steps as the demo video in the review package):

1. Home shows the selected appearance in the **Görünüm** row. Tap it.
2. Choose **Koyu** (dark) or **Açık** (light). The whole app changes immediately, including the header, back button and status bar.
3. Choose **Sistem**, then switch the Simulator between light and dark (Features → Toggle Appearance, or `xcrun simctl ui booted appearance dark`). The app follows the device.
4. With **Açık** or **Koyu** selected, switching the device does not change the app.
5. Close and reopen the app. Your choice is kept, and the first frame is drawn in the saved theme. The native iOS launch image follows the device for about 50 ms; this is a platform limit.

For development with live reload, `npm run ios -w @tempo/mobile` builds a Debug app that needs the Metro bundler. It was not re-verified for this review.

## Testing

Latest local results (December 4, 2026), all run on the development machine:

![150 engine, 68 database and 14 mobile tests; 235 passing in total, local results from December 4, 2026](assets/testing.svg)

| Command | Result |
| --- | --- |
| `npm test` | 100 contrast pairs and 3/3 design tests · engine 150/150 · mobile 14/14 · database (PGlite) 53 passed, 15 skipped (they need a real server) |
| `npm run test:db:pg` (PostgreSQL 16.14 in Docker) | 56 passed, 12 skipped (HTTP tests) |
| `npm run test:db:http` (local Supabase stack) | 68/68, including 12 HTTP tests |
| `npm run typecheck` · `npm run lint` | No errors |
| `npx expo-doctor` (in `mobile/`) | 20/20 checks passed |

Source: [PROJECT_STATUS.md](PROJECT_STATUS.md). These are recorded local results, not a live CI badge. CI and testing against a hosted Supabase project are still pending.

## Product design

Three visual directions were explored: **Pusula** (compass), **Metronom** (rhythm) and **Gelgit** (tide). **Gelgit was selected** ([ADR-025](DECISIONS.md)). Its light and dark semantic tokens in [`design/tokens/gelgit.tokens.json`](design/tokens/gelgit.tokens.json) are the single source for the app theme. Pusula and Metronom are archived.

See the [design system](docs/DESIGN_SYSTEM.md), the [design directions](docs/DESIGN_DIRECTIONS.md) and the standalone [Gelgit preview](design/preview/) (12 screens, `npm run preview:serve`). The preview is a browser mock-up with synthetic data, not the mobile app. iOS Simulator screenshots of the real app are in [`mobile/screenshots/ios/`](mobile/screenshots/ios/).

![Home and appearance screens in light and dark mode on the iOS Simulator](mobile/screenshots/ios/overview.png)

## Roadmap

- [x] Product research, requirements and financial rules
- [x] Financial engine and local database foundation
- [x] Three visual design concepts
- [x] Final design system (Gelgit, light and dark)
- [x] Mobile application foundation (Expo, theme, persistent appearance setting)
- [ ] Personal finance screens, authentication and live backend integration
- [ ] Shared expenses, groups and settlement flows
- [ ] Savings goals, notifications and offline synchronization
- [ ] Accessibility, security review and device testing
- [ ] TestFlight and Google Play internal testing

Full details and acceptance criteria: [Roadmap](docs/ROADMAP.md).

## Documentation

| Document | Purpose |
| --- | --- |
| [Project status](PROJECT_STATUS.md) | Progress and blockers |
| [Financial engine](docs/FINANCIAL_ENGINE.md) | Calculation rules and modules |
| [Accounting rules](docs/ACCOUNTING_RULES.md) | Financial integrity |
| [Architecture](docs/ARCHITECTURE.md) | Technical design |
| [Database schema](docs/DATABASE_SCHEMA.md) | Data model |
| [Group expenses](docs/GROUP_EXPENSES.md) | Shared finance logic |
| [Security](docs/SECURITY.md) · [Privacy](docs/PRIVACY.md) | Data protection and planned controls |
| [Test plan](docs/TEST_PLAN.md) · [Audit](docs/AUDIT_2026-12.md) | Test coverage and integrity audit |
| [Design system](docs/DESIGN_SYSTEM.md) | Gelgit tokens, components and rules |
| [Decisions](DECISIONS.md) · [Changelog](CHANGELOG.md) | Engineering history |

## Feedback

Suggestions and bug reports are welcome via [GitHub Issues](https://github.com/mwerrtt/Tempo/issues). Please use synthetic financial data and never share credentials or private financial records.

Tempo is a budgeting and planning project, not a bank or investment advisory service.

---

## Türkçe

**Ay boyu harcama temponu gör.**

Tempo, kişisel finans ve ortak harcama yönetimi için geliştirilen, iOS ve Türkçe öncelikli bir mobil uygulama projesidir. Yalnızca geçmiş harcamaları kaydetmek yerine bugün ne kadar harcayabileceğini, planına göre hangi hızda ilerlediğini ve yeni bir harcamanın bütçeni nasıl etkileyeceğini hesaplamayı amaçlar.

Finans motorunda günlük/haftalık harcama alanı, kategori bütçeleri, nakit akışı tahmini, satın alma simülasyonu, birikim hedefleri, borçlar, ortak giderler ve borç sadeleştirme hesapları bulunur.

**Mevcut durum (4 Aralık 2026):** Finans motoru, veritabanı altyapısı ve mobil uygulamanın temeli hazır. iOS uygulamasında şimdilik iki ekran var: ana ekran ve Görünüm ayarı (Sistem, Açık, Koyu; seçim kalıcı). Onboarding, giriş, işlem ve bütçe ekranları henüz yok. Canlı Supabase bağlantısı ve mağaza yayınları da hazır değil. Yerel test sonuçları:

- `npm test`: motor 150/150, mobil 14/14, veritabanı (PGlite) 53 geçti, 15 atlandı, tasarım denetimleri geçti;
- yerel Supabase yığınında veritabanı ve HTTP testleri 68/68.

**Mobil demoyu çalıştırmak** için (macOS, Xcode ve iOS Simulator, Node.js 20.19+): depo kökünde `npm ci`, sonra `mobile` klasöründe şu komut:

```bash
LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 npx expo run:ios --configuration Release --device "iPhone 17" --no-bundler
```

Ayrıntılar ve denenecek adımlar yukarıdaki [Running the mobile demo locally](#running-the-mobile-demo-locally) bölümünde. Diğer belgeler: [proje durumu](PROJECT_STATUS.md), [yol haritası](docs/ROADMAP.md), [finans motoru](docs/FINANCIAL_ENGINE.md).

---

<div align="center">

Developed by [mwerrtt](https://github.com/mwerrtt)

**Plan with clarity. Spend with intention.**

</div>
