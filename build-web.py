"""Build web distribution with separately fetched campus and vehicle assets."""
from build import ROOT, ASSETS, asset_bytes, metadata, source_code, assemble

dist = ROOT / "dist"
code = source_code()

# Replace inline base64 asset decoding with fetch() from ./assets/
old_campus = (
    " const stream=new Blob([decode(data.campusZip)]).stream().pipeThrough(new DecompressionStream('gzip'));\n"
    " data.campusZip=null;"
)
new_campus = (
    " const campusRes=await fetch('./assets/campus.gzbin?v=mapfix');\n"
    " if(!campusRes.ok)throw Error('校园模型下载失败: '+campusRes.status);\n"
    " const stream=campusRes.body.pipeThrough(new DecompressionStream('gzip'));"
)
assert old_campus in code, "Failed to locate campusZip block in campus.js"
code = code.replace(old_campus, new_campus, 1)

old_drive = (
    " const skyJob=new T.TextureLoader().loadAsync('data:image/jpeg;base64,'+data.sky);\n"
    " const binary=decode(data.model).buffer;data.model=null;data.sky=null;\n"
    " const [gltf,sky,...vehicles]=await Promise.all([new GLTFLoader().parseAsync(binary,''),skyJob,...[data.car,...data.variants].map(s=>new GLTFLoader().parseAsync(decode(s).buffer,''))]);\n"
    " data.car=data.variants=null;"
)
new_drive = (
    " const fetchGlb=async u=>{const r=await fetch(u);if(!r.ok)throw Error('模型下载失败: '+u);return new GLTFLoader().parseAsync(await r.arrayBuffer(),'');};\n"
    " const skyJob=new T.TextureLoader().loadAsync('./assets/Kloofendal.jpg');\n"
    " const [gltf,sky,...vehicles]=await Promise.all([fetchGlb('./assets/Zijingang-South-Gate.glb?v=mapfix'),skyJob,...['./assets/Qixia-GT.glb','./assets/Yunchi-RS.glb','./assets/Wangshu-ST.glb'].map(fetchGlb)]);"
)
assert old_drive in code, "Failed to locate model/car/sky block in drive.js"
code = code.replace(old_drive, new_drive, 1)

# Update only the named generated files. Never clear an existing directory.
dist_assets = dist / "assets"
dist_assets.mkdir(parents=True, exist_ok=True)
for name in ASSETS:
    filename = "campus.gzbin" if name == "campus.bin.gz" else name
    (dist_assets / filename).write_bytes(asset_bytes(name))
(dist / "index.html").write_bytes(assemble(code, metadata()))

(dist / "_headers").write_text(
    "/assets/*\n  Cache-Control: public, max-age=0, must-revalidate\n",
    encoding="utf-8",
)

for p in sorted(dist.rglob("*")):
    if p.is_file():
        mb = p.stat().st_size / (1024 * 1024)
        print(f"{p.relative_to(dist)} : {mb:.2f} MiB ({p.stat().st_size} bytes)")
