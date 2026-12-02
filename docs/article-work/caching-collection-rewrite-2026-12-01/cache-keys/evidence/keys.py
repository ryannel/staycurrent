"""North's key scheme, as the Cache keys article presents it, with its tests.

Run: python3 keys.py            (runs the tests, writes vectors.json)
The Node program keys.mjs reads vectors.json and checks it builds the same keys.
"""
import hashlib
import json
import re
import sys
import unicodedata
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from urllib.parse import parse_qsl, quote

CARD_FORMAT = 1
LIVE_CARD_FORMATS = (1,)   # (1, 2) while a deploy or a rollback has both running
LIST_FORMAT = 1
SEARCH_FORMAT = 1

SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
LOCALES = {"en-GB", "fr-FR"}
CURRENCIES = {"GBP", "EUR"}
AUDIENCES = {"public", "trade"}
SORT_FIELDS = {"price", "name"}


def part(value, allowed):
    """Return value if it is one of the allowed values (a set) or matches the pattern."""
    ok = value in allowed if isinstance(allowed, set) else (
        isinstance(value, str) and allowed.fullmatch(value) is not None)
    if not ok:
        raise ValueError(f"not a valid key part: {value!r}")
    return value


@dataclass(frozen=True)
class CardContext:
    shop: str
    product: str
    locale: str      # the locale the card is built in, after resolution
    currency: str
    audience: str    # from the signed-in account, never from the request


def card_key(c: CardContext, fmt: int = CARD_FORMAT) -> str:
    return ":".join([
        "card", f"v{fmt}",
        part(c.shop, SLUG), part(c.product, SLUG),
        part(c.locale, LOCALES), part(c.currency, CURRENCIES),
        part(c.audience, AUDIENCES),
    ])


def all_card_keys(shop: str, product: str) -> list[str]:
    """Every card key a change to this product must delete: each live format,
    locale, currency and audience."""
    return [card_key(CardContext(shop, product, loc, cur, aud), fmt)
            for fmt in LIVE_CARD_FORMATS for loc in sorted(LOCALES)
            for cur in sorted(CURRENCIES) for aud in sorted(AUDIENCES)]


def resolve_locale(accept_language: str, default="en-GB") -> str:
    """Pick the first supported locale the browser asks for (a simple matcher)."""
    by_language = {loc.split("-")[0].lower(): loc for loc in sorted(LOCALES)}
    ranges = []
    for i, item in enumerate(accept_language.split(",")):
        tag, _, params = item.strip().partition(";")
        q = 1.0
        if params.strip().startswith("q="):
            try:
                q = float(params.strip()[2:])
            except ValueError:
                q = 0.0
        if tag and q > 0:
            ranges.append((-q, i, tag.strip()))
    for _, _, tag in sorted(ranges):
        exact = next((loc for loc in LOCALES if loc.lower() == tag.lower()), None)
        if exact:
            return exact
        language = tag.split("-")[0].lower()
        if language in by_language:
            return by_language[language]
    return default


# ---- The cheap-products list: a query with options ----

@dataclass(frozen=True)
class ListQuery:
    under_pence: int | None
    sort: tuple
    page: int
    size: int


def pence(text: str) -> int:
    try:
        amount = Decimal(text)
    except InvalidOperation:
        raise ValueError(f"not a price: {text!r}")
    if amount <= 0 or amount != amount.quantize(Decimal("0.01")):
        raise ValueError(f"not a price: {text!r}")
    return int(amount * 100)


def whole(text: str, low: int, high: int) -> int:
    if not text.isdigit() or not low <= int(text) <= high:
        raise ValueError(f"out of range: {text!r}")
    return int(text)


