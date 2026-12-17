"""Build the stand-alone browser game with Python 3.10+."""
from pathlib import Path
import base64
import hashlib
import json

ROOT = Path(__file__).resolve().parent
HTML = ROOT / "Zijingang-Drive-23.html"
JS = (
    "vehicle.mjs", "camera.mjs", "collision.mjs", "visibility.mjs", "surface.js",
    "timing.mjs", "hud.js", "records.mjs", "audio.js", "neighborhood.js",
    "campus.js", "courses.js", "garage.js", "clock.mjs", "climate.mjs", "quality.mjs",
    "sky.js", "precipitation.js", "weather.js", "environment-ui.js", "drive.js",
)
CSS = ("style", "menu", "atlas", "courses", "garage", "environment", "glass", "home")


def text(name):
    return (ROOT / name).read_text(encoding="utf-8-sig")


ASSETS = {
    "Zijingang-South-Gate.glb": "46737bffb0c4d0b06d415406b433106efa40a323921209e93316af806a308c78",
    "Qixia-GT.glb": "d262c197a8a408c0506e4181a9d5c387ed449c9f4b304fb6501f6ca358ffcfbe",
    "Yunchi-RS.glb": "9eae416595ddfb4f774d9a891ca501c0bc9b88c953f549f4eb73326b597de576",
    "Wangshu-ST.glb": "78ba713b2ea685a82a631e38eb5eca7ed2ef3ef45451df1649d40ec8b2183d75",
    "Kloofendal.jpg": None,
    "campus.bin.gz": json.loads(text("assets/campus-audit.json"))["sha256"],
}


def asset_bytes(name):
    raw = (ROOT / "assets" / name).read_bytes()
    if ASSETS[name] and hashlib.sha256(raw).hexdigest() != ASSETS[name]:
        raise ValueError(f"SHA256 mismatch for {name}")
    return raw


def metadata():
    data = {
        k: base64.b64encode((ROOT / "vendor" / k).read_bytes()).decode()
        for k in ("three.module.min.js", "GLTFLoader.js", "BufferGeometryUtils.js")
    }
    data["route"] = json.loads(text("assets/gate-route.json"))["gateTest"]
    for key in ("courses", "campus", "atlas", "plan"):
        data[key] = json.loads(text("assets/" + key + ".json"))
    data["contact"] = json.loads(text("assets/colliders.json"))
    return data


def source_code():
    code = "\n".join(text("src/" + p) for p in JS)
    return code.replace("import {SpatialGrid,cellId,cellCoord} from './collision.mjs';", "")


def assemble(code, data):
    styles = "\n".join(text("src/" + name + ".css") for name in CSS)
    packed = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    source = (text("src/index.html")
              .replace("/*STYLE*/", styles)
              .replace("/*SCRIPT*/", code)
              .replace("ASSET_BUNDLE", packed))
    license_text = text("vendor/LICENSE").replace("--", "—")
    return source.replace("</head>", "<!-- " + license_text + " -->\n</head>").encode("utf-8")


if __name__ == "__main__":
    def b64(name):
        return base64.b64encode(asset_bytes(name)).decode()

    data = metadata()
    data.update(
        model=b64("Zijingang-South-Gate.glb"),
        car=b64("Qixia-GT.glb"),
        variants=[b64("Yunchi-RS.glb"), b64("Wangshu-ST.glb")],
        sky=b64("Kloofendal.jpg"),
        campusZip=b64("campus.bin.gz"),
    )
    source = assemble(source_code(), data)
    HTML.write_bytes(source)
    print("Compiled", HTML.name, len(source), "bytes")
