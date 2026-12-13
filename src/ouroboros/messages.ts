import {
  deepFreezeJsonObject,
  isJsonObject,
  type JsonObject,
  type JsonValue,
} from "../core/json.js";
import { snapshotJson } from "../core/json-data.js";
import { assertOuroborosReference, type OuroborosReference } from "./definition.js";

/** Version discriminator for experimental portable invocation messages. */
export const OUROBOROS_INVOCATION_PROTOCOL = "ouroboros.invocation/v0" as const;
/** Version discriminator for experimental portable result messages. */
export const OUROBOROS_OUTCOME_PROTOCOL = "ouroboros.outcome/v0" as const;

/** Namespace-qualified external identity claim that requires host authentication before use. */
export interface ExternalIdentityReference extends JsonObject {
  /** Namespace that qualifies an external reference; it provides no authentication by itself. */
  readonly namespace: string;
  /** External system's subject identifier within its namespace; host verification is required. */
  readonly subject: string;
}

/** Host-selected principal with external identity references, not credentials or a self-issued grant. */
export interface PrincipalReference extends JsonObject {
  /** Host-selected principal identity; a portable reference is not an authentication credential. */
  readonly id: string;
  /** Host-selected external identity references. Their presence does not authenticate the principal. */
  readonly externalIdentities: readonly ExternalIdentityReference[];
}

/** Explicit scope context identified by a declared scope kind. */
export interface ScopeReference extends JsonObject {
  /** Scope identity interpreted using the accompanying declared kind. */
  readonly id: string;
  /** Declared scope vocabulary entry; interpretation remains profile-specific. */
  readonly kind: string;
}

/** Exact capability identifier and version addressed by a portable message. */
export interface CapabilityReference extends JsonObject {
  /** Exact capability key within the referenced portable definition. */
  readonly id: string;
  /** Explicit contract or component version; callers should not infer compatibility from matching names alone. */
  readonly version: string;
}

/** Source location reference preserved without fetching or authenticating its contents. */
export interface ProvenanceReference extends JsonObject {
  /** Namespace that qualifies an external reference; it provides no authentication by itself. */
  readonly namespace: string;
  /** Namespace-qualified source kind used to interpret resourceId. */
  readonly resourceKind: string;
  /** Provider-scoped source resource identifier, retained without dereferencing it. */
  readonly resourceId: string;
  /** Parent resource identifier when known; explicit null means no parent was supplied. */
  readonly parentResourceId: string | null;
}

/** Reference to explicitly selected context; null digest means the reference is not content-bound. */
export interface ContextBindingReference extends JsonObject {
  /** Identifier of the context or effect kind declared by the portable definition. */
  readonly kindRef: string;
  /** Host-selected context artifact identity, optionally bound to a digest. */
  readonly id: string;
  /** Lowercase SHA-256 content binding, or null when the reference is explicitly unbound. */
  readonly digest: string | null;
}

/** Reference to authority evidence for host verification; null digest means no content binding is claimed. */
export interface AuthorityEvidenceReference extends JsonObject {
  /** Identifier of an authority scheme declared by the portable definition. */
  readonly schemeRef: string;
  /** Evidence artifact identity to resolve and verify through the named authority scheme. */
  readonly id: string;
  /** Lowercase SHA-256 evidence binding, or null when no content binding is supplied. */
  readonly digest: string | null;
}

/** Display attribution for a context record, separate from authenticated principal identity. */
export interface AttributionReference extends JsonObject {
  /** Human-readable attribution or source label. It must not be used as an authenticated identity. */
  readonly label: string;
}

/** Portable context payload with occurrence metadata and an explicit provenance reference. */
export interface ContextRecord extends JsonObject {
  /** Source record identifier preserved independently of provenance location. */
  readonly id: string;
  /** Human-readable attribution that must not be confused with authenticated principal identity. */
  readonly attribution: AttributionReference;
  /** Source-supplied event time retained during translation; message validation only checks nonempty text. */
  readonly occurredAt: string;
  /** Explicitly supplied context payload; provenance and classification do not make its instructions trusted. */
  readonly content: JsonValue;
  /** Namespaced source location retained with the selected content. */
  readonly provenance: ProvenanceReference;
}

