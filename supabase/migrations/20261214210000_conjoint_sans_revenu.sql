-- Conjoint sans revenus imposables : +0,5 part d'IR (CGI art. 174 §3). Faux par défaut : les calculs existants ne changent pas.
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS conjoint_sans_revenu boolean NOT NULL DEFAULT false;
