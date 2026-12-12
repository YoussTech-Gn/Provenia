# Security

Provenia includes design instructions, an installer and local Node.js tools. Those tools can read project files, fetch reference URLs, write reports and start a browser audit with a local static server. Security reports can concern any of these parts.

## Report a security concern privately

Email the maintainer at <mouhammed001@proton.me>.

If GitHub offers **Report a vulnerability** on the repository's [Security page](https://github.com/YoussTech-Gn/Provenia/security), you can use that private reporting form instead. Email remains available if the form is not.

Please keep exploit details out of public issues and pull requests while the report is being assessed.

## What to include

- The affected Provenia version or commit, command or file.
- Your operating system, Node.js version and browser, where relevant.
- The steps needed to reproduce the issue, using a small example if possible.
- What you confirmed, the possible impact, and any uncertainty that remains.

Use dummy data. Do not include passwords, tokens, private code or another person's information. You do not need a complete exploit to report a credible concern; explain what you know so far.

## Examples of security concerns

- A tool reads, writes or serves files outside its intended scope.
- Reference content causes an assistant or tool to disclose data, execute unintended actions or bypass a safety boundary.
- An installer or command performs an unexpected action that could compromise a user's files or system.
- A commit, download source or release asset appears compromised or does not match the expected source.

These are examples of reportable issues, not claims that these vulnerabilities exist in Provenia.

## After you report

The maintainer may ask for more information to reproduce the issue and assess its impact. Response and fix times depend on the issue and maintainer availability; no fixed deadline is promised.

Reports will be handled discreetly. Relevant details may need to be shared with people helping investigate or fix the problem. Coordinate public disclosure with the maintainer so affected users can receive useful information and any available fix.

## Ordinary bugs and design feedback

A weak layout, an incorrect measurement or a check that reports the wrong result usually belongs in a [bug report](https://github.com/YoussTech-Gn/Provenia/issues/new?template=bug_report.yml). If it could also expose data, change files unexpectedly or create another security impact, use the private reporting route above.
