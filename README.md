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
> Tempo is in early development. The iOS app now covers personal finance (Phase 3, awaiting review): sign-up and onboarding, a skippable setup for income, fixed costs and the first wallet, wallets including credit cards, income, expense, refund and transfer entry (with a manual exchange rate between currencies), edits as reversal plus replacement, history, categories, a Today screen calculated by the financial engine, and an Analysis tab with CSV export. It has been tested only against a **local** Supabase stack on the iOS Simulator; no hosted backend exists yet, Android has not been run, and store releases are planned, not available. Groups and goals are not built yet. See [project status](PROJECT_STATUS.md) for details and open gaps.

## Features

The following capabilities exist in the financial engine. The daily allowance, spending pace, cash flow projection and purchase simulator are used by the iOS app's Today and quick-add screens; the other interfaces are planned.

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

**Prerequisites:** Git, npm and Node.js 22.13+ (22.x), 24.3+ (24.x) or 26+. Node 23 and 25 are not supported by Expo SDK 58 and React Native 0.88. Tested: Node 24.23.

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

The mobile app reads `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (see `.env.example`). These values are embedded in the app bundle and are public by design. Never commit `.env` files or put a Supabase secret or service-role key in a mobile client; the app refuses to start with one.

## Running the mobile demo locally

The iOS app runs on the iOS Simulator against a **local** Supabase stack in Docker. No hosted backend, paid account or Apple Developer account is needed. These steps were verified on December 4, 2026 on the development machine (Apple M4 Pro); the Phase 3 build was verified the same way on December 5, 2026.

**Requirements**

- macOS with Xcode and an iOS Simulator runtime (tested: Xcode 27.2, iPhone 17 on iOS 26.1)
- Node.js 22.13+, 24.3+ or 26+ and npm (tested: Node 24.23, npm 11.21)
- Docker Desktop, running (tested: Docker Engine 29.5)
- CocoaPods (tested: 1.17). It needs a UTF-8 locale, so the build command sets one.

**1. Install dependencies** (from the repository root):

```bash
npm ci
```

**2. Start the local Supabase stack** (Postgres, Auth, REST API, Kong and Mailpit for e-mails). The first start downloads images and can take several minutes:

```bash
npx supabase start -x realtime,storage-api,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
```

If the stack was already running before you pulled new migrations, apply them without deleting data:

```bash
npx supabase migration up --local
```

**3. Point the app at the local stack.** This writes `mobile/.env.local` with the local API URL and the *publishable* key only (the file is git-ignored; the script refuses to write a secret or service-role key):

```bash
npm run env:local -w @tempo/mobile
```

**4. Build and launch a standalone Release build** on the iPhone 17 Simulator:

```bash
cd mobile
```

```bash
LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 npx expo run:ios --configuration Release --device "iPhone 17" --no-bundler
```

This generates `mobile/ios/` (`expo prebuild`; not committed), installs the CocoaPods dependencies, builds with Xcode, installs the app (`dev.local.tempo`) and opens it. The configuration from step 3 is embedded at build time, so rebuild after changing it. If you have more than one simulator named "iPhone 17", pass the UDID from `xcrun simctl list devices available` to `--device`.

**What to try**

1. **Hesap oluştur** (sign up) with any synthetic name, an address such as `demo@example.com` and a password of at least 8 characters. Local sign-up does not require e-mail confirmation.
2. **Onboarding, step 1:** language (Turkish only; other languages are shown as "V2"), region, time zone and currency, suggested from the device.
3. **Onboarding, step 2:** pick a payday and a weekend rule. The pay-cycle preview is calculated by the financial engine. Tap **Tamamla**.
4. **Kurulum** (setup): add a monthly income, fixed costs such as rent, and a first wallet with its current balance. Every step can be skipped. If a payday or bill date has already passed in this cycle, the app asks whether it is already reflected in the balance.
5. **Bugün** (Today) shows what you can spend today, calculated by the financial engine, with the tide chart, the plan and current-pace forecasts, this cycle's summary and a breakdown of the number. Without wallets or plans it shows no amount and says what is missing.
6. Tap **+** to add an expense, income, transfer or refund. Before saving, an expense shows its effect on today's amount. Open a record from **Geçmiş** (history) to edit it (reversal plus replacement) or delete it (reversal after confirmation).
7. **Analiz** shows cycle totals and category shares; tap a category to see its records, or share the cycle as CSV.
8. Open **Ayarlar** (gear icon): change appearance (Sistem, Açık, Koyu), region, time zone, currency or payday. Changes are saved to the local database.
9. **Çıkış yap** (sign out), then **Giriş yap** (sign in) again.
10. **Parolamı unuttum** (forgot password): the 6-digit code arrives in Mailpit at http://127.0.0.1:54324. Enter it, set a new password, and you are signed in.

**Reopen later without rebuilding:** `xcrun simctl launch booted dev.local.tempo` (the local stack must be running). **Start over:** `xcrun simctl uninstall booted dev.local.tempo` removes the app, its saved session (Keychain) and appearance setting. **Stop the stack:** `npx supabase stop` (data is kept).

For development with live reload, `npm run ios -w @tempo/mobile` builds a Debug app that needs the Metro bundler; it was not re-verified for this release.

## Testing

Latest local results (December 5, 2026), all run on the development machine:

![163 engine, 113 database and 117 mobile tests; 403 passing in total, local results from December 5, 2026](assets/testing.svg)

| Command | Result |
| --- | --- |
| `npm test` | 100 contrast pairs and 10/10 design tests · engine 163/163 · mobile 117/117 · database (PGlite) 90 passed, 23 skipped (they need a real server) |
| `npm run test:db:pg` (PostgreSQL 16.14 in Docker) | 93 passed, 20 skipped (HTTP tests) |
| `npm run test:db:http` (local Supabase stack with Mailpit) | 113/113, including 20 HTTP tests (sign-up, password reset by e-mail code, onboarding RPC, the Phase 3 finance flow through the app's own data layer) |
| `npm run typecheck` · `npm run lint` | No errors |
| `npx expo-doctor` (in `mobile/`) | 20/20 checks |

Source: [PROJECT_STATUS.md](PROJECT_STATUS.md). These are recorded local results, not a live CI badge. CI and testing against a hosted Supabase project are still pending; every backend test so far ran against the local stack.

## Product design

Three visual directions were explored: **Pusula** (compass), **Metronom** (rhythm) and **Gelgit** (tide). **Gelgit was selected** ([ADR-025](DECISIONS.md)). Its light and dark semantic tokens in [`design/tokens/gelgit.tokens.json`](design/tokens/gelgit.tokens.json) are the single source for the app theme. Pusula and Metronom are archived.

See the [design system](docs/DESIGN_SYSTEM.md), the [design directions](docs/DESIGN_DIRECTIONS.md) and the standalone [Gelgit preview](design/preview/) (12 screens, `npm run preview:serve`). The preview is a browser mock-up with synthetic data, not the mobile app. iOS Simulator screenshots of the real app are in [`mobile/screenshots/ios/`](mobile/screenshots/ios/).

![Welcome, onboarding, Today and Settings screens in light and dark mode on the iOS Simulator](mobile/screenshots/ios/overview.png)

## Roadmap

- [x] Product research, requirements and financial rules
- [x] Financial engine and local database foundation
- [x] Three visual design concepts
- [x] Final design system (Gelgit, light and dark)
- [x] Mobile application foundation (Expo, theme, persistent appearance setting)
- [x] Authentication, onboarding and navigation against a local Supabase stack
- [x] Personal finance screens against a local Supabase stack (Phase 3, awaiting review; open gaps in [project status](PROJECT_STATUS.md))
- [ ] Hosted backend integration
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

**Mevcut durum (5 Aralık 2026):** Faz 3 (kişisel finans) uygulandı, kabul incelemesi bekleniyor; bazı kabul ölçütleri açık olduğu için tamamlandı olarak işaretlenmedi. iOS uygulamasında kayıt ve onboarding'in yanında atlanabilir kurulum (gelir, sabit giderler, ilk cüzdan), kredi kartı dahil cüzdanlar, gelir/gider/iade/transfer kaydı (para birimleri arasında elle kur), ters kayıtla düzenleme ve silme, geçmiş, kategoriler, motordan hesaplanan Bugün ekranı ve CSV dışa aktarmalı Analiz sekmesi var. Uygulama **yerel** Supabase yığınına bağlı ve iPhone 17 Simulator'da denendi. Barındırılan Supabase projesi, Android, Gruplar, Hedefler ve mağaza yayınları henüz yok. Yerel test sonuçları:

- `npm test`: motor 163/163, mobil 117/117, veritabanı (PGlite) 90 geçti, 23 atlandı, tasarım denetimleri geçti;
- yerel Supabase yığınında veritabanı ve HTTP testleri 113/113; Postgres 16'da 93 geçti, 20 atlandı.

**Mobil demoyu çalıştırmak** için (macOS, Xcode ve iOS Simulator, Docker Desktop, Node.js 22.13+, 24.3+ ya da 26+): depo kökünde `npm ci`, yerel Supabase yığınını başlatma ve `npm run env:local -w @tempo/mobile`, sonra `mobile` klasöründe şu komut:

```bash
LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 npx expo run:ios --configuration Release --device "iPhone 17" --no-bundler
```

Ayrıntılar ve denenecek adımlar yukarıdaki [Running the mobile demo locally](#running-the-mobile-demo-locally) bölümünde. Diğer belgeler: [proje durumu](PROJECT_STATUS.md), [yol haritası](docs/ROADMAP.md), [finans motoru](docs/FINANCIAL_ENGINE.md).

---

<div align="center">

Developed by [mwerrtt](https://github.com/mwerrtt)

**Plan with clarity. Spend with intention.**

</div>
