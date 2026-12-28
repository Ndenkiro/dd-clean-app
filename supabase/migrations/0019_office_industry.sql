-- Neue Objekttypen: Büro/Praxis und Gewerbe/Industrie
alter type property_type add value if not exists 'office';
alter type property_type add value if not exists 'industry';
