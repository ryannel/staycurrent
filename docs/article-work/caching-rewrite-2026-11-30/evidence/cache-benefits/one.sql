\set n random(1, 50000)
select name, price_pence, revision from products where shop='north' and id='P' || :n;
