-- HEAVEN Cloud Store — Expand Product Format Support (Android, Windows, macOS, 2D, 3D, Ebooks)

update public.product_types
set allowed_formats = '["APK","AAB","XAPK","APKS","APKM","OBB","EXE","MSI","MSIX","APPX","APP","DMG","PKG","ZIP"]'::jsonb,
    updated_at = now()
where id = 'apps';

update public.product_types
set allowed_formats = '["APK","AAB","XAPK","APKS","APKM","OBB","EXE","MSI","MSIX","APPX","APP","DMG","PKG","APPIMAGE","ZIP"]'::jsonb,
    updated_at = now()
where id = 'games';

update public.product_types
set allowed_formats = '["EPUB","MOBI","AZW","AZW3","PDF","KFX","FB2","DJVU","CBR","CBZ","TXT","RTF","LIT","IBA"]'::jsonb,
    updated_at = now()
where id = 'books';

update public.product_types
set allowed_formats = '["SVG","DXF","DWG","AI","EPS","PDF","PSD","PSB","PNG","JPG","JPEG","WEBP","GIF","TIFF","BMP","JSON","ATLAS","FLA","SWF","MOC3","GLTF","GLB","FBX","OBJ","MTL","USD","USDZ","DAE","VRM","STL","3MF","STEP","STP","IGES","IGS","PLY","BLEND","MA","MB","MAX","C4D","ZTL","ZPR","SKP","3DS","ZIP","WAV","FLAC","MP3","OTF","TTF","WOFF2"]'::jsonb,
    updated_at = now()
where id = 'assets';
