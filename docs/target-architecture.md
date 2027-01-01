# Target Architecture

**Status:** Proposed target — not a description of the current implementation.

This document describes the intended direction for incremental refactoring. Parts of this architecture do not exist yet. Do not assume that a proposed module, directory, interface, or responsibility is already implemented.

Use this document as context when making architectural refactors. Keep `docs/architecture.md` accurate to the code that currently exists. Update that document as each refactor changes the implementation; do not silently replace the current-state description with this target design.

## 1. Goals and constraints

The goal is to make responsibilities and dependencies explicit so that changes can be local, understandable, and independently testable.

- Preserve the existing static HTML, CSS, and vanilla JavaScript PWA.
- Refactor incrementally, one responsibility or use case at a time.
- Do not introduce a framework or rewrite the application to achieve this architecture.
- Do not require ES modules as a prerequisite. New boundaries should initially remain compatible with the current script-loading approach.
- Avoid creating modules, abstractions, or directories without a concrete responsibility and demonstrated benefit.
- Preserve existing behaviour and data compatibility unless a task explicitly requires a behaviour change.

## 2. Organize by feature, then by responsibility

The preferred direction is to group feature-specific code by functional area, rather than creating top-level directories for every technical layer.

A possible target structure is:

```text
js/
  app.js

  match/
    deals-entry.js
    match-details.js
    match-service.js
    match-summary.js
    contract-validation.js

  milton/
    milton.js
    milton-service.js
    milton-calculations.js

  state/
    state-store.js
    state-persistence.js

  shared/
    scoring.js
    qr-protocol.js
```

This is illustrative, not a required file list. Do not create every example file just to match the diagram. Keep a module where it is until there is a justified change to its responsibility or location. Existing filenames and locations may differ.

Use a feature directory when it makes related responsibilities easier to find. Put code in `shared/` only when it is genuinely shared by multiple features and has a stable, common responsibility. Do not move code to `shared/` merely because it might be reused in the future.

For a small feature, a single directory with a few clearly named files is preferable to a deep directory hierarchy.

## 3. File naming conventions

Use lowercase `kebab-case` filenames.

Prefer names that identify the feature and/or the module's actual responsibility:

| Role | Naming guidance | Examples |
|---|---|---|
| Screen controller | Name the screen or user-facing feature | `deals-entry.js`, `milton.js`, `match-details.js` |
| Application service | `*-service.js` | `match-service.js`, `milton-service.js` |
| Domain logic | Name the specific rule or calculation; avoid a generic `model` suffix | `contract-validation.js`, `milton-calculations.js` |
| Summary/aggregation | `*-summary.js` where appropriate | `match-summary.js` |
| State ownership | `*-store.js` | `state-store.js` |
| Persistence | `*-persistence.js` | `state-persistence.js` |
| Data exchange format | `*-protocol.js` | `qr-protocol.js` |

Do not use vague names such as `utils.js`, `helpers.js`, or `common.js` for unrelated responsibilities. A generic name is acceptable only when the module has a genuinely cohesive, clearly defined purpose.

Do not rename files solely to make the repository look consistent. Apply the convention when creating or moving a module as part of a justified change.

## 4. Responsibility boundaries

The intended dependency direction is:

```text
Screen controllers
        |
        v
Application services
        |
        +----------------------+
        |                      |
        v                      v
Domain logic              State store
                               |
                               v
                      Persistence adapter

Shared concerns (such as scoring and QR protocol)
are used by the relevant services/domain modules.
```

### 4.1 Screen controllers

A controller owns one screen or page.

It should:
- Find and update DOM elements.
- Register event listeners.
- Render screen state and validation feedback.
- Manage temporary UI state, such as unfinished form input.
- Call application services to perform application operations.

It should not:
- Own storage transactions or backup/recovery behaviour.
- Implement scoring aggregation or domain calculations that can be pure functions.
- Duplicate business rules that belong in a shared domain module.
- Directly modify persisted application state when a state-store boundary is available.

### 4.2 Application services

A service represents an application operation or use case, not an individual button or DOM event.

Examples of operations include:
- Saving a contract for a board.
- Registering a Milton deal.
- Joining a match.
- Previewing an imported result.
- Committing an import.

