# Zenith deployment UI

Public source baseline of the presentation component used by
[Zenith Hub lightweight](https://github.com/ZenithResearch/zenith-hub-lightweight).
The Hermes entry renders an authored inline SVG cloud scene inspired by the owner-selected
Castalia reference, recorded in `provenance.json`. The bitmap remains design evidence;
the rendered scene has no runtime image dependency. Other investor-deck imagery, private design-gallery history,
commercial fonts and decks are not included. This is the deployment component.

```sh
npm ci
npm run check:source
npm run typecheck
npm run build
npm run test:scene
```

`DeploymentMonitor` receives component observations, checkpoints, offered actions,
an optional review and an `onAction` callback. It contains no network calls,
credentials, filesystem access or command execution. The host owns every action.
System fonts and CSS-variable fallbacks allow independent rendering.

The companion frontend vendors these exact source bytes with a public commit and
SHA256 provenance, so it builds without a sibling checkout or private registry.
The compiled ESM and declarations can also be built locally; import the component
and bundle its CSS with your application. No npm release is published.

The root project currently carries no reuse license; `UNLICENSED` preserves that
existing state rather than adding an unapproved license. Public visibility is
source availability, not an open-source license grant. See NOTICE.md.

## Empty workspace console

`WorkspaceConsole` is a controlled presentation component for native setup proposals, a Runtime-backed process catalog and draft editing/publication. It owns no storage, signing, execution or network calls. The consuming local Hub supplies state and callbacks. New consoles begin with an empty editor/catalog and no selected process or run. Import `@zenith-research/ui-deployment/workspace.css` for its styles.

The direct Hermes composer starts collapsed to a dot-only glass control. Its leading status dot minimizes the expanded input, preserving drafts and the latest reply. The translucent fill, 2px blur, grain and inset highlights follow `zenith-landing/src/components/ui/GlassBox.tsx`; the landing application itself is not a runtime dependency.


## Animated cloud scene

`ZenithCloudScene` renders hand-authored stepped contours, shadow planes and fixed
glyph paths. A single animation loop updates only changed cloud transforms on a
two-unit source grid. It preserves active elapsed time across pauses and cleans up
its frame, observer, timeout and event listeners when unmounted. No per-frame React
state or rendering package is used. The scene pauses for setup dialogs, active
guide composition/conversation, hidden pages and offscreen surfaces. Reduced motion
uses the complete static reference pose.

Use `<ZenithCloudScene timeMs={0} />` for a deterministic review still, or supply
`paused` from a host interaction. The component is decorative and ignores input;
its host retains the semantic product identity, HTML actions and native dialog.
Explicit TypeScript source imports are rewritten to JavaScript paths during build,
so both the source-consuming Next application and compiled ESM resolve the scene.

The glass reply surface displays only the latest assistant response, with no visual heading, role labels or user transcript. It remains visible for its word count at 80 words per minute, then fades over 400ms. Hidden tabs and a minimized input pause reading time. The caret reopens the latest reply with a fresh reading interval; a new request replaces the old reply.

While a reply is pending, an animated border travels around the glass input (or minimized dot control), and the response panel stays hidden. The busy state remains available to assistive technology. Reduced motion replaces the traveling border with a static outline.

## Matrix setup

MatrixSetup is a generic, transport-free presentation component for the Hub's on-page setup. It distinguishes API availability from authenticated accounts, server management from external connections, and joined-room/permission evidence from message verification. Reviewed actions are callbacks; credentials exist only in a transient apply input. The host owns persistence, private credentials, Matrix protocol calls and process lifecycle. Import the optional matrix.css export with the component. Encrypted messaging explicitly requires an external client.

## Hub settings presentation

HubSettings presents Settings & configuration using the existing cloud scene,
compact app cards and refresh control. Apps & services remains its current
section. YourHub is a compatibility export with the same props and callbacks;
no setup, credential or service ownership changes are introduced.

### Configuration check inspector

The optional task selector distinguishes receiving Requests from executing work.
Consumers supply each entry’s use label, check badges, next action and any task
summary from their own validated observations. Selecting a task or check never
configures software, changes authority or infers readiness from installation.
`onCheckAction` receives the exact entry key and check ID; consumers must resolve
that identity against their current snapshot before opening its controls.
Active forms lock identity and check selection. Existing controls and evidence
remain accessible in the expandable inspector section.

Consumers can provide four grouped `inspectorChecks` while retaining every detailed
observation in `checks`; the latter always remain visible under evidence.

The Hub sidebar uses the existing Zenith symbol geometry from
[`LogoSVG.tsx` at `469db6218ab9868a7b7a39dbfdfce961df448f0c`](https://github.com/ZenithResearch/zenith-landing/blob/469db6218ab9868a7b7a39dbfdfce961df448f0c/src/components/landing/LogoSVG.tsx),
rendered without the website animation and with inherited sidebar color. Its
welcome link retains its accessible name at compact widths. The Settings refresh
control uses an SVG centered independently of font metrics and gallery padding.

Request-to-Case controls expose qualification, acceptance and obligation as an explicit review. The Case panel shows a retained creation receipt; it is not an all-Case directory or a live execution monitor. Runtime and Frank are not prerequisites.


### Cases inspection

`CasesWorkbench` is a controlled, read-only Cases directory with inline
Overview, Progress, Plan, Activity and Evidence inspection. Import `cases.css`
alongside the existing Hub canvas styles. The host supplies `CasesModel`,
`CasesView`, `onViewChange`, `onRefresh` and `onLoadMore`; optional `onOpenCase`
receives the explicit source key and Case ID for a deep link. It never fetches,
registers a source, acquires permission, scans an install or issues a lifecycle
command. Source/state changes clear only selection through the host callback.

The UI model is distinct from the Service wire contract. The host must validate
owner output and decorate it with the exact workspace/source/store/dataset/viewer/
authority scope **before** constructing the model. The source's registered
`storeId`/`datasetEpoch` must match `scope`. Only a same-scope `fresh`, `checking`
or admitted `stale` observation can contain data. `needs-access`, `forbidden`,
`identity-mismatch`, `unavailable` and `unsupported` carry no page/detail. Ordinary
network failure may retain bounded same-scope stale data; revocation or identity
change must evict it at the host's cache boundary. Labels never establish identity.

`isCasesModel` fails closed on malformed, mismatched or unsafe-link models. Its
bounds are 100 sources, 100 Cases per page, 100 activity/evidence entries and
bounded text. Counts describe the authorized page, not global totals. The state
filter applies to loaded rows; the host may also fetch an owner-filtered page and
must preserve the selected filter in its cursor scope. Loading, errors and absent
activity/progress/evidence stay separate from a verified empty owner page.

No-plan and legacy-text Cases display retained text and explicitly lack a graph;
this component invents neither nodes nor completion percentages. An original
creation receipt remains evidence rather than current lifecycle state. Recipient
handoff is not human-specific: SOP-defined people and agents remain the owner's
Entity-compatible responsibility; no dispatch or review authority is introduced
by this presentation.


### Declared Case graphs

`CaseGraphInspector` provides separate **Case plan** and **Runtime execution**
modes. It accepts declared graphs only. Text-only/no-plan content never becomes
a guessed sequence. Its SVG is paired with a paged keyboard-operable node and
dependency list; selecting a node reveals full supplied instructions, SOP/knowledge
base/route references, Entity responsibility and distinct observation evidence.
`depends_on` points from the dependent node to its prerequisite; reference links
may be cyclic, but dependency cycles and unresolved node IDs fail validation.

The host supplies a validated `CaseGraphModel` and controlled `mode`,
`selectedNodeId`, `nodePage` with their view callbacks. The selected `caseId`,
immutable `casePlanId` and six-field `expectedScope` must match the model before
any private graph or retained text renders. `onLoadMore(mode, cursor)` is a read
continuation, not an execution or permission action. Import `case-graph.css`.

Exact evidence references retain owner store/epoch, object ID/revision, byte hash,
schema pin (or explicit not-applicable null) and applicable definition pins. The
UI guards validate shape and binding consistency; they do **not** authenticate
these references or prove that a hash denotes an authorized semantic projection.
The owner/Hub adapter must validate complete retained bytes, definitions, CasePlan,
process/run/step pins, mapping and actor evidence before materializing this model.
There is no URL/schema resolver or network access in the component.

Mechanical execution, dispatch, delivery, recipient response and review decisions
are separate fields. An accepted/rejected review requires exact decision evidence,
a reviewing `zn:Entity`, `zn:Person` or `zn:Agent`, and an observation time. Runtime
success cannot create review acceptance. A handling-node execution overlay needs
an explicitly admitted matching mapping reference. None of these observations
implies Case closure or requester delivery. Local subagents are transport adapters,
not special handling-node kinds; SOP-owned routes may resolve to Matrix recipients.

One bounded graph page permits at most 500 nodes and 2,000 edges. Coverage declares
complete totals or an explicit limited page with its continuation. The accessible
list displays 25 supplied nodes at a time; no oversized graph is silently truncated
as complete. The host validates the complete graph before page slicing, preserves
exact pins across continuations and cancels stale reads when scope/plan changes.
Denied graph observations contain no text, graph, pin or evidence reference;
invalid/unsupported graph observations may retain separately admitted readable text.

Tests exercise the 500-node/2,000-edge bound, dependency cycles versus reference
cycles, no-plan/text-only behavior, scope/plan replacement, exact evidence shape,
Entity-compatible reviewers and mechanical-success-as-review negatives. JSX unit
tests verify view callbacks and equivalent node lists; browser layout and actual
keyboard focus must also be checked in the consuming app.

### Complete retained CasePlan content

`CasePlanContent` renders complete parsed JSON, including scalar roots and unknown
fields, as typed values, compact disclosures and paged object/array fields. A
`case-handling-plan.v1` value has named sections for instructions, Case/request/
source references, inputs, constraints, review requirements, Runtime binding and
the declared graph. Original keys and all reference metadata remain inspectable;
content envelopes are retained rather than silently unwrapped. Import
`case-content.css` when consuming the packaged styles.

Pass a `CasePlanContentModel` with the exact six-field `scope`, `caseId` and
`casePlanId`, plus matching `expectedScope`, `caseId` and `casePlanId` props. The
controlled states are `idle`, `loading`, `limited`, `available`, `forbidden`,
`unavailable` and `invalid`. Only `available` accepts `content: CasePlanJsonValue`.
All other states reject a content field, so a partial read or denied observation
cannot display stale JSON. Read and continuation controls call `onRead()` and
`onReadNextChunk(cursor)` only after explicit activation. `limited` requires
`progress: {receivedBytes, totalBytes?, receivedChunks?}` and `nextCursor`;
`loading` may supply the same progress. Local disclosure and presentation-page
state never read additional bytes or change owner data.

The host must admit the exact Case/plan reference, collect **all** authorized
`readContent` chunks, verify completeness and the retained hash, parse the full
JSON, and then supply `available`. It owns byte/chunk/memory limits, cancellation,
authority and scope changes. The UI does not fetch references, schemas or links,
interpret HTML, execute instructions, or authenticate JSON. Content is ordinary
React text. The optional `CaseGraphInspector.contentPanel` slot is shown only for
a validated matching handling model with a selected plan and no handling denial;
the supplied content component must enforce its own exact scope/plan binding.

Tests traverse every disclosure and page of content extracted from the synthetic
owner fixture `handling-graph-owner.v1.json`; its source hash and extraction
pointer are retained in the test fixture. They compare every original leaf and
type, exercise large collection pagination, literal injection-looking strings,
scalar roots, explicit chunk callbacks and scope/authority/plan replacement.

### Dashboard and shared navigation

`HubSidebar` groups the existing operational routes and keeps Settings (including Hermes profiles) at the bottom. The phone Menu uses the same links, traps focus while open, closes on Escape and returns focus to Menu. `HubDashboard` accepts separate validated display sections for Requests and Cases; it never fetches, grants access or changes an owner record. A source label describes Case coverage. `HubDestination` can show an honest unready surface without fabricating records. The optional `onOpenHub` on `HermesSetupLanding` adds independent work entry; existing consumers retain their original setup behavior.