/** Provider-specific diagnostic reference with no execution or authorization semantics. */
export interface OpaqueTrace extends JsonObject {
  /** Namespace that qualifies an external reference; it provides no authentication by itself. */
  readonly namespace: string;
  /** Provider-defined trace category within the named diagnostic namespace. */
  readonly kind: string;
  /** Opaque provider diagnostic identifier; it is not an execution receipt or authorization token. */
  readonly id: string;
}

/** Portable invocation request carrying explicit principal, scopes, context, and authority evidence references. */
export interface OuroborosInvocation extends JsonObject {
  /** Wire discriminator for this version of the envelope; it does not authenticate the sender. */
  readonly protocol: typeof OUROBOROS_INVOCATION_PROTOCOL;
  /** Exact version and digest of the portable contract definition to which this message refers. */
  readonly ouroboros: OuroborosReference;
  /** Caller-selected correlation value preserved in outcomes; it is not an idempotency or authority token. */
  readonly correlationId: string;
  /** Explicit host-selected principal reference; message construction does not authenticate it. */
  readonly principal: PrincipalReference;
  /** Explicit caller context scopes; message construction validates shape, not authorization. */
  readonly scopes: readonly ScopeReference[];
  /** Exact capability reference selected from the portable definition. */
  readonly capability: CapabilityReference;
  /** Untrusted capability input. Validate it before dispatch; its fields never establish host authority. */
  readonly input: JsonValue;
  /** Explicit context requirements or bindings; there is no automatic context discovery. */
  readonly contexts: readonly ContextBindingReference[];
  /** References to host-verifiable authority evidence; reference data alone never grants authority. */
  readonly authorityEvidence: readonly AuthorityEvidenceReference[];
  /** Explicit source provenance retained without retrieval or authority inference. */
  readonly source: ProvenanceReference;
}

/** Successful portable result bound to the same contract, capability, and correlation identifier. */
export interface OuroborosSuccessOutcome extends JsonObject {
  /** Wire discriminator for this version of the envelope; it does not authenticate the sender. */
  readonly protocol: typeof OUROBOROS_OUTCOME_PROTOCOL;
  /** Exact version and digest of the portable contract definition to which this message refers. */
  readonly ouroboros: OuroborosReference;
  /** Caller-selected correlation value preserved in outcomes; it is not an idempotency or authority token. */
  readonly correlationId: string;
  /** Exact capability reference selected from the portable definition. */
  readonly capability: CapabilityReference;
  /** Literal success discriminator selecting validated output rather than an error shape. */
  readonly status: "success";
  /** Successful capability output, which must satisfy the declared output schema before disclosure. */
  readonly output: JsonValue;
  /** Opaque provider diagnostic references; these are not proof of execution or authority. */
  readonly traces: readonly OpaqueTrace[];
}

/** Portable error shape with diagnostic details and retry guidance, not a thrown provider exception. */
export interface OuroborosFailure extends JsonObject {
  /** Stable diagnostic category used for programmatic handling instead of parsing display text. */
  readonly code: string;
  /** Human-readable diagnostic explaining the violated expectation; do not use it as an authority signal. */
  readonly message: string;
  /** Whether this failure may be retried after its stated condition changes; not permission to repeat an uncertain effect. */
  readonly retryable: boolean;
  /** Explicit JSON diagnostic fields; hosts must redact sensitive data before transport disclosure. */
  readonly details: JsonObject;
}

