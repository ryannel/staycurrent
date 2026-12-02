"""The staleness sampler shown in "Operating a cache", with its checks.

The article's code block is cut from `judge` below. Run: python sampler.py
"""
from dataclasses import dataclass

BUDGET = 30.0  # the product page: never more than 30 seconds behind
USUAL = 1.0    # ... and usually within about a second


@dataclass
class Sample:          # recorded when a cached card is served
    asked_for: tuple   # (shop, product, locale, currency, audience) from the key
    card_for: tuple    # the same five, as written inside the cached card
    revision: int      # the product's revision the card was built from
    observed_at: float  # when the fill read the database
    served_at: float


@dataclass
class Row:             # the product on the primary, read about a minute later
    revision: int      # goes up by one with every change, as in Freshness and invalidation
    changed_at: float  # when its latest revision committed


def judge(s, row):
    if s.card_for != s.asked_for:
        return "wrong answer"              # someone else's card
    if s.served_at - s.observed_at > BUDGET:
        return "too old"                   # outlived its age limit
    if row.revision == s.revision:
        return "current"                   # nothing newer has committed
    if row.changed_at > s.served_at:       # the latest change came after serving
        if row.revision == s.revision + 1:
            return "current"               # ... and it was the only change
        return "unknown"                   # an earlier change may have been missed
    behind = s.served_at - row.changed_at  # at least this far behind
    if behind > BUDGET:
        return "broken promise"
    return "late" if behind > USUAL else "within a second"


if __name__ == '__main__':
    mug = ('north', 'mug', 'en-GB', 'GBP', 'public')
    trade = ('north', 'mug', 'en-GB', 'GBP', 'trade')
    t = 1000.0
    cases = [
        ('current card', Sample(mug, mug, 8, t - 5, t), Row(8, t - 400), 'current'),
        ('changed after it was served', Sample(mug, mug, 7, t - 5, t), Row(8, t + 2), 'current'),
        ('two changes, the last after serving', Sample(mug, mug, 6, t - 5, t), Row(8, t + 2), 'unknown'),
        ('served 0.4 s after a change', Sample(mug, mug, 7, t - 5, t), Row(8, t - 0.4), 'within a second'),
        ('served 6 s after a change', Sample(mug, mug, 7, t - 5, t), Row(8, t - 6), 'late'),
        ('served 45 s after a change', Sample(mug, mug, 7, t - 20, t), Row(8, t - 45), 'broken promise'),
        ('card older than its budget', Sample(mug, mug, 8, t - 40, t), Row(8, t - 400), 'too old'),
        ('trade card for a public reader', Sample(mug, trade, 8, t - 5, t), Row(8, t - 400), 'wrong answer'),
    ]
    failed = 0
    for name, s, row, want in cases:
        got = judge(s, row)
        ok = got == want
        failed += not ok
        print(f'{"ok  " if ok else "FAIL"} {name:34s} -> {got}')
    print('all passed' if not failed else f'{failed} failed')
    raise SystemExit(failed)
