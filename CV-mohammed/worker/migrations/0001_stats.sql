-- Mesure d'audience anonyme : aucune IP, aucun cookie, aucun identifiant durable.
-- visitor = empreinte quotidienne (sel secret + jour + IP + navigateur), impossible à relier d'un jour à l'autre.
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,          -- horodatage (ms)
  day TEXT NOT NULL,            -- AAAA-MM-JJ, heure de Paris
  type TEXT NOT NULL,           -- pageview | event
  name TEXT,                    -- nom de l'action (pdf, assistant, offre, email, linkedin, galaxie)
  page TEXT,                    -- portfolio | cv
  source TEXT,                  -- linkedin, google, qr, cv-pdf, direct, autre domaine…
  country TEXT,
  city TEXT,
  device TEXT,                  -- mobile | tablette | ordinateur
  browser TEXT,
  visitor TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_day ON events(day);
CREATE INDEX IF NOT EXISTS idx_events_visitor ON events(day, visitor);