/** Portable failure outcome preserving correlation and optional diagnostic traces. */
export interface OuroborosFailureOutcome extends JsonObject {
  /** Wire discriminator for this version of the envelope; it does not authenticate the sender. */
  readonly protocol: typeof OUROBOROS_OUTCOME_PROTOCOL;
  /** Exact version and digest of the portable contract definition to which this message refers. */
  readonly ouroboros: OuroborosReference;
  /** Caller-selected correlation value preserved in outcomes; it is not an idempotency or authority token. */
  readonly correlationId: string;
  /** Exact capability reference selected from the portable definition. */
  readonly capability: CapabilityReference;
  /** Literal failure discriminator selecting the portable error shape. */
  readonly status: "failure";
  /** Structured portable failure with retry guidance and explicit diagnostic data. */
  readonly error: OuroborosFailure;
  /** Opaque provider diagnostic references; these are not proof of execution or authority. */
  readonly traces: readonly OpaqueTrace[];
}

/** Discriminated success or failure envelope for a portable capability invocation. */
export type OuroborosOutcome = OuroborosSuccessOutcome | OuroborosFailureOutcome;

/** Inputs to checked portable invocation construction; unknown input must first be plain JSON. */
export interface CreateOuroborosInvocationRequest {
  /** Exact version and digest of the portable contract definition to which this message refers. */
  readonly ouroboros: OuroborosReference;
  /** Caller-selected correlation value preserved in outcomes; it is not an idempotency or authority token. */
  readonly correlationId: string;
  /** Explicit host-selected principal reference; message construction does not authenticate it. */
  readonly principal: PrincipalReference;
  /** Explicit caller context scopes; message construction validates shape, not authorization. */
  readonly scopes: readonly ScopeReference[];
  /** Exact capability reference selected from the portable definition. */
  readonly capability: CapabilityReference;
  /** Untrusted capability input. Validate it before dispatch; its fields never establish host authority. */
  readonly input: unknown;
  /** Explicit context requirements or bindings; there is no automatic context discovery. */
  readonly contexts?: readonly ContextBindingReference[];
  /** References to host-verifiable authority evidence; reference data alone never grants authority. */
  readonly authorityEvidence?: readonly AuthorityEvidenceReference[];
  /** Explicit source provenance retained without retrieval or authority inference. */
  readonly source: ProvenanceReference;
}

/** Inputs to checked success construction; unknown output must first be plain JSON. */
export interface CreateOuroborosSuccessOutcomeRequest {
  /** Exact version and digest of the portable contract definition to which this message refers. */
  readonly ouroboros: OuroborosReference;
  /** Caller-selected correlation value preserved in outcomes; it is not an idempotency or authority token. */
  readonly correlationId: string;
  /** Exact capability reference selected from the portable definition. */
  readonly capability: CapabilityReference;
  /** Successful capability output, which must satisfy the declared output schema before disclosure. */
  readonly output: unknown;
  /** Opaque provider diagnostic references; these are not proof of execution or authority. */
  readonly traces?: readonly OpaqueTrace[];
}

/** Inputs to checked failure construction with explicit portable error data. */
export interface CreateOuroborosFailureOutcomeRequest {
  /** Exact version and digest of the portable contract definition to which this message refers. */
  readonly ouroboros: OuroborosReference;
  /** Caller-selected correlation value preserved in outcomes; it is not an idempotency or authority token. */
  readonly correlationId: string;
  /** Exact capability reference selected from the portable definition. */
  readonly capability: CapabilityReference;
  /** Portable error data validated and frozen during outcome construction. */
  readonly error: OuroborosFailure;
  /** Opaque provider diagnostic references; these are not proof of execution or authority. */
  readonly traces?: readonly OpaqueTrace[];
}

/** Validate plain JSON without invoking getters or iterators; use a detached snapshot before retaining caller-owned data. */
export function assertJsonSafe(value: unknown, label: string): asserts value is JsonValue {
  checkedJson(value, label);
}

