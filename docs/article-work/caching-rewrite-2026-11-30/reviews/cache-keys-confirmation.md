# Cache keys: repair confirmation

Article: `cache-keys`. Reviewed at 176f167, repaired at 0167a2c.

## 1. Exit question 7, answered from the repaired prose only

Inputs: `reviews/inputs/cache-keys-v2-keys-prose.txt` and question 7 from
`reviews/inputs/cache-keys-exit-questions.txt`. Written before reading the findings,
the repairs record, the diff or the plan. No outside knowledge.

**What happened.** The new release changed the stored format but kept the key and the
schema number, so old readers met bytes they could not use. "Midway through the deploy,
new instances store P7's price as the display string "£22.00" instead of price_pence:
2200, under the existing product:v1: keys and with schema still 1. The old instances
validate what they read. They find no integer price_pence, reject the entry and read the
source instead. Their count of rejected cache entries rises, and so do their card fills.
A few pages that skipped validation read a missing price_pence and show a blank price."
The key's `v1` was meant to say this: "v1 names the format of the stored value, which
every reader of this key must understand. It is not the product's revision."

**Why revision 2 is irrelevant.** "P7's revision has nothing to do with it. The product
was at revision 2, GBP 22.00, before the deploy and stayed there throughout. revision
identifies the state of the product in the source; v1 identifies how the stored value
is written. A price change moves the revision within one format, and a deploy can change
the format with no change to the product. Raising the revision would have told the old
readers nothing about the bytes they were reading." Also: "When P7 moves from revision 1
to revision 2, the key stays the same and the stored value changes."

**Compatible decoder (compatible format).** Keeps the key; old readers tolerate the new
value: "The new release could write price_pence as before and add price_text as a new
field, which old readers ignore. Removing or retyping a field takes two deploys: first
teach every reader the new form, then change the writers once no old reader remains ...
A compatible format also keeps rollback safe."

**`product:v2:` namespace, and its cost while both run.** "Old and new releases then
read different names and never see each other's bytes. The cost comes while both run.
The v2 names start empty, so each new instance's first reads miss, and card fills rise
just as they would after a restart. Both copies of each card occupy memory until the old
ones expire, and an update must delete the card under both names."

**What the old reader should have done with the rejected entry.** Validate (it did),
count it by reason, answer from the source within miss limits, and leave the entry in
place: "An entry that fails is unusable. It is not a product and not evidence that the
product is missing. The reader counts it, by reason, so repeated rejections are visible,
and answers from the source within the same limits as any miss ... Then it leaves the
entry where it is, neither deleting it nor saving its own card over it." Why: saving over
it makes the two releases replace each other's cards ("Each release keeps replacing the
other's cards ... fills climb on both sides of the deploy. Left alone, each card keeps
serving the release that wrote it"). `readCard` shows it: "only a miss saves anything,
so a rejected entry stays where it is". The article adds that this limits but does not
remove the cost: "roughly half of those hits can turn into source reads, several times
the 2,000-a-second fill allowance ... Leaving the entry alone limits the damage; it
doesn't make the deploy safe."

Gaps noticed while answering: none that block the answer. The article does not say
whether the old reader should treat the case differently from a corrupt entry (it treats
all rejections alike), which the question does not require.
