\set n random(1, 50000)
select name, price_pence, revision from products where shop='north' and id='P' || :n;
select title, description from product_text where shop='north' and id='P' || :n and locale='en-GB';
select image_url, alt from product_media where shop='north' and id='P' || :n;
