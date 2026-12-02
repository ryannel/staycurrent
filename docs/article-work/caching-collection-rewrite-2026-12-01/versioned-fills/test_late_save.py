"""Deterministic schedules for the late save, as "Versioned cache fills" shows them.

Run with pytest against a disposable, empty Redis:
    REDIS_URL=redis://127.0.0.1:56421/0 python -m pytest -q test_late_save.py
The article cuts its test listing from the marked region below.
"""
import json
import os
import time

import pytest
import redis

from fill_token import Fill, plain_fill

KEY = "card:north:mug"


# <test>
@pytest.fixture
def redis_cache():          # not "cache": pytest already has a fixture by that name
    client = redis.Redis.from_url(os.environ["REDIS_URL"], decode_responses=True)
    assert client.dbsize() == 0, "run these against a disposable, empty Redis"
    yield client
    client.flushdb()


class Source:
    """The database, as a test controls it: a commit is a step the test takes."""
    def __init__(self):
        self.price = "£20"

    def read_card(self):
        return {"name": "Blue mug", "price": self.price}

    def commit_price(self, price):
        self.price = price


def test_late_save_is_refused(redis_cache):
    source = Source()
    fill = Fill(redis_cache, KEY)
    assert fill.reserve()                    # 1. A misses and reserves
    card = source.read_card()                # 2. A reads £20
    source.commit_price("£22")               # 3. the price change commits
    assert redis_cache.delete(KEY) == 1      # 4. the delete removes A's placeholder
    assert fill.publish(card) is False       # 5. A's save is refused
    assert redis_cache.get(KEY) is None      # the cache holds nothing old
    assert card["price"] == "£20"            # A's own caller still has its card


def test_plain_save_brings_back_the_old_price(redis_cache):
    source = Source()
    card = {}
    def read_then_change():                  # steps 2 to 4 happen inside the fill
        card.update(source.read_card())
        source.commit_price("£22")
        assert redis_cache.delete(KEY) == 0  # nothing in the cache to delete
        return card
    plain_fill(redis_cache, KEY, read_then_change)
    assert json.loads(redis_cache.get(KEY))["price"] == "£20"   # the late save won
# </test>


def test_publish_before_delete(redis_cache):
    source = Source()
    fill = Fill(redis_cache, KEY)
    assert fill.reserve()
    card = source.read_card()
    assert fill.publish(card) is True        # saved before the change
    source.commit_price("£22")
    assert redis_cache.delete(KEY) == 1      # the delete removes the £20 card
    assert redis_cache.get(KEY) is None


def test_failed_fill_releases_its_claim(redis_cache):
    fill = Fill(redis_cache, KEY)
    assert fill.reserve()
    assert fill.release() is True            # the read failed: give the claim back
    assert redis_cache.get(KEY) is None      # the next miss can reserve at once
    assert Fill(redis_cache, KEY).reserve()


def test_release_never_removes_another_fill(redis_cache):
    a, b = Fill(redis_cache, KEY), Fill(redis_cache, KEY)
    assert a.reserve()
    redis_cache.delete(KEY)                  # a price change removes A's claim
    assert b.reserve()                       # B claims the empty key
    assert a.release() is False              # A's late release leaves B's claim
    assert redis_cache.get(KEY).startswith("filling:" + b.token)


def test_lost_claim(redis_cache):
    source = Source()
    a = Fill(redis_cache, KEY, lifetime_ms=50)
    assert a.reserve()
    old = source.read_card()
    time.sleep(0.1)                          # A's placeholder lapses
    b = Fill(redis_cache, KEY)
    assert b.reserve()
    new = source.read_card()
    assert a.publish(old) is False and b.publish(new) is True


def test_duplicate_publish(redis_cache):
    fill = Fill(redis_cache, KEY)
    assert fill.reserve()
    assert fill.publish({"name": "Blue mug", "price": "£20"}) is True
    assert fill.publish({"name": "Blue mug", "price": "£21"}) is False
    assert json.loads(redis_cache.get(KEY))["price"] == "£20"


def test_guarded_card_as_listed(redis_cache):
    from fill_token import guarded_card
    source = Source()
    def failing_read():
        raise TimeoutError("the database did not answer")
    try:
        guarded_card(redis_cache, KEY, failing_read)
    except TimeoutError:
        pass
    assert redis_cache.get(KEY) is None                # the failed read gave its claim back
    first = guarded_card(redis_cache, KEY, source.read_card)          # a miss: fills
    source.commit_price("£22")                         # no delete: the cache keeps £20
    again = guarded_card(redis_cache, KEY, source.read_card)          # a hit
    assert first == again == {"name": "Blue mug", "price": "£20"}
