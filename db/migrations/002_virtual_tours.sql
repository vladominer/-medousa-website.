-- 3D / virtual tour link per listing (Matterport, Zillow 3D Home, iGUIDE, Kuula, CloudPano, YouTube, Vimeo)
alter table listings add column if not exists virtual_tour_url text;
