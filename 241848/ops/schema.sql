CREATE TABLE IF NOT EXISTS campaign (id varchar PRIMARY KEY, state text NOT NULL);
CREATE TABLE IF NOT EXISTS decision (
 seq serial PRIMARY KEY, campaign varchar NOT NULL REFERENCES campaign(id),
 version integer NOT NULL, actor varchar NOT NULL, key varchar NOT NULL,
 command text NOT NULL, snapshot text NOT NULL, "at" varchar NOT NULL,
 UNIQUE(campaign,version), UNIQUE(campaign,key)
);
