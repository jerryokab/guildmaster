CREATE TABLE guild_founding_profiles (
    guild_id uuid PRIMARY KEY REFERENCES guilds(id) ON DELETE RESTRICT,
    name text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 32 AND name COLLATE "C" !~ '[^A-Za-z0-9]'),
    banner_color text NOT NULL CHECK (banner_color IN ('red', 'blue', 'green', 'black', 'white', 'gold')),
    banner_pattern text NOT NULL CHECK (banner_pattern IN ('solid', 'striped', 'divided')),
    start_region_id text NOT NULL CHECK (start_region_id <> '')
);