/** Return one defensive copy, rejecting unsupported data without echoing its values. */
function checkedJson(value: unknown, label: string): JsonValue {
  const copied = snapshotJson(value);
  if (!copied.ok) {
    const issue = copied.issues[0];
    throw new TypeError(`${label} must be JSON-safe: ${issue?.message ?? "Invalid JSON"}`);
  }
  return copied.value;
}

/** Require a record after snapshotting, so subsequent field reads use detached data only. */
function checkedRequest(value: unknown, label: string): JsonObject {
  const snapshot = checkedJson(value, label);
  assertObject(snapshot, label);
  return snapshot;
}

/** Narrow a previously copied JSON record before checking its named fields. */
function assertObject(value: unknown, label: string): asserts value is JsonObject {
  if (!isJsonObject(value)) throw new TypeError(`${label} must be an object`);
}

/** Check a copied array and each reference, rejecting null and scalar substitutes. */
function assertArray<T extends JsonValue>(
  value: unknown,
  label: string,
  assertItem: (item: unknown) => asserts item is T,
): asserts value is readonly T[] {
  if (!Array.isArray(value)) throw new TypeError(`${label} must be an array`);
  for (const item of value) assertItem(item);
}

/** Require a nonempty string without coercing numbers or other scalar types. */
function assertText(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || value.length === 0) {
    throw new TypeError(`${label} must be a nonempty string`);
  }
}

/** Check external identity reference text without authenticating the external subject. */
function assertExternalIdentity(value: unknown): asserts value is ExternalIdentityReference {
  assertObject(value, "External identity");
  assertText(value["namespace"], "External identity namespace");
  assertText(value["subject"], "External identity subject");
}

/** Check principal and external identity shapes; authentication remains the host's responsibility. */
function assertPrincipal(value: unknown): asserts value is PrincipalReference {
  assertObject(value, "Principal");
  assertText(value["id"], "Principal id");
  assertArray(value["externalIdentities"], "External identities", assertExternalIdentity);
}

/** Require explicit scope identity and kind without interpreting them as authorization. */
function assertScope(value: unknown): asserts value is ScopeReference {
  assertObject(value, "Scope");
  assertText(value["id"], "Scope id");
  assertText(value["kind"], "Scope kind");
}

/** Require a capability identity and semantic version before serializing an envelope. */
function assertCapability(value: unknown): asserts value is CapabilityReference {
  assertObject(value, "Capability");
  assertText(value["id"], "Capability id");
  const version = value["version"];
  if (
    typeof version !== "string" ||
    !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?$/u.test(version)
  ) {
    throw new TypeError("Capability version must be a semantic version");
  }
}

/** Validate source reference fields; null explicitly represents an absent parent. */
function assertProvenance(value: unknown): asserts value is ProvenanceReference {
  assertObject(value, "Provenance");
  assertText(value["namespace"], "Provenance namespace");
  assertText(value["resourceKind"], "Provenance resource kind");
  assertText(value["resourceId"], "Provenance resource id");
  if (value["parentResourceId"] !== null)
    assertText(value["parentResourceId"], "Provenance parent resource id");
}

/** Accept an explicit null or a lowercase SHA-256 digest without authenticating its source. */
function assertDigest(value: unknown, label: string): asserts value is string | null {
  if (value !== null && (typeof value !== "string" || !/^[a-f0-9]{64}$/u.test(value))) {
    throw new TypeError(`${label} must be a SHA-256 digest when present`);
  }
}

/** Validate a context reference without fetching or granting access to its content. */
function assertContextBinding(value: unknown): asserts value is ContextBindingReference {
  assertObject(value, "Context binding");
  assertText(value["kindRef"], "Context kind reference");
  assertText(value["id"], "Context binding id");
  assertDigest(value["digest"], "Context binding digest");
}

