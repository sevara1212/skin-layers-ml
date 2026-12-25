-- Starting data. Everything here can be changed later inside the app (Настройки).
insert into masters (id, name, name_uz, name_gen) values (1, 'Диёра', 'Diyora', 'Диёры');

insert into services (master_id, name, name_uz, category, category_uz, duration_min, price, active, sort) values
  (1, 'Маникюр + гель-лак', 'Manikyur + gel-lak', 'Маникюр и педикюр', 'Manikyur va pedikyur', 90, 300000, true,  1),
  (1, 'Педикюр',            'Pedikyur',           'Маникюр и педикюр', 'Manikyur va pedikyur', 75, 350000, true,  2),
  (1, 'Наращивание',        'Tirnoq uzaytirish',  'Наращивание и дизайн', 'Uzaytirish va dizayn', 120, 250000, true,  3),
  (1, 'Дизайн',             'Dizayn',             'Наращивание и дизайн', 'Uzaytirish va dizayn', 30, 100000, true,  4),
  -- Hidden from clients until the master sets her price and switches it on.
  (1, 'Снятие',             'Olib tashlash',      'Наращивание и дизайн', 'Uzaytirish va dizayn', 30,      0, false, 5);

insert into working_hours (master_id, weekday, is_off, start_min, end_min) values
  (1,0,false,600,1200),(1,1,false,600,1200),(1,2,false,600,1200),(1,3,false,600,1200),
  (1,4,false,600,1200),(1,5,false,600,1080),(1,6,true,600,1080);
