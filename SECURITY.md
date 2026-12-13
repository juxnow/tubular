# Security reporting and boundaries

Tubular is experimental developer tooling. Security fixes target the newest
published release. Older releases do not have a separate backport commitment.
Pin the version you use and review release notes before upgrading.

## Reporting a suspected vulnerability

Use the repository's **Security** tab and **Report a vulnerability** option when
[private reporting](https://github.com/juxnow/tubular/security/advisories/new)
is available. A maintainer must enable this feature in GitHub; adding this policy
does not enable it.

If the form is unavailable, open a public issue requesting a private reporting
channel. Include no vulnerability details, exploit code, credentials, personal
context, or customer data. Wait for the maintainer to establish a private channel
before sending the report. Ordinary non-sensitive bugs can use the bug-report
template.

In the private report, include the package version, affected API, expected trust
boundary, a minimal reproduction with synthetic data, and the observed impact.
State whether an effect was dispatched and whether its outcome is known. Do not
retry a consequential action merely to reproduce a failure.

## Supported security boundary

The host establishes identity, context selection, effect declarations, authority
leases, and approvals. Model arguments never grant authority. Generated contracts
do not authenticate a user or prove handler purity.

The governed runtime checks policy and exact approval in process. Replay records
and audit continuity do not survive restart. Consequential effects require host
authentication, durable execution and recovery, and transport protections. HTTP
hosts must configure request/input limits and applicable bearer-token audience
validation explicitly.

JSON inspection avoids ordinary getters and iterators, but inspecting JavaScript
proxies may execute their traps. Tubular does not sandbox untrusted executable
code. Model-generated code requires a separately designed isolation boundary.

See the [trust model](docs/TRUST_MODEL.md) and
[governed runtime](docs/GOVERNED_RUNTIME.md) for implemented guarantees and limits.
A clean dependency audit is one check, not a security certification.