A service coordinates the relevant validation, domain logic, and state changes. It should not depend on DOM elements or render UI. It should return a result that the controller can present.

Avoid adding a service that merely forwards one function call without establishing a meaningful boundary.

### 4.3 Domain logic

Domain modules contain business rules, calculations, validation, normalization, and aggregation.

They should:
- Accept explicit input arguments.
- Return values or structured validation results.
- Be independently testable.
- Avoid direct access to `document`, `localStorage`, and global application state.

Keep `scoring.js` as the existing foundation. Do not refactor it without a concrete need.

### 4.4 State store

The target is one explicit owner of application state and one predictable path for state changes.

A conceptual interface could include:

```javascript
store.getSnapshot();
store.update(action);
store.replaceState(candidate);
store.subscribe(listener);
```

The exact API must be designed against real use cases before implementation.

The store should own the state-update boundary: validate or prepare a candidate state, coordinate persistence, and commit the in-memory state only according to the defined success/failure policy.

Feature controllers and services should not independently invent save-and-replace transaction patterns. Migrate existing paths incrementally; do not attempt a broad rewrite in one change.

### 4.5 Persistence adapter

A persistence adapter owns storage-specific responsibilities, including:
- Storage keys and serialization.
- Reading and writing persisted data.
- Backup handling.
- Schema validation and migrations.
- Recovery status and storage failure reporting.

Application and domain logic should not need to know the details of `localStorage` or backup mechanics.

### 4.6 QR protocol and data exchange

Keep the data format/protocol responsibility separate from camera scanning and feature-specific import behaviour.

The protocol layer should own payload construction, decoding, version compatibility, and payload validation. A scanner should return decoded text or a scanner error. A feature/application service should decide how a valid payload affects application state.

There should be one authoritative production QR protocol. Do not introduce or migrate formats without compatibility tests and an explicit requirement.

## 5. Dependency rules

The intended rules are:

1. Controllers may call application services and render their results.
2. Application services may call domain modules and the state store.
3. Domain modules must not depend on controllers, DOM, persistence, or global application state.
4. The state store coordinates state changes and uses the persistence adapter.
5. The persistence adapter must not depend on screen controllers.
6. Shared modules must not import or call feature controllers.
7. Avoid circular dependencies and hidden global hooks. Prefer explicit function arguments and return values.
8. Keep script loading compatible with the current application until a separate, justified migration to ES modules is undertaken.

These are target rules. When a legacy dependency prevents following one of them, document the constraint and avoid expanding it.

## 6. Incremental migration rules

- Refactor one responsibility or one use case per change.
- Prefer extracting a cohesive, independently testable responsibility over splitting a large file into many tiny files.
- Keep the existing behaviour and public interfaces stable unless the task explicitly changes them.
- Do not combine unrelated cleanup, renaming, or formatting with a functional refactor.
- Add or update tests that exercise production functions, not reimplementations of those functions.
- Verify all script paths, HTML script order, and service-worker asset lists when files are added or moved.
- Do not claim tests passed unless they were actually run.
- If inspection shows that a proposed boundary already exists or that the change has no practical benefit, do not manufacture a refactor. Explain the finding and stop.

## 7. Current architecture documentation

`docs/architecture.md` describes the implementation that exists now.

Whenever a refactor changes module responsibilities, dependencies, file locations, or script loading:
- Update `docs/architecture.md` in the same change.
- Describe only behaviour and boundaries that are implemented.
- Identify any remaining legacy paths or incomplete migrations.
- Do not document proposed interfaces as if they were already available.

This document (`docs/target-architecture.md`) describes the intended direction. Keep the distinction between target and current architecture explicit.

## 8. Success criteria

The architecture is moving in the right direction when:
- A task can be localized to a feature and its clearly identified dependencies.
- Controllers primarily handle UI and delegate application operations.
- Business rules can be tested without constructing a DOM or loading application globals.
- State changes follow one explicit, testable policy.
- Persistence and QR protocol responsibilities have clear owners.
- Agents can understand a module's responsibility and dependencies without reconstructing the whole application runtime.

The objective is not maximum modularity. The objective is clear ownership, predictable data flow, and small, independently verifiable changes.
