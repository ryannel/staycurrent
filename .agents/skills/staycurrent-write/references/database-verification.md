# Database verification

Readers trust a passage that says "this is what PostgreSQL does" more than one that says
"this is roughly how it works", so a claim presented as observed needs a run behind it.
A run counts when it was made on a disposable database that you, or whoever recorded it
in the dossier or work record, started for the purpose, and its version, commands, data
and results are written down. Reuse a recorded run while those still match the claim.

Before creating or changing data, make sure the client is talking to the instance you
started: inherited connection settings can point at a shared or production database.
Clean up the instance and its files afterwards, whether or not the run succeeded.

Where an article claims that something protects against a failure, the most convincing
evidence is a run without the protection that shows the failure happening. A conceptual
illustration doesn't need a run, as long as the article doesn't present it as observed.
Downloads the article promises are checked by running the files the reader receives.
