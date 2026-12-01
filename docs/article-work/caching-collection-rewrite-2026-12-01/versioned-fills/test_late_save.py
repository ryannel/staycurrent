"""Deterministic schedules for the late save, as "Versioned cache fills" shows them.

Run against a disposable Redis: REDIS_URL=redis://127.0.0.1:56404/0 python test_late_save.py
The article cuts its test listing from the marked region below.
"""
import json
import os

import redis

from fill_token import Fill, plain_fill

KEY = "card:north:mug"


# <test>
class Source:
    """The database, as a test controls it: a commit is a step the test takes."""
    def __init__(self):
        self.price = "£20"

    def read_card(self):
        return {"name": "Blue mug", "price": self.price}

    def commit_price(self, price):
        self.price = price


def test_late_save_is_refused(cache):
    source = Source()
    fill = Fill(cache, KEY)
    assert fill.reserve()                  # 1. A misses and reserves
    card = source.read_card()              # 2. A reads £20
    source.commit_price("£22")             # 3. the price change commits
    assert cache.delete(KEY) == 1          # 4. the delete removes A's placeholder
    assert fill.publish(card) is False     # 5. A's save is refused
    assert cache.get(KEY) is None          # the cache holds nothing old
    assert card["price"] == "£20"          # A's own caller still has its card


def test_plain_save_brings_back_the_old_price(cache):
    source = Source()
    card = {}
    def read_then_change():                # steps 2 to 4 happen inside the fill
        card.update(source.read_card())
        source.commit_price("£22")
        assert cache.delete(KEY) == 0      # nothing in the cache to delete
        return card
    plain_fill(cache, KEY, read_then_change)
    assert json.loads(cache.get(KEY))["price"] == "£20"   # the late save won
# </test>


def test_publish_before_delete(cache):
    source = Source()
    fill = Fill(cache, KEY)
    assert fill.reserve()
    card = source.read_card()
    assert fill.publish(card) is True      # saved before the change
    source.commit_price("£22")
    assert cache.delete(KEY) == 1          # the delete removes the £20 card
    assert cache.get(KEY) is None


if __name__ == "__main__":
    cache = redis.Redis.from_url(os.environ.get("REDIS_URL", "redis://127.0.0.1:56404/0"),
                                 decode_responses=True)
    assert cache.dbsize() == 0, "expected the disposable lab Redis, which starts empty"
    results = {}
    for name, test in list(globals().items()):
        if name.startswith("test_"):
            cache.flushall()
            test(cache)
            results[name] = "passed"
            print(name, "passed")
    cache.flushall()