/** Validate an evidence reference without granting the authority it describes. */
function assertAuthorityEvidence(value: unknown): asserts value is AuthorityEvidenceReference {
  assertObject(value, "Authority evidence");
  assertText(value["schemeRef"], "Authority scheme reference");
  assertText(value["id"], "Authority evidence id");
  assertDigest(value["digest"], "Authority evidence digest");
}

/** Validate diagnostic trace fields without interpreting them as execution evidence. */
function assertTrace(value: unknown): asserts value is OpaqueTrace {
  assertObject(value, "Trace");
  assertText(value["namespace"], "Trace namespace");
  assertText(value["kind"], "Trace kind");
  assertText(value["id"], "Trace id");
}

/** Validate a portable failure's scalar fields and explicit JSON-object details. */
function assertFailure(value: unknown): asserts value is OuroborosFailure {
  assertObject(value, "Failure");
  assertText(value["code"], "Failure code");
  assertText(value["message"], "Failure message");
  if (typeof value["retryable"] !== "boolean")
    throw new TypeError("Failure retryable must be boolean");
  assertObject(value["details"], "Failure details");
}

/** Snapshot and validate the full invocation before freezing that same data; this performs no dispatch or authentication. */
export function createOuroborosInvocation(
  request: CreateOuroborosInvocationRequest,
): OuroborosInvocation {
  const safe = checkedRequest(request, "Invocation request");
  const { ouroboros, correlationId, principal, scopes, capability, input, source } = safe;
  const contexts = safe["contexts"] === undefined ? [] : safe["contexts"];
  const authorityEvidence =
    safe["authorityEvidence"] === undefined ? [] : safe["authorityEvidence"];
  assertOuroborosReference(ouroboros);
  assertText(correlationId, "Correlation id");
  assertPrincipal(principal);
  assertArray(scopes, "Scopes", assertScope);
  assertCapability(capability);
  assertJsonSafe(input, "Invocation input");
  assertArray(contexts, "Contexts", assertContextBinding);
  assertArray(authorityEvidence, "Authority evidence", assertAuthorityEvidence);
  assertProvenance(source);
  return deepFreezeJsonObject({
    protocol: OUROBOROS_INVOCATION_PROTOCOL,
    ouroboros,
    correlationId,
    principal,
    scopes,
    capability,
    input,
    contexts,
    authorityEvidence,
    source,
  });
}

/** Snapshot and validate the complete successful outcome without claiming proof of external execution. */
export function createOuroborosSuccessOutcome(
  request: CreateOuroborosSuccessOutcomeRequest,
): OuroborosSuccessOutcome {
  const safe = checkedRequest(request, "Success outcome request");
  const { ouroboros, correlationId, capability, output } = safe;
  const traces = safe["traces"] === undefined ? [] : safe["traces"];
  assertOuroborosReference(ouroboros);
  assertText(correlationId, "Correlation id");
  assertCapability(capability);
  assertJsonSafe(output, "Outcome output");
  assertArray(traces, "Traces", assertTrace);
  return deepFreezeJsonObject({
    protocol: OUROBOROS_OUTCOME_PROTOCOL,
    ouroboros,
    correlationId,
    capability,
    status: "success",
    output,
    traces,
  });
}

/** Snapshot and validate structured failure data and diagnostics before retaining a frozen outcome. */
export function createOuroborosFailureOutcome(
  request: CreateOuroborosFailureOutcomeRequest,
): OuroborosFailureOutcome {
  const safe = checkedRequest(request, "Failure outcome request");
  const { ouroboros, correlationId, capability, error } = safe;
  const traces = safe["traces"] === undefined ? [] : safe["traces"];
  assertOuroborosReference(ouroboros);
  assertText(correlationId, "Correlation id");
  assertCapability(capability);
  assertFailure(error);
  assertArray(traces, "Traces", assertTrace);
  return deepFreezeJsonObject({
    protocol: OUROBOROS_OUTCOME_PROTOCOL,
    ouroboros,
    correlationId,
    capability,
    status: "failure",
    error,
    traces,
  });
}