def parse_list_query(query_string: str) -> ListQuery:
    """The one place the list's options are read. The database query is built from
    the ListQuery this returns, and so is the key, so they cannot disagree."""
    under, sort, page, size = None, [], 1, 24
    for name, value in parse_qsl(query_string, keep_blank_values=True):
        if name == "under":
            under = pence(value)
        elif name == "sort":
            sort.append(part(value, SORT_FIELDS))   # order matters: kept as sent
        elif name == "page":
            page = whole(value, 1, 1000)
        elif name == "size":
            size = whole(value, 1, 96)
        # Anything else (utm_source, a cache-buster) does not change the list.
    return ListQuery(under, tuple(sort or ["price"]), page, size)


def list_key(shop, locale, currency, q: ListQuery) -> str:
    under = "any" if q.under_pence is None else str(q.under_pence)
    return ":".join([
        "list", f"v{LIST_FORMAT}",
        part(shop, SLUG), part(locale, LOCALES), part(currency, CURRENCIES),
        f"under={under}", "sort=" + ",".join(q.sort), f"page={q.page}", f"size={q.size}",
    ])


# ---- Search: free text in two parts ----

def joined_search_key(shop, term, tag):
    """The ambiguous version, kept only to show the collision."""
    return f"search:{shop}:{term}:{tag}"


def escaped_search_key(shop, term, tag):
    return ":".join(["search", f"v{SEARCH_FORMAT}", part(shop, SLUG),
                     quote(term, safe=""), quote(tag, safe="")])


SAFE = 2**53 - 1   # the largest whole number JavaScript holds exactly


def canonical_json(parts) -> str:
    """Compact JSON of strings and whole numbers JavaScript can hold exactly, written
    the way JavaScript's JSON.stringify writes them, so both programs produce the
    same bytes."""
    for p in parts:
        if not (isinstance(p, str) or
                (isinstance(p, int) and not isinstance(p, bool) and -SAFE <= p <= SAFE)):
            raise TypeError(f"key parts must be strings or safe whole numbers: {p!r}")
    return json.dumps(parts, separators=(",", ":"), ensure_ascii=False)


def normalise_text(text: str) -> str:
    """The text as the search uses it: one Unicode form, no outer spaces, lower case."""
    return unicodedata.normalize("NFC", text).strip().lower()


def search_key(shop, locale, currency, term, tag, page=1) -> str:
    request = canonical_json([normalise_text(term), normalise_text(tag), page])
    digest = hashlib.sha256(request.encode("utf-8")).hexdigest()
    return ":".join(["search", f"v{SEARCH_FORMAT}", part(shop, SLUG),
                     part(locale, LOCALES), part(currency, CURRENCIES), digest])


# ---- Tests ----

def test_every_input_changes_the_key():
    base = CardContext("north", "mug", "en-GB", "GBP", "public")
    changes = {"shop": "south", "product": "bowl", "locale": "fr-FR",
               "currency": "EUR", "audience": "trade"}
    for field, other in changes.items():
        assert card_key(base) != card_key(CardContext(**{**base.__dict__, field: other})), field


def test_bad_parts_are_refused():
    for bad in ["north:outlet", "North", "", "mug bleu", "{mug}"]:
        try:
            card_key(CardContext("north", bad, "en-GB", "GBP", "public"))
        except ValueError:
            continue
        raise AssertionError(f"accepted {bad!r}")


def test_locale_resolution_collapses_headers():
    headers = ["en-GB,en;q=0.9", "en-US,en;q=0.8", "en", "fr-FR,fr;q=0.9,en;q=0.8",
               "fr-CA", "de-DE,fr;q=0.7"]
    resolved = [resolve_locale(h) for h in headers]
    assert resolved == ["en-GB", "en-GB", "en-GB", "fr-FR", "fr-FR", "fr-FR"], resolved


def test_same_list_same_key():
    same = ["under=21&sort=price", "sort=price&under=21", "under=21.00&sort=price&page=1",
            "under=21&sort=price&utm_source=mail", "under=21"]
    keys = {list_key("north", "en-GB", "GBP", parse_list_query(s)) for s in same}
    assert len(keys) == 1, keys


