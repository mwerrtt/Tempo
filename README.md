<p align="center"><img src="assets/banner.svg" width="100%" alt="Tempo: How much can I spend today? / Bugün ne kadar harcayabilirim?"></p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-0a0f24?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/PostgreSQL-0a0f24?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Supabase-0a0f24?style=flat-square&logo=supabase&logoColor=white" alt="Supabase">
  <img src="https://img.shields.io/badge/Vitest-0a0f24?style=flat-square&logo=vitest&logoColor=white" alt="Vitest">
  <img src="https://img.shields.io/badge/In_development-0a0f24?style=flat-square" alt="In development">
</p>

<p align="center">
  <a href="#what-the-engine-does">What it does</a> · <a href="#getting-started">Getting started</a> · <a href="#architecture">Architecture</a> · <a href="#roadmap">Roadmap</a> · <a href="#türkçe">Türkçe</a>
</p>

Tempo is an iOS-first, Turkish-first personal finance and shared expense management project. Instead of simply recording past expenses, Tempo is designed to help answer three everyday questions:

- How much can I spend today?
- Am I spending faster than my plan allows?
- What happens to my budget if I make this purchase?

Its financial engine connects income, obligations, savings, debts and shared expenses into a single spending plan.

> [!IMPORTANT]
> Tempo is in early development. The TypeScript financial engine and database foundation are implemented and tested locally. The mobile application, live Supabase integration and store releases come next. See [project status](PROJECT_STATUS.md) for details.

## What the engine does

All of this works in the financial engine today. The mobile screens are planned.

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
| Multi-currency arithmetic | Support currency conversion and allocation in the engine. Live exchange rates aren’t connected yet. |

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

Local database tests use PGlite (WebAssembly PostgreSQL), so Docker and a running PostgreSQL server are not required for these commands. These instructions run the existing engine and tests, not a mobile application.

For future backend configuration, use `.env.example` as a template. Never commit `.env` or include a Supabase service-role key in a mobile client.

## Testing

Local results from December 4, 2026:

| Suite | Result |
| --- | ---: |
| Financial engine | 113 / 113 |
| Database | 27 / 27 |
| Total | **140 / 140** |
| Type checking | No errors reported |

Source: [PROJECT_STATUS.md](PROJECT_STATUS.md). Testing against a deployed Supabase environment is still pending.

## Architecture

```mermaid
flowchart TD
    M[Mobile application - planned] -.-> E[TypeScript financial engine]
    M -.-> S[Supabase integration - planned]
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
| Automated testing | Vitest / PGlite | Implemented locally |
| Mobile client | Expo / Expo Router / TypeScript | Planned |
| Authentication | Supabase Auth | Planned |

## Engineering principles

- **Money is stored in integer minor units.** BigInt intermediate arithmetic and safe-integer checks help avoid floating-point rounding errors.
- **Deterministic calculations.** Pure TypeScript functions receive the current date explicitly; the engine has no runtime dependencies.
- **Accounting integrity.** Double-entry ledger logic, reversal records and database constraints help maintain consistent balances.
- **Privacy by design.** PostgreSQL row-level security (RLS), ownership checks and group membership policies are implemented and tested locally.
- **Consistency across layers.** Tests compare financial engine results with SQL calculations.

## Product design

Three visual directions explore different ways of communicating financial rhythm: **Pusula** (compass), **Metronom** (rhythm), and **Gelgit** (tide). Each includes five core screen concepts based on a shared synthetic financial scenario.

See [design directions](docs/DESIGN_DIRECTIONS.md) and [prototype sources](design/prototypes/). The prototype source format requires its original canvas runtime and is not a standalone mobile demo. The final design direction is not yet confirmed in the repository status.

## Roadmap

- [x] Product research, requirements and financial rules
- [x] Financial engine and local database foundation
- [x] Three visual design concepts
- [ ] Final design system and mobile application foundation
- [ ] Personal finance screens, authentication and live backend integration
- [ ] Shared expenses, groups and settlement flows
- [ ] Savings goals, notifications and offline synchronization
- [ ] Accessibility, security review and device testing
- [ ] TestFlight and Google Play internal testing

Full details and acceptance criteria: [Roadmap](docs/ROADMAP.md).

<details>
<summary><b>Repository structure</b></summary>

```text
tempo/
├── packages/
│   └── financial-engine/   # Pure TypeScript calculations and tests
├── supabase/
│   ├── migrations/        # PostgreSQL schema, RLS and RPCs
│   └── tests/             # Database and consistency tests
├── design/
│   ├── prototypes/        # Product design concepts
│   └── tools/             # Design validation utilities
├── docs/                  # Product and technical documentation
├── PROJECT_STATUS.md
├── DECISIONS.md
└── CHANGELOG.md
```

</details>

<details>
<summary><b>Documentation</b></summary>

| Document | Purpose |
| --- | --- |
| [Project status](PROJECT_STATUS.md) | Progress and blockers |
| [Financial engine](docs/FINANCIAL_ENGINE.md) | Calculation rules and modules |
| [Accounting rules](docs/ACCOUNTING_RULES.md) | Financial integrity |
| [Architecture](docs/ARCHITECTURE.md) | Technical design |
| [Database schema](docs/DATABASE_SCHEMA.md) | Data model |
| [Group expenses](docs/GROUP_EXPENSES.md) | Shared finance logic |
| [Security](docs/SECURITY.md) · [Privacy](docs/PRIVACY.md) | Data protection and planned controls |
| [Decisions](DECISIONS.md) · [Changelog](CHANGELOG.md) | Engineering history |

</details>

## Feedback

Suggestions and bug reports are welcome via [GitHub Issues](https://github.com/mwerrtt/Tempo/issues). Please use synthetic financial data and never share credentials or private financial records.

Tempo is a budgeting and planning project, not a bank or investment advisory service.

## Türkçe

**Ay boyu harcama temponu gör.**

Tempo, kişisel finans ve ortak harcama yönetimi için geliştirilen, iOS ve Türkçe öncelikli bir mobil uygulama projesidir. Yalnızca geçmiş harcamaları kaydetmek yerine bugün ne kadar harcayabileceğini, planına göre hangi hızda ilerlediğini ve yeni bir harcamanın bütçeni nasıl etkileyeceğini hesaplamayı amaçlar.

Finans motorunda günlük/haftalık harcama alanı, kategori bütçeleri, nakit akışı tahmini, satın alma simülasyonu, birikim hedefleri, borçlar, ortak giderler ve borç sadeleştirme hesapları bulunur.

**Mevcut durum:** Finans motoru ve veritabanı altyapısı hazır; 4 Aralık 2026 tarihli proje durum belgesinde 140 yerel testin geçtiği belirtilmiştir. Mobil arayüz, canlı Supabase bağlantısı ve mağaza yayınları henüz hazır değildir.

Geliştirme ortamında çalıştırmak için Node.js 22.12 veya üzeri ile `npm ci`, `npm test` ve `npm run typecheck` komutlarını kullanabilirsin. Ayrıntılar için [proje durumu](PROJECT_STATUS.md), [yol haritası](docs/ROADMAP.md) ve [finans motoru](docs/FINANCIAL_ENGINE.md) belgelerine bakabilirsin.