def test_sort_order_is_meaning():
    a = parse_list_query("under=21&sort=price&sort=name")
    b = parse_list_query("under=21&sort=name&sort=price")
    assert list_key("north", "en-GB", "GBP", a) != list_key("north", "en-GB", "GBP", b)
    # Sorting the query string as text would have merged them:
    assert sorted("under=21&sort=price&sort=name".split("&")) == sorted("under=21&sort=name&sort=price".split("&"))


def test_joined_keys_collide_and_encoded_keys_do_not():
    one, two = ("blue:mug", "gift"), ("blue", "mug:gift")
    assert joined_search_key("north", *one) == joined_search_key("north", *two)
    assert escaped_search_key("north", *one) != escaped_search_key("north", *two)
    assert search_key("north", "en-GB", "GBP", *one) != search_key("north", "en-GB", "GBP", *two)


def test_floats_are_refused():
    for bad in [2100.0, 2**53]:
        try:
            canonical_json(["north", bad])
        except TypeError:
            continue
        raise AssertionError(f"accepted {bad!r}")


def test_one_search_one_key_however_typed():
    nfc = "café crème"
    nfd = unicodedata.normalize("NFD", nfc)
    assert nfc.encode() != nfd.encode()          # different bytes for the same text
    keys = {search_key("north", "fr-FR", "EUR", t, "{tasse}") for t in [nfc, nfd, " Café Crème "]}
    assert len(keys) == 1, keys


def test_all_card_keys_names_every_variant():
    keys = all_card_keys("north", "mug")
    assert len(keys) == 8 * len(LIVE_CARD_FORMATS) == len(set(keys)), keys
    assert card_key(CardContext("north", "mug", "fr-FR", "EUR", "trade")) in keys


VECTOR_INPUTS = [
    ("card", ["north", "mug", "en-GB", "GBP", "public"]),
    ("card", ["south", "mug", "en-GB", "GBP", "public"]),
    ("card", ["north", "mug", "fr-FR", "EUR", "trade"]),
    ("list", ["north", "en-GB", "GBP", "under=21&sort=price"]),
    ("list", ["north", "en-GB", "GBP", "sort=name&sort=price&under=20.5&page=2"]),
    ("search", ["north", "en-GB", "GBP", "blue:mug", "gift", 1]),
    ("search", ["north", "en-GB", "GBP", "blue", "mug:gift", 1]),
    ("search", ["north", "fr-FR", "EUR", "café crème", "{tasse}", 1]),
    ("search", ["north", "en-GB", "GBP", "say \"hi\"", "", 1]),
    ("search", ["north", "fr-FR", "EUR", " Cafe\u0301 Cr\u00e8me ", "{tasse}", 1]),
    ("card-all", ["north", "mug"]),
]


def build(kind, args):
    if kind == "card-all":
        return all_card_keys(*args)
    if kind == "card":
        return card_key(CardContext(*args))
    if kind == "list":
        return list_key(*args[:3], parse_list_query(args[3]))
    return search_key(*args)


if __name__ == "__main__":
    print("Python", sys.version.split()[0])
    tests = [f for name, f in sorted(globals().items()) if name.startswith("test_")]
    for t in tests:
        t()
        print("ok  ", t.__name__)
    vectors = [{"kind": k, "args": a, "key": build(k, a)} for k, a in VECTOR_INPUTS]
    with open("vectors.json", "w", encoding="utf-8") as f:
        json.dump(vectors, f, ensure_ascii=False, indent=1)
    for v in vectors:
        print(v["key"] if isinstance(v["key"], str) else f'{len(v["key"])} card keys: ' + " ".join(v["key"]))
    print("joined:", joined_search_key("north", "blue:mug", "gift"), "|", joined_search_key("north", "blue", "mug:gift"))
    print("escaped:", escaped_search_key("north", "blue:mug", "gift"), "|", escaped_search_key("north", "blue", "mug:gift"))
    print("python default json.dumps:", json.dumps(["café crème", "{tasse}", 1]), json.dumps([2100.0]))
    print(f"{len(tests)} tests passed")
